const crypto = require("crypto");
const mongoose = require("mongoose");
const { razorpay, razorpayConfigured } = require("../config/razorpay");
const verifySignature = require("../utils/verifySignature");
const PaymentOrder = require("../models/PaymentOrder");
const ServiceBooking = require("../models/ServiceBooking");
const Booking = require("../models/Booking");
const Puja = require("../models/Puja");
const ProviderService = require("../models/providerService.model");
const ProviderAvailability = require("../models/providerAvailability.model");
const User = require("../models/user.model");
const WalletTransaction = require("../models/WalletTransaction");
const { queueServiceBookingNotification } = require("../services/serviceBookingNotification.service");
const { enqueueNotificationEmail } = require("../services/notificationQueue.service");
const { sendBookingNotification } = require("../utils/notificationService");
const {
  recordCapturedPayment,
  recordProcessedRefund,
  upsertRefundRecord,
} = require("../services/financial.service");

const syncCapturedPaymentAccounting = async (paymentOrder) => {
  try {
    await recordCapturedPayment(paymentOrder);
    return true;
  } catch (error) {
    // A captured gateway payment remains successful even when the internal
    // ledger needs reconciliation. The finance admin endpoint can retry it.
    console.error("PAYMENT ACCOUNTING ERROR:", error.message);
    return false;
  }
};

const publicOrder = (paymentOrder) => ({
  id: paymentOrder.gatewayOrderId,
  amount: paymentOrder.amountMinor,
  currency: paymentOrder.currency,
  key_id: process.env.RAZORPAY_KEY_ID,
  paymentOrderId: paymentOrder._id,
  contextType: paymentOrder.contextType,
});

const buildReceipt = (prefix, value) =>
  `stc_${prefix}_${String(value).replace(/[^a-zA-Z0-9]/g, "").slice(-20)}_${Date.now().toString().slice(-8)}`.slice(0, 40);

const findExistingOrder = async (filter) =>
  PaymentOrder.findOne({ ...filter, status: { $in: ["created", "paid"] } }).sort({ createdAt: -1 });

const createGatewayOrder = async ({ amountMinor, currency, receipt, contextType }) =>
  razorpay.orders.create({
    amount: amountMinor,
    currency: String(currency || process.env.DEFAULT_CURRENCY || "INR").toUpperCase(),
    receipt,
    notes: { contextType },
  });

const cleanText = (value, max = 250) => String(value || "").trim().slice(0, max);
const normalizeAddress = (value = {}) => ({
  line1: cleanText(value.line1),
  line2: cleanText(value.line2),
  city: cleanText(value.city, 120),
  region: cleanText(value.region, 120),
  postalCode: cleanText(value.postalCode, 30),
  countryCode: cleanText(value.countryCode || "IN", 2).toUpperCase(),
});
const validAddress = (address) =>
  Boolean(address.line1 && address.city && /^[A-Z]{2}$/.test(address.countryCode));

