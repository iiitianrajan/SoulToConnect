const mongoose = require("mongoose");
const ServiceBooking = require("../models/ServiceBooking");
const Provider = require("../models/provider.model");
const User = require("../models/user.model");
const ServiceReview = require("../models/ServiceReview");
const ProviderAvailability = require("../models/providerAvailability.model");
const ProviderService = require("../models/providerService.model");
const PaymentOrder = require("../models/PaymentOrder");
const { razorpay, razorpayConfigured } = require("../config/razorpay");
const { queueServiceBookingNotification } = require("../services/serviceBookingNotification.service");
const { canCancelServiceBooking, canRescheduleServiceBooking } = require("../utils/bookingLifecycle");
const {
  recordProcessedRefund,
  settleCompletedServiceBooking,
  upsertRefundRecord,
} = require("../services/financial.service");

const bookingPopulate = [
  { path: "serviceId", select: "name slug category image" },
  { path: "providerId", select: "fullName profileImage type userId ratingAverage reviewCount" },
  { path: "offeringId", select: "priceMinor currency durationMinutes deliveryModes" },
];
const getOwnedProvider = (userId) => Provider.findOne({ userId, "verification.status": "verified" });

const notifyCustomer = async (booking, type) => {
  const user = await User.findById(booking.userId).select("name email phone").lean();
  await queueServiceBookingNotification({ user, bookingId: booking._id, type, serviceName: booking.serviceId?.name });
};
const notifyProvider = async (booking, type) => {
  const provider = await Provider.findById(booking.providerId?._id || booking.providerId).select("userId").lean();
  if (!provider?.userId) return;
  const user = await User.findById(provider.userId).select("name email phone").lean();
  await queueServiceBookingNotification({ user, bookingId: booking._id, type, serviceName: booking.serviceId?.name });
};

const findParticipantBooking = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ success: false, message: "Invalid booking ID" });
    return null;
  }
  const provider = await Provider.findOne({
    userId: req.user.id,
    "verification.status": "verified",
  }).select("_id").lean();
  const booking = await ServiceBooking.findOne({
    _id: req.params.id,
    $or: [{ userId: req.user.id }, ...(provider ? [{ providerId: provider._id }] : [])],
  }).populate(bookingPopulate);
  if (!booking) {
    res.status(404).json({ success: false, message: "Booking not found" });
    return null;
  }
  return {
    booking,
    actor: String(booking.userId) === String(req.user.id) ? "customer" : "provider",
  };
};

