const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Message = require("../models/Message");
const User = require("../models/user.model");
const Provider = require("../models/provider.model");
const ServiceBooking = require("../models/ServiceBooking");
const Consultation = require("../models/Consultation");
const Astrologer = require("../models/Astrologer");
const { getJwtSecret } = require("./environment");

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
      socket.data.consultationRooms = new Set();
      return next();
    } catch {
      return next(new Error("Invalid or expired session"));
    }
  });

  const authorizeBooking = async (socket, bookingId) => {
    if (!mongoose.isValidObjectId(bookingId)) return null;
    const provider = await Provider.findOne({ userId: socket.data.user._id, "verification.status": "verified" }).select("_id").lean();
    const booking = await ServiceBooking.findOne({
      _id: bookingId,
      "payment.status": "PAID",
      status: { $in: ["CONFIRMED", "IN_PROGRESS"] },
      $or: [
        { userId: socket.data.user._id },
        ...(provider ? [{ providerId: provider._id }] : []),
      ],
    }).select("userId providerId serviceId status deliveryMode slot").populate("serviceId", "name").lean();
    if (!booking || booking.deliveryMode !== "online") return null;
    return {
      booking,
      role: String(booking.userId) === String(socket.data.user._id) ? "customer" : "provider",
    };
  };

  const leaveBookingRoom = (socket, bookingId) => {
    if (!socket.data.bookingRooms?.has(String(bookingId))) return;
    const room = roomName(bookingId);
    socket.leave(room);
    socket.data.bookingRooms.delete(String(bookingId));
    socket.to(room).emit("booking_peer_left", { bookingId, peerId: socket.id });
  };

  const authorizeConsultation = async (socket, consultationId) => {
    if (!mongoose.isValidObjectId(consultationId)) return null;
    const astrologer = await Astrologer.findOne({
      userId: socket.data.user._id,
      kycStatus: "verified",
    }).select("_id").lean();
    return Consultation.findOne({
      _id: consultationId,
      status: { $in: ["pending", "ongoing"] },
      $or: [
        { userId: socket.data.user._id },
        ...(astrologer ? [{ astrologerId: astrologer._id }] : []),
      ],
    }).select("userId astrologerId type status").lean();
  };

  const relaySignal = (eventName, valueKey = "signal") => (socket, payload = {}, callback) => {
    const bookingId = String(payload.bookingId || "");
    const targetSocket = io.sockets.sockets.get(payload.to);
    if (!socket.data.bookingRooms?.has(bookingId) || !targetSocket?.rooms.has(roomName(bookingId))) {
      return acknowledge(callback, { success: false, message: "Unauthorized call signal" });
    }
    targetSocket.emit(eventName, { bookingId, from: socket.id, [valueKey]: payload[valueKey] });
    return acknowledge(callback, { success: true });
  };

  io.on("connection", (socket) => {
    socket.on("join_booking_call", async (payload = {}, callback) => {
      try {
        const bookingId = String(payload.bookingId || "");
        const access = await authorizeBooking(socket, bookingId);
        if (!access) return acknowledge(callback, { success: false, message: "This online booking is not available for a call" });

        const room = roomName(bookingId);
        const existingSockets = [...(io.sockets.adapter.rooms.get(room) || [])].filter((id) => id !== socket.id);
        if (existingSockets.length >= 2) return acknowledge(callback, { success: false, message: "This call already has two participants" });

        socket.join(room);
        socket.data.bookingRooms.add(bookingId);
        acknowledge(callback, {
          success: true,
          role: access.role,
          booking: { id: bookingId, status: access.booking.status, serviceName: access.booking.serviceId?.name || "Online service" },
        });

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

    socket.on("webrtc_offer", relaySignal("webrtc_offer"));
    socket.on("webrtc_answer", relaySignal("webrtc_answer"));
    socket.on("webrtc_ice_candidate", relaySignal("webrtc_ice_candidate"));
    socket.on("booking_media_state", relaySignal("booking_media_state", "media"));
    socket.on("leave_booking_call", ({ bookingId } = {}) => leaveBookingRoom(socket, String(bookingId || "")));

    // Preserve the existing consultation chat contract while deriving the
    // sender from the authenticated socket instead of trusting client input.
    socket.on("join_consultation", async (consultationId, callback) => {
      const consultation = await authorizeConsultation(socket, consultationId);
      if (!consultation) return acknowledge(callback, { success: false, message: "Consultation access denied" });
      const room = String(consultationId);
      socket.join(room);
      socket.data.consultationRooms.add(room);
      return acknowledge(callback, { success: true, consultation });
    });
    socket.on("send_message", async (data = {}, callback) => {
      try {
        const room = String(data.consultationId || "");
        if (!socket.data.consultationRooms.has(room) || !String(data.text || "").trim()) {
          return acknowledge(callback, { success: false, message: "Join an authorized consultation before sending messages" });
        }
        const message = await Message.create({ consultationId: data.consultationId, senderId: socket.data.user._id, text: String(data.text).trim().slice(0, 4000) });
        io.to(room).emit("receive_message", message);
        return acknowledge(callback, { success: true, messageId: message._id });
      } catch (error) {
        console.error("MESSAGE SEND ERROR:", error.message);
        return acknowledge(callback, { success: false, message: "Unable to send message" });
      }
    });

    const secureConsultationRelay = (targetEvent, payloadKey) => (data = {}, callback) => {
      const room = String(data.consultationId || "");
      const targetId = data.userToCall || data.to;
      const target = io.sockets.sockets.get(targetId);
      if (!socket.data.consultationRooms.has(room) || !target?.rooms.has(room)) {
        return acknowledge(callback, { success: false, message: "Unauthorized consultation signal" });
      }
      target.emit(targetEvent, {
        consultationId: room,
        socket: socket.id,
        [payloadKey]: data[payloadKey],
      });
      return acknowledge(callback, { success: true });
    };
    socket.on("call_user", secureConsultationRelay("call_made", "offer"));
    socket.on("make_answer", secureConsultationRelay("answer_made", "answer"));
    socket.on("ice_candidate", secureConsultationRelay("ice_candidate", "candidate"));

    socket.on("disconnecting", () => {
      [...(socket.data.bookingRooms || [])].forEach((bookingId) => {
        socket.to(roomName(bookingId)).emit("booking_peer_left", { bookingId, peerId: socket.id });
      });
    });
  });

  return io;
};

module.exports = initSocketIO;