const resolvePaymentContext = async (req) => {
  const { holdId, bookingId } = req.body;

  if (holdId) {
    if (!mongoose.isValidObjectId(holdId)) {
      return { error: "Invalid hold ID", status: 400 };
    }

    const availability = await ProviderAvailability.findOne({
      status: "held",
      "hold.holdId": holdId,
      "hold.userId": req.user.id,
      "hold.expiresAt": { $gt: new Date() },
    });

    if (!availability) return { error: "Active slot hold not found or expired", status: 409 };

    const offering = await ProviderService.findOne({
      _id: availability.hold.offeringId,
      providerId: availability.providerId,
      isActive: true,
    }).populate("serviceId", "name isActive");

    if (!offering || !offering.serviceId?.isActive) {
      return { error: "Service offering is no longer active", status: 409 };
    }

    const deliveryMode = availability.hold.deliveryMode || offering.deliveryModes.find((mode) => availability.deliveryModes.includes(mode));
    if (!deliveryMode) return { error: "No compatible delivery mode remains", status: 409 };

    const serviceAddress = normalizeAddress(req.body.serviceAddress);
    if (deliveryMode === "in_person" && !validAddress(serviceAddress)) {
      return { error: "A valid service address and two-letter country code are required", status: 400 };
    }

    const existing = await findExistingOrder({ holdId });
    if (existing) return { existing };

    const retryOrder = await PaymentOrder.findOne({ holdId, status: "failed" });

    return {
      contextType: "catalog_hold",
      amountMinor: offering.priceMinor,
      currency: offering.currency,
      receipt: buildReceipt("hold", holdId),
      holdId,
      availabilityId: availability._id,
      offeringId: offering._id,
      deliveryMode,
      serviceAddress,
      customerTimezone: cleanText(req.body.customerTimezone || "UTC", 100),
      customerLocale: cleanText(req.body.customerLocale || "en-IN", 50),
      holdExpiresAt: availability.hold.expiresAt,
      retryOrder,
    };
  }

  if (bookingId) {
    if (!mongoose.isValidObjectId(bookingId)) {
      return { error: "Invalid booking ID", status: 400 };
    }

    const booking = await Booking.findOne({
      _id: bookingId,
      user: req.user.id,
      status: { $ne: "CANCELLED" },
      $or: [
        { "payment.expiresAt": null },
        { "payment.expiresAt": { $gt: new Date() } },
      ],
    });

    if (!booking) return { error: "Payable booking not found", status: 404 };
    if (booking.payment.status === "PAID") return { error: "Booking is already paid", status: 409 };

    const amountMinor = Math.round(Number(booking.payment.amount) * 100);
    if (!Number.isSafeInteger(amountMinor) || amountMinor < 1) {
      return { error: "Booking has no payable amount", status: 409 };
    }

    const existing = await findExistingOrder({ bookingId });
    if (existing) return { existing };

    return {
      contextType: "puja_booking",
      amountMinor,
      currency: booking.payment.currency || process.env.DEFAULT_CURRENCY || "INR",
      receipt: buildReceipt("booking", bookingId),
      bookingId,
    };
  }

  const walletTopupAmount = Number(req.body.walletTopupAmount);
  if (Number.isFinite(walletTopupAmount)) {
    if (walletTopupAmount < 1 || walletTopupAmount > 10000000) {
      return { error: "Invalid wallet top-up amount", status: 400 };
    }
    return {
      contextType: "wallet_topup",
      amountMinor: Math.round(walletTopupAmount * 100),
      currency: String(req.body.currency || process.env.DEFAULT_CURRENCY || "INR").toUpperCase(),
      receipt: buildReceipt("wallet", new mongoose.Types.ObjectId()),
    };
  }

  // Compatibility path for the existing standalone checkout.
  const amount = Number(req.body.amount);
  if (!Number.isFinite(amount) || amount < 1 || amount > 10000000) {
    return { error: "Invalid amount", status: 400 };
  }

  return {
    contextType: "standalone",
    amountMinor: Math.round(amount * 100),
    currency: String(req.body.currency || process.env.DEFAULT_CURRENCY || "INR").toUpperCase(),
    receipt: buildReceipt("standalone", new mongoose.Types.ObjectId()),
  };
};

const createOrder = async (req, res) => {
  if (!razorpayConfigured) {
    return res.status(503).json({ success: false, message: "Payment gateway is not configured" });
  }
  let context;
  try {
    context = await resolvePaymentContext(req);
    if (context.error) return res.status(context.status).json({ success: false, message: context.error });

    if (context.existing) {
      return res.json({
        success: true,
        ...publicOrder(context.existing),
        reused: true,
      });
    }

    const gatewayOrder = await createGatewayOrder(context);
    const paymentData = {
      userId: req.user.id,
      gatewayOrderId: gatewayOrder.id,
      contextType: context.contextType,
      holdId: context.holdId || null,
      availabilityId: context.availabilityId || null,
      offeringId: context.offeringId || null,
      bookingId: context.bookingId || null,
      deliveryMode: context.deliveryMode,
      serviceAddress: context.serviceAddress,
      customerTimezone: context.customerTimezone,
      customerLocale: context.customerLocale,
      amountMinor: gatewayOrder.amount,
      currency: gatewayOrder.currency,
      receipt: context.receipt,
      status: "created",
      gatewayPaymentId: undefined,
      signature: null,
      paidAt: null,
      failureReason: null,
    };

    let paymentOrder;
    if (context.retryOrder) {
      Object.assign(context.retryOrder, paymentData);
      paymentOrder = await context.retryOrder.save();
    } else {
      paymentOrder = await PaymentOrder.create(paymentData);
    }

    if (context.contextType === "puja_booking") {
      await Booking.updateOne(
        { _id: context.bookingId, user: req.user.id, "payment.status": { $ne: "PAID" } },
        {
          $set: {
            status: "PENDING",
            "payment.status": "PENDING",
            "payment.method": "RAZORPAY",
          },
        },
      );
    }

    return res.json({
      success: true,
      ...publicOrder(paymentOrder),
      holdExpiresAt: context.holdExpiresAt,
      prefill: {
        name: req.user.name,
        email: req.user.email,
        contact: req.user.phone,
      },
    });
  } catch (error) {
    if (error?.code === 11000 && context?.holdId) {
      const existing = await findExistingOrder({ holdId: context.holdId });
      if (existing) {
        return res.json({ success: true, ...publicOrder(existing), reused: true });
      }
    }

    console.error("ORDER CREATION ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create payment order",
      details: error.error?.description || error.message,
    });
  }
};