const getMyServiceBookingsController = async (req, res) => {
  try {
    const bookings = await ServiceBooking.find({ userId: req.user.id }).populate(bookingPopulate).sort({ "slot.startAt": -1 }).lean();
    const reviewedBookingIds = await ServiceReview.find({ userId: req.user.id, bookingId: { $in: bookings.map((booking) => booking._id) } }).distinct("bookingId");
    const now = new Date();
    return res.json({
      success: true,
      upcoming: bookings.filter((booking) => booking.slot.startAt >= now && !["CANCELLED", "COMPLETED"].includes(booking.status)),
      past: bookings.filter((booking) => booking.slot.startAt < now || ["CANCELLED", "COMPLETED"].includes(booking.status)),
      reviewedBookingIds: reviewedBookingIds.map(String),
    });
  } catch (error) {
    console.error("GET SERVICE BOOKINGS ERROR:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const getProviderServiceBookingsController = async (req, res) => {
  try {
    const provider = await getOwnedProvider(req.user.id);
    if (!provider) return res.status(403).json({ success: false, message: "A verified provider profile is required" });
    const bookings = await ServiceBooking.find({ providerId: provider._id, status: { $ne: "PAYMENT_PENDING" } })
      .populate(bookingPopulate).populate("userId", "name email phone profilePicture").sort({ "slot.startAt": 1 }).lean();
    return res.json({ success: true, bookings });
  } catch (error) {
    console.error("GET PROVIDER SERVICE BOOKINGS ERROR:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const getServiceBookingController = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid booking ID" });
    const provider = await Provider.findOne({ userId: req.user.id }).select("_id").lean();
    const booking = await ServiceBooking.findOne({
      _id: req.params.id,
      $or: [{ userId: req.user.id }, ...(provider ? [{ providerId: provider._id }] : [])],
    }).populate(bookingPopulate).populate("userId", "name profilePicture");
    if (!booking) return res.status(404).json({ success: false, message: "Booking not found" });
    return res.json({ success: true, booking });
  } catch (error) {
    console.error("GET SERVICE BOOKING ERROR:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const findProviderBooking = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ success: false, message: "Invalid booking ID" });
    return null;
  }
  const provider = await getOwnedProvider(req.user.id);
  if (!provider) {
    res.status(403).json({ success: false, message: "A verified provider profile is required" });
    return null;
  }
  const booking = await ServiceBooking.findOne({ _id: req.params.id, providerId: provider._id }).populate(bookingPopulate);
  if (!booking) res.status(404).json({ success: false, message: "Booking not found" });
  return booking;
};

const authorizeProviderServiceBooking = async (req, res, next) => {
  try {
    const booking = await findProviderBooking(req, res);
    if (!booking) return;
    req.serviceBooking = booking;
    return next();
  } catch (error) {
    console.error("AUTHORIZE SERVICE BOOKING ERROR:", error);
    return res.status(500).json({ success: false, message: "Unable to authorize booking" });
  }
};

const startServiceBookingController = async (req, res) => {
  try {
    const booking = req.serviceBooking || await findProviderBooking(req, res);
    if (!booking) return;
    if (booking.status !== "CONFIRMED" || booking.payment.status !== "PAID") return res.status(409).json({ success: false, message: "Only a paid, confirmed booking can be started" });
    booking.status = "IN_PROGRESS";
    booking.execution.startedAt = new Date();
    booking.execution.providerNote = String(req.body.providerNote || "").trim();
    booking.execution.meetingLink = String(req.body.meetingLink || "").trim();
    await booking.save();
    await notifyCustomer(booking, "SERVICE_STARTED");
    return res.json({ success: true, message: "Service marked in progress", booking });
  } catch (error) {
    console.error("START SERVICE BOOKING ERROR:", error);
    return res.status(500).json({ success: false, message: "Unable to start service" });
  }
};

const addServiceProofController = async (req, res) => {
  try {
    const booking = req.serviceBooking || await findProviderBooking(req, res);
    if (!booking) return;
    if (!["CONFIRMED", "IN_PROGRESS"].includes(booking.status)) return res.status(409).json({ success: false, message: "Proof can only be added to an active booking" });
    if (!req.files?.length) return res.status(400).json({ success: false, message: "Select at least one proof file" });
    const caption = String(req.body.caption || "").trim();
    booking.execution.proofs.push(...req.files.map((file) => ({
      url: file.path,
      publicId: file.filename || "",
      resourceType: file.mimetype?.split("/")[0] || "file",
      originalName: file.originalname || "",
      caption,
    })));
    await booking.save();
    await notifyCustomer(booking, "PROOF_ADDED");
    return res.status(201).json({ success: true, message: "Proof uploaded", proofs: booking.execution.proofs });
  } catch (error) {
    console.error("ADD SERVICE PROOF ERROR:", error);
    return res.status(500).json({ success: false, message: "Unable to upload proof" });
  }
};

const completeServiceBookingController = async (req, res) => {
  try {
    let booking = await findProviderBooking(req, res);
    if (!booking) return;
    if (booking.status !== "IN_PROGRESS") return res.status(409).json({ success: false, message: "Start the service before completing it" });
    if (!booking.execution.proofs.length) return res.status(409).json({ success: false, message: "Upload at least one delivery proof before completion" });
    if (req.body.providerNote) booking.execution.providerNote = String(req.body.providerNote).trim();
    booking.status = "COMPLETED";
    booking.execution.completedAt = new Date();
    await booking.save();
    let settlementPending = false;
    try {
      await settleCompletedServiceBooking(booking);
      booking = await ServiceBooking.findById(booking._id).populate(bookingPopulate);
    } catch (error) {
      // Service completion is a real-world event and must not be rolled back
      // because an internal accounting write needs an admin retry.
      settlementPending = true;
      console.error("SERVICE SETTLEMENT ERROR:", error.message);
    }
    await notifyCustomer(booking, "SERVICE_COMPLETED");
    return res.json({
      success: true,
      message: settlementPending
        ? "Service completed. Earnings are pending financial reconciliation."
        : "Service completed and earnings are available",
      booking,
      settlementPending,
    });
  } catch (error) {
    console.error("COMPLETE SERVICE BOOKING ERROR:", error);
    return res.status(500).json({ success: false, message: "Unable to complete service" });
  }
};

const refundCancelledBooking = async (booking) => {
  if (booking.payment.status !== "PAID" || !booking.payment.paymentId) {
    return { required: false, status: "NOT_REQUIRED" };
  }

  const requestedAt = new Date();
  booking.payment.status = "REFUND_PENDING";
  booking.payment.refund = {
    ...booking.payment.refund?.toObject?.(),
    amountMinor: booking.payment.amountMinor,
    status: "PENDING",
    requestedAt,
    processedAt: null,
    failureReason: "",
  };
  await booking.save();

  const paymentOrder = await PaymentOrder.findById(booking.paymentOrderId);
  if (paymentOrder) {
    await upsertRefundRecord({
      paymentOrder,
      serviceBooking: booking,
      amountMinor: booking.payment.amountMinor,
      reason: booking.cancellation.reason || "Booking cancelled",
      status: "PENDING",
    }).catch((error) => console.error("REFUND RECORD ERROR:", error.message));
  }

  try {
    if (!razorpayConfigured) throw new Error("Payment gateway is not configured for automatic refunds");
    const refund = await razorpay.payments.refund(booking.payment.paymentId, {
      amount: booking.payment.amountMinor,
      notes: { bookingId: String(booking._id), reason: booking.cancellation.reason || "Booking cancelled" },
    });
    const processed = refund.status === "processed";
    booking.payment.status = processed ? "REFUNDED" : "REFUND_PENDING";
    booking.payment.refund.refundId = refund.id;
    booking.payment.refund.status = processed ? "PROCESSED" : "PENDING";
    booking.payment.refund.processedAt = processed ? new Date() : null;
    await booking.save();
    await PaymentOrder.updateOne(
      { _id: booking.paymentOrderId },
      {
        $set: {
          "refund.refundId": refund.id,
          "refund.amountMinor": booking.payment.amountMinor,
          "refund.status": processed ? "PROCESSED" : "PENDING",
          "refund.requestedAt": requestedAt,
          "refund.processedAt": processed ? new Date() : null,
          "refund.failureReason": "",
        },
      },
    );
    if (processed && paymentOrder) {
      await recordProcessedRefund({
        paymentOrder,
        serviceBooking: booking,
        gatewayRefundId: refund.id,
        amountMinor: booking.payment.amountMinor,
        reason: booking.cancellation.reason || "Booking cancelled",
      }).catch((error) => console.error("REFUND ACCOUNTING ERROR:", error.message));
    } else if (paymentOrder) {
      await upsertRefundRecord({
        paymentOrder,
        serviceBooking: booking,
        gatewayRefundId: refund.id,
        amountMinor: booking.payment.amountMinor,
        reason: booking.cancellation.reason || "Booking cancelled",
        status: "PENDING",
      }).catch((error) => console.error("REFUND RECORD ERROR:", error.message));
    }
    return { required: true, status: booking.payment.refund.status, refundId: refund.id };
  } catch (error) {
    const failureReason = String(error.error?.description || error.message || "Refund request failed").slice(0, 500);
    booking.payment.status = "REFUND_FAILED";
    booking.payment.refund.status = "FAILED";
    booking.payment.refund.failureReason = failureReason;
    await booking.save();
    await PaymentOrder.updateOne(
      { _id: booking.paymentOrderId },
      {
        $set: {
          "refund.amountMinor": booking.payment.amountMinor,
          "refund.status": "FAILED",
          "refund.requestedAt": requestedAt,
          "refund.failureReason": failureReason,
        },
      },
    );
    if (paymentOrder) {
      await upsertRefundRecord({
        paymentOrder,
        serviceBooking: booking,
        amountMinor: booking.payment.amountMinor,
        reason: booking.cancellation.reason || "Booking cancelled",
        status: "FAILED",
        failureReason,
      }).catch((recordError) => console.error("REFUND RECORD ERROR:", recordError.message));
    }
    return { required: true, status: "FAILED", failureReason };
  }
};

const cancelServiceBookingController = async (req, res) => {
  try {
    const access = await findParticipantBooking(req, res);
    if (!access) return;
    const decision = canCancelServiceBooking(access.booking, access.actor);
    if (!decision.allowed) return res.status(409).json({ success: false, message: decision.message });

    const reason = String(req.body.reason || "").trim().slice(0, 500);
    if (!reason) return res.status(400).json({ success: false, message: "Cancellation reason is required" });

    const booking = await ServiceBooking.findOneAndUpdate(
      { _id: access.booking._id, status: "CONFIRMED" },
      {
        $set: {
          status: "CANCELLED",
          cancellation: { cancelledAt: new Date(), initiatedBy: access.actor, reason },
        },
      },
      { new: true, runValidators: true },
    ).populate(bookingPopulate);
    if (!booking) return res.status(409).json({ success: false, message: "Booking status changed; refresh and try again" });

    await ProviderAvailability.updateOne(
      { _id: booking.availabilityId, bookingId: booking._id, status: "booked" },
      { $set: { status: "available", bookingId: null, hold: null } },
    );

    const refund = await refundCancelledBooking(booking);
    await Promise.all([
      notifyCustomer(booking, "BOOKING_CANCELLED"),
      notifyProvider(booking, "BOOKING_CANCELLED"),
    ]);
    const requiresReview = refund.status === "FAILED";
    return res.status(requiresReview ? 202 : 200).json({
      success: !requiresReview,
      cancellationAccepted: true,
      refundRequiresReview: requiresReview,
      message: requiresReview
        ? "Booking cancelled. The automatic refund needs support review."
        : refund.required
          ? "Booking cancelled and refund initiated."
          : "Booking cancelled.",
      booking,
      refund,
    });
  } catch (error) {
    console.error("CANCEL SERVICE BOOKING ERROR:", error);
    return res.status(500).json({ success: false, message: "Unable to cancel booking" });
  }
};

const rescheduleServiceBookingController = async (req, res) => {
  let claimedAvailability = null;
  try {
    const access = await findParticipantBooking(req, res);
    if (!access) return;
    const decision = canRescheduleServiceBooking(access.booking, access.actor);
    if (!decision.allowed) return res.status(409).json({ success: false, message: decision.message });

    const { availabilityId } = req.body;
    if (!mongoose.isValidObjectId(availabilityId)) {
      return res.status(400).json({ success: false, message: "Valid availabilityId is required" });
    }
    if (String(availabilityId) === String(access.booking.availabilityId)) {
      return res.status(400).json({ success: false, message: "Choose a different availability slot" });
    }

    const [candidate, offering] = await Promise.all([
      ProviderAvailability.findOne({
        _id: availabilityId,
        providerId: access.booking.providerId,
        status: "available",
        startAt: { $gt: new Date() },
        deliveryModes: access.booking.deliveryMode,
      }).lean(),
      ProviderService.findById(access.booking.offeringId).select("durationMinutes").lean(),
    ]);
    if (!candidate || !offering) {
      return res.status(409).json({ success: false, message: "The selected slot is no longer available" });
    }
    if (candidate.endAt.getTime() - candidate.startAt.getTime() < offering.durationMinutes * 60 * 1000) {
      return res.status(409).json({ success: false, message: "The selected slot is shorter than the service duration" });
    }

    claimedAvailability = await ProviderAvailability.findOneAndUpdate(
      { _id: availabilityId, status: "available" },
      { $set: { status: "booked", bookingId: access.booking._id, hold: null } },
      { new: true },
    );
    if (!claimedAvailability) {
      return res.status(409).json({ success: false, message: "The selected slot was just claimed" });
    }

    const previousAvailabilityId = access.booking.availabilityId;
    access.booking.rescheduleHistory.push({
      previousAvailabilityId,
      previousStartAt: access.booking.slot.startAt,
      previousEndAt: access.booking.slot.endAt,
      changedBy: access.actor,
    });
    access.booking.availabilityId = claimedAvailability._id;
    access.booking.slot = {
      startAt: claimedAvailability.startAt,
      endAt: claimedAvailability.endAt,
      timezone: claimedAvailability.timezone,
    };
    await access.booking.save();

    await ProviderAvailability.updateOne(
      { _id: previousAvailabilityId, bookingId: access.booking._id, status: "booked" },
      { $set: { status: "available", bookingId: null, hold: null } },
    );
    claimedAvailability = null;
    await Promise.all([
      notifyCustomer(access.booking, "BOOKING_RESCHEDULED"),
      notifyProvider(access.booking, "BOOKING_RESCHEDULED"),
    ]);
    return res.json({ success: true, message: "Booking rescheduled", booking: access.booking });
  } catch (error) {
    if (claimedAvailability) {
      await ProviderAvailability.updateOne(
        { _id: claimedAvailability._id, bookingId: claimedAvailability.bookingId },
        { $set: { status: "available", bookingId: null, hold: null } },
      ).catch(() => undefined);
    }
    console.error("RESCHEDULE SERVICE BOOKING ERROR:", error);
    return res.status(500).json({ success: false, message: "Unable to reschedule booking" });
  }
};

module.exports = {
  getMyServiceBookingsController,
  getProviderServiceBookingsController,
  getServiceBookingController,
  startServiceBookingController,
  addServiceProofController,
  completeServiceBookingController,
  cancelServiceBookingController,
  rescheduleServiceBookingController,
  authorizeProviderServiceBooking,
};
