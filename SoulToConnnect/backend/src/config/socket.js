const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/user.model");
const Provider = require("../models/provider.model");
const ServiceBooking = require("../models/ServiceBooking");
const { getJwtSecret } = require("./environment");
const { isCallJoinable } = require("../utils/bookingLifecycle");

const allowedOrigins = [
  "https://minorproject-frontend.onrender.com",
  "http://localhost:5173",
  process.env.FRONTEND_URL,
].filter(Boolean).map((origin) => origin.replace(/\/+$/, ""));

const roomName = (bookingId) => `service-booking:${bookingId}`;

const acknowledge = (callback, payload) => {
  if (typeof callback === "function") callback(payload);
};

const initSocketIO = (server) => {
  const io = new Server(server, {
    cors: { origin: allowedOrigins, methods: ["GET", "POST"], credentials: true },
  });

  // Socket connections use the same JWT and account checks as REST requests.
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Authentication required"));
      const decoded = jwt.verify(token, getJwtSecret());
      const user = await User.findById(decoded.id).select("name role accountStatus providerVerificationStatus").lean();
      if (!user || user.accountStatus !== "active") return next(new Error("Account is unavailable"));
      socket.data.user = user;
      socket.data.bookingRooms = new Set();
      return next();
    } catch {
      return next(new Error("Invalid or expired session"));
    }
  });

  const authorizeBooking = async (socket, bookingId) => {
    if (!mongoose.isValidObjectId(bookingId)) {
      return { error: "Invalid booking reference" };
    }
    const provider = await Provider.findOne({ userId: socket.data.user._id, "verification.status": "verified" }).select("_id").lean();
    const booking = await ServiceBooking.findOne({
      _id: bookingId,
      $or: [
        { userId: socket.data.user._id },
        ...(provider ? [{ providerId: provider._id }] : []),
      ],
    }).select("userId providerId serviceId status deliveryMode payment.status slot").populate("serviceId", "name").lean();

    if (!booking) return { error: "This booking is unavailable or does not belong to your account" };
    if (booking.deliveryMode !== "online") return { error: "This booking is not an online service" };
    if (booking.payment?.status !== "PAID") return { error: "The booking must be paid before joining the call" };
    if (!isCallJoinable(booking)) {
      return {
        error: booking.status === "COMPLETED"
          ? "This service is completed, so its video room is closed"
          : booking.status === "CANCELLED"
            ? "This booking was cancelled, so its video room is closed"
            : "The video room opens for confirmed or in-progress bookings",
      };
    }

    return {
      booking,
      role: String(booking.userId) === String(socket.data.user._id) ? "customer" : "provider",
    };
  };

  const publicBookingAccess = (bookingId, access) => ({
    success: true,
    role: access.role,
    booking: {
      id: bookingId,
      status: access.booking.status,
      serviceName: access.booking.serviceId?.name || "Online service",
    },
  });

  const leaveBookingRoom = (socket, bookingId) => {
    if (!socket.data.bookingRooms?.has(String(bookingId))) return;
    const room = roomName(bookingId);
    socket.leave(room);
    socket.data.bookingRooms.delete(String(bookingId));
    socket.to(room).emit("booking_peer_left", { bookingId, peerId: socket.id });
  };

  const relaySignal = (socket, eventName, valueKey = "signal") => (payload = {}, callback) => {
    const bookingId = String(payload.bookingId || "");
    const targetId = String(payload.to || "");
    const targetSocket = io.sockets.sockets.get(targetId);
    const senderIsAuthorized = socket.data?.bookingRooms?.has(bookingId);
    const targetIsAuthorized = targetSocket?.rooms.has(roomName(bookingId));

    if (!bookingId || !targetId || payload[valueKey] == null) {
      return acknowledge(callback, { success: false, message: "Invalid call signal" });
    }
    if (!senderIsAuthorized || !targetIsAuthorized) {
      return acknowledge(callback, { success: false, message: "Unauthorized call signal" });
    }
    targetSocket.emit(eventName, { bookingId, from: socket.id, [valueKey]: payload[valueKey] });
    return acknowledge(callback, { success: true });
  };

  io.on("connection", (socket) => {
    socket.on("check_booking_call_access", async (payload = {}, callback) => {
      try {
        const bookingId = String(payload.bookingId || "");
        const access = await authorizeBooking(socket, bookingId);
        if (access.error) return acknowledge(callback, { success: false, message: access.error });
        return acknowledge(callback, publicBookingAccess(bookingId, access));
      } catch (error) {
        console.error("CHECK BOOKING CALL ACCESS ERROR:", error);
        return acknowledge(callback, { success: false, message: "Unable to verify video-room access" });
      }
    });

    socket.on("join_booking_call", async (payload = {}, callback) => {
      try {
        const bookingId = String(payload.bookingId || "");
        const access = await authorizeBooking(socket, bookingId);
        if (access.error) return acknowledge(callback, { success: false, message: access.error });

        const room = roomName(bookingId);
        const existingSockets = [...(io.sockets.adapter.rooms.get(room) || [])].filter((id) => id !== socket.id);
        if (existingSockets.length >= 2) return acknowledge(callback, { success: false, message: "This call already has two participants" });

        socket.join(room);
        socket.data.bookingRooms.add(bookingId);
        acknowledge(callback, publicBookingAccess(bookingId, access));

        if (existingSockets[0]) {
          io.to(existingSockets[0]).emit("booking_peer_ready", { bookingId, peerId: socket.id, shouldCreateOffer: true });
          socket.emit("booking_peer_ready", { bookingId, peerId: existingSockets[0], shouldCreateOffer: false });
        } else {
          socket.emit("booking_call_waiting", { bookingId });
        }
        return undefined;
      } catch (error) {
        console.error("JOIN BOOKING CALL ERROR:", error);
        return acknowledge(callback, { success: false, message: "Unable to join video call" });
      }
    });

    socket.on("webrtc_offer", relaySignal(socket, "webrtc_offer"));
    socket.on("webrtc_answer", relaySignal(socket, "webrtc_answer"));
    socket.on("webrtc_ice_candidate", relaySignal(socket, "webrtc_ice_candidate"));
    socket.on("booking_media_state", relaySignal(socket, "booking_media_state", "media"));
    socket.on("leave_booking_call", ({ bookingId } = {}) => leaveBookingRoom(socket, String(bookingId || "")));

    socket.on("disconnecting", () => {
      [...(socket.data.bookingRooms || [])].forEach((bookingId) => {
        socket.to(roomName(bookingId)).emit("booking_peer_left", { bookingId, peerId: socket.id });
      });
    });
  });

  return io;
};

module.exports = initSocketIO;