const finalizeCatalogPayment = async (paymentOrder, paymentId) => {
  const existingBooking = await ServiceBooking.findOne({ paymentOrderId: paymentOrder._id });
  if (existingBooking) return { booking: existingBooking };

  const availability = await ProviderAvailability.findOne({
    _id: paymentOrder.availabilityId,
    status: "held",
    "hold.holdId": paymentOrder.holdId,
    "hold.userId": paymentOrder.userId,
    "hold.offeringId": paymentOrder.offeringId,
  });

  if (!availability) return { needsReview: true, reason: "Held slot is no longer available" };

  const offering = await ProviderService.findById(paymentOrder.offeringId).populate("serviceId", "name");
  if (!offering) return { needsReview: true, reason: "Service offering no longer exists" };

  const booking = new ServiceBooking({
    userId: paymentOrder.userId,
    providerId: availability.providerId,
    serviceId: offering.serviceId._id,
    offeringId: offering._id,
    availabilityId: availability._id,
    paymentOrderId: paymentOrder._id,
    holdId: paymentOrder.holdId,
    slot: {
      startAt: availability.startAt,
      endAt: availability.endAt,
      timezone: availability.timezone,
    },
    deliveryMode: paymentOrder.deliveryMode,
    serviceAddress: paymentOrder.serviceAddress,
    customerLocale: paymentOrder.customerLocale,
    status: "CONFIRMED",
    payment: {
      status: "PAID",
      orderId: paymentOrder.gatewayOrderId,
      paymentId,
      amountMinor: paymentOrder.amountMinor,
      currency: paymentOrder.currency,
      paidAt: new Date(),
    },
  });

  const bookedSlot = await ProviderAvailability.findOneAndUpdate(
    {
      _id: availability._id,
      status: "held",
      "hold.holdId": paymentOrder.holdId,
      "hold.userId": paymentOrder.userId,
    },
    {
      $set: {
        status: "booked",
        hold: null,
        bookingId: booking._id,
      },
    },
    { new: true },
  );

  if (!bookedSlot) return { needsReview: true, reason: "Slot was claimed during payment finalization" };

  try {
    await booking.save();
    const user = await User.findById(paymentOrder.userId).select("name email phone").lean();
    await queueServiceBookingNotification({
      user,
      bookingId: booking._id,
      type: "BOOKING_CONFIRMED",
      serviceName: offering.serviceId.name,
    });
    return { booking, serviceName: offering.serviceId.name };
  } catch (error) {
    console.error("SERVICE BOOKING SAVE ERROR:", error);
    return { needsReview: true, reason: "Slot was secured but booking persistence failed" };
  }
};

const finalizePaymentOrder = async (paymentOrder, paymentId, signature = null) => {
  if (["paid", "paid_needs_review"].includes(paymentOrder.status)) {
    const booking = paymentOrder.contextType === "catalog_hold"
      ? await ServiceBooking.findOne({ paymentOrderId: paymentOrder._id })
      : null;
    const walletTransaction = paymentOrder.contextType === "wallet_topup" && paymentOrder.gatewayPaymentId
      ? await WalletTransaction.findOne({ referenceId: paymentOrder.gatewayPaymentId, type: "credit" })
      : null;
    const accountingPosted = await syncCapturedPaymentAccounting(paymentOrder);
    return {
      booking,
      walletTransaction,
      alreadyProcessed: true,
      needsReview: paymentOrder.status === "paid_needs_review",
      reason: paymentOrder.failureReason || null,
      accountingPosted,
    };
  }

  let result = {};

  if (paymentOrder.contextType === "catalog_hold") {
    result = await finalizeCatalogPayment(paymentOrder, paymentId);
  } else if (paymentOrder.contextType === "puja_booking") {
    const booking = await Booking.findOneAndUpdate(
      { _id: paymentOrder.bookingId, user: paymentOrder.userId, status: { $ne: "CANCELLED" } },
      {
        $set: {
          status: "CONFIRMED",
          "payment.status": "PAID",
          "payment.transactionId": paymentId,
          "payment.method": "RAZORPAY",
          "payment.expiresAt": null,
        },
      },
      { new: true },
    );
    if (!booking) result = { needsReview: true, reason: "Linked puja booking is unavailable" };
    else {
      result = { booking };
      const [puja, bookingUser] = await Promise.all([
        Puja.findById(booking.puja).select("name").lean(),
        User.findById(booking.user).select("name email phone").lean(),
      ]);
      if (bookingUser?.phone) {
        sendBookingNotification({
          phone: bookingUser.phone,
          name: booking.name || bookingUser.name,
          pujaName: puja?.name || "Puja service",
          date: booking.slot.date,
          startTime: booking.slot.startTime,
          bookingId: booking._id,
        }).catch((error) => console.error("PUJA NOTIFICATION ERROR:", error.message));
      }
    }
  } else if (paymentOrder.contextType === "wallet_topup") {
    const amount = paymentOrder.amountMinor / 100;
    const transaction = await WalletTransaction.findOneAndUpdate(
      { referenceId: paymentId, type: "credit" },
      {
        $setOnInsert: {
          userId: paymentOrder.userId,
          amount,
          currency: paymentOrder.currency,
          type: "credit",
          description: "Wallet top-up",
          referenceId: paymentId,
          status: "success",
        },
      },
      { upsert: true, new: true, runValidators: true },
    );
    result = { walletTransaction: transaction };
  }

  paymentOrder.gatewayPaymentId = paymentId;
  paymentOrder.signature = signature;
  paymentOrder.paidAt = new Date();
  paymentOrder.status = result.needsReview ? "paid_needs_review" : "paid";
  paymentOrder.failureReason = result.reason || null;
  await paymentOrder.save();
  result.accountingPosted = await syncCapturedPaymentAccounting(paymentOrder);

  const paymentUser = await User.findById(paymentOrder.userId).select("name email").lean();
  if (paymentUser?.email) {
    await enqueueNotificationEmail(
      "PAYMENT_SUCCESS",
      {
        email: paymentUser.email,
        name: paymentUser.name,
        amountMinor: paymentOrder.amountMinor,
        currency: paymentOrder.currency,
        paymentId,
        bookingId: result.booking?._id || paymentOrder.bookingId || null,
        serviceName: result.serviceName || (paymentOrder.contextType === "puja_booking" ? "Puja booking" : "SoulToConnect service"),
        bookingConfirmed: !result.needsReview,
      },
      { jobId: `payment-${paymentOrder._id}` },
    );
  }

  return result;
};

const verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ success: false, message: "Incomplete payment verification payload" });
    }

    const paymentOrder = await PaymentOrder.findOne({
      gatewayOrderId: razorpay_order_id,
      userId: req.user.id,
    }).select("+signature");

    if (!paymentOrder) return res.status(404).json({ success: false, message: "Payment order not found" });

    if (!verifySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
      return res.status(400).json({ success: false, message: "Invalid payment signature" });
    }

    const result = await finalizePaymentOrder(paymentOrder, razorpay_payment_id, razorpay_signature);

    if (result.needsReview) {
      return res.status(202).json({
        success: false,
        paymentReceived: true,
        needsReview: true,
        message: "Payment was received, but booking confirmation requires support review",
      });
    }

    const message = paymentOrder.contextType === "standalone"
      ? "Payment verified"
      : "Payment verified and booking updated";

    return res.json({
      success: true,
      message,
      contextType: paymentOrder.contextType,
      booking: result.booking || null,
      walletTransaction: result.walletTransaction || null,
      alreadyProcessed: Boolean(result.alreadyProcessed),
    });
  } catch (error) {
    console.error("PAYMENT VERIFICATION ERROR:", error);
    return res.status(500).json({ success: false, message: "Payment verification failed" });
  }
};

const safeEqualHex = (left, right) => {
  if (
    typeof left !== "string" ||
    typeof right !== "string" ||
    left.length !== right.length ||
    !/^[a-f0-9]+$/i.test(left) ||
    !/^[a-f0-9]+$/i.test(right)
  ) return false;
  return crypto.timingSafeEqual(Buffer.from(left, "hex"), Buffer.from(right, "hex"));
};

const handleRazorpayWebhook = async (req, res) => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const receivedSignature = req.headers["x-razorpay-signature"];
    if (!webhookSecret || !receivedSignature || !Buffer.isBuffer(req.body)) {
      return res.status(400).json({ success: false, message: "Webhook is not configured" });
    }

    const expectedSignature = crypto.createHmac("sha256", webhookSecret).update(req.body).digest("hex");
    if (!safeEqualHex(expectedSignature, receivedSignature)) {
      return res.status(400).json({ success: false, message: "Invalid webhook signature" });
    }

    const event = JSON.parse(req.body.toString("utf8"));
    const refund = event.payload?.refund?.entity;
    if (["refund.processed", "refund.failed"].includes(event.event) && refund?.payment_id) {
      const processed = event.event === "refund.processed";
      const paymentOrder = await PaymentOrder.findOne({ gatewayPaymentId: refund.payment_id });
      if (!paymentOrder) return res.json({ success: true, ignored: true });
      const refundFields = {
        "refund.refundId": refund.id,
        "refund.amountMinor": Number(refund.amount || paymentOrder.amountMinor),
        "refund.status": processed ? "PROCESSED" : "FAILED",
        "refund.processedAt": processed ? new Date() : null,
        "refund.failureReason": processed ? "" : String(refund.error_description || "Refund failed").slice(0, 500),
      };
      await PaymentOrder.updateOne({ _id: paymentOrder._id }, { $set: refundFields });
      const serviceBooking = await ServiceBooking.findOneAndUpdate(
        { paymentOrderId: paymentOrder._id },
        {
          $set: {
            "payment.status": processed ? "REFUNDED" : "REFUND_FAILED",
            "payment.refund.refundId": refund.id,
            "payment.refund.amountMinor": Number(refund.amount || paymentOrder.amountMinor),
            "payment.refund.status": processed ? "PROCESSED" : "FAILED",
            "payment.refund.processedAt": processed ? new Date() : null,
            "payment.refund.failureReason": processed ? "" : String(refund.error_description || "Refund failed").slice(0, 500),
          },
        },
        { new: true },
      );
      if (processed) {
        await recordProcessedRefund({
          paymentOrder,
          serviceBooking,
          gatewayRefundId: refund.id,
          amountMinor: Number(refund.amount || paymentOrder.amountMinor),
          reason: serviceBooking?.cancellation?.reason || "Gateway refund",
        }).catch((error) => console.error("REFUND ACCOUNTING ERROR:", error.message));
      } else {
        await upsertRefundRecord({
          paymentOrder,
          serviceBooking,
          gatewayRefundId: refund.id,
          amountMinor: Number(refund.amount || paymentOrder.amountMinor),
          reason: serviceBooking?.cancellation?.reason || "Gateway refund",
          status: "FAILED",
          failureReason: refund.error_description || "Refund failed",
        }).catch((error) => console.error("REFUND RECORD ERROR:", error.message));
      }
      return res.json({ success: true });
    }

    const payment = event.payload?.payment?.entity;
    if (!payment?.order_id) return res.json({ success: true, ignored: true });

    const paymentOrder = await PaymentOrder.findOne({ gatewayOrderId: payment.order_id }).select("+signature");
    if (!paymentOrder) return res.json({ success: true, ignored: true });

    if (event.event === "payment.captured") {
      if (
        Number(payment.amount) !== paymentOrder.amountMinor ||
        String(payment.currency || "").toUpperCase() !== paymentOrder.currency
      ) {
        paymentOrder.status = "paid_needs_review";
        paymentOrder.gatewayPaymentId = payment.id;
        paymentOrder.paidAt = new Date();
        paymentOrder.failureReason = "Gateway payment amount or currency did not match the order";
        paymentOrder.accounting.status = "REVIEW";
        paymentOrder.accounting.failureReason = "Gateway amount or currency mismatch requires manual review";
        await paymentOrder.save();
        return res.json({ success: true, needsReview: true });
      }
      await finalizePaymentOrder(paymentOrder, payment.id);
    } else if (event.event === "payment.failed" && paymentOrder.status === "created") {
      paymentOrder.status = "failed";
      paymentOrder.failureReason = payment.error_description || "Payment failed";
      await paymentOrder.save();

      if (paymentOrder.contextType === "puja_booking") {
        await Booking.updateOne(
          { _id: paymentOrder.bookingId, "payment.status": { $ne: "PAID" } },
          { $set: { status: "PENDING", "payment.status": "FAILED" } },
        );
      }
    }

    return res.json({ success: true });
  } catch (error) {
    console.error("RAZORPAY WEBHOOK ERROR:", error);
    return res.status(500).json({ success: false });
  }
};

module.exports = {
  createOrder,
  verifyPayment,
  handleRazorpayWebhook,
  finalizePaymentOrder,
};
