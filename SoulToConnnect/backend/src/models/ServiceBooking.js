const mongoose = require("mongoose");

const serviceBookingSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: "Provider", required: true, index: true },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: "Service", required: true },
    offeringId: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderService", required: true },
    availabilityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProviderAvailability",
      required: true,
      unique: true,
    },
    paymentOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PaymentOrder",
      required: true,
      unique: true,
    },
    holdId: { type: mongoose.Schema.Types.ObjectId, required: true },
    slot: {
      startAt: { type: Date, required: true },
      endAt: { type: Date, required: true },
      timezone: { type: String, required: true },
    },
    deliveryMode: {
      type: String,
      enum: ["online", "in_person"],
      required: true,
    },
    status: {
      type: String,
      enum: ["PAYMENT_PENDING", "CONFIRMED", "IN_PROGRESS", "CANCELLED", "COMPLETED"],
      default: "PAYMENT_PENDING",
      index: true,
    },
    serviceAddress: {
      line1: { type: String, trim: true, maxlength: 250, default: "" },
      line2: { type: String, trim: true, maxlength: 250, default: "" },
      city: { type: String, trim: true, maxlength: 120, default: "" },
      region: { type: String, trim: true, maxlength: 120, default: "" },
      postalCode: { type: String, trim: true, maxlength: 30, default: "" },
      countryCode: { type: String, trim: true, uppercase: true, match: /^[A-Z]{2}$/, default: "IN" },
    },
    customerLocale: { type: String, trim: true, maxlength: 50, default: "en-IN" },
    cancellation: {
      cancelledAt: { type: Date, default: null },
      initiatedBy: { type: String, enum: ["customer", "provider", "admin", null], default: null },
      reason: { type: String, trim: true, maxlength: 500, default: "" },
    },
    rescheduleHistory: {
      type: [{
        previousAvailabilityId: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderAvailability" },
        previousStartAt: Date,
        previousEndAt: Date,
        changedAt: { type: Date, default: Date.now },
        changedBy: { type: String, enum: ["customer", "provider", "admin"] },
      }],
      default: [],
    },
    execution: {
      startedAt: { type: Date, default: null },
      completedAt: { type: Date, default: null },
      providerNote: { type: String, trim: true, maxlength: 2000, default: "" },
      meetingLink: { type: String, trim: true, maxlength: 2048, default: "" },
      proofs: {
        type: [{
          url: { type: String, required: true, trim: true },
          publicId: { type: String, default: "", trim: true },
          resourceType: { type: String, default: "image", trim: true },
          originalName: { type: String, default: "", trim: true },
          caption: { type: String, default: "", trim: true, maxlength: 300 },
          uploadedAt: { type: Date, default: Date.now },
        }],
        default: [],
      },
    },
    payment: {
      status: {
        type: String,
        enum: ["PENDING", "PAID", "FAILED", "REVIEW", "REFUND_PENDING", "REFUNDED", "REFUND_FAILED"],
        default: "PENDING",
      },
      gateway: { type: String, default: "razorpay" },
      orderId: { type: String, required: true },
      paymentId: { type: String, default: null },
      amountMinor: { type: Number, required: true },
      currency: { type: String, required: true, default: "INR" },
      paidAt: { type: Date, default: null },
      refund: {
        refundId: { type: String, default: null },
        amountMinor: { type: Number, default: 0 },
        status: { type: String, enum: ["NOT_REQUIRED", "PENDING", "PROCESSED", "FAILED"], default: "NOT_REQUIRED" },
        requestedAt: { type: Date, default: null },
        processedAt: { type: Date, default: null },
        failureReason: { type: String, maxlength: 500, default: "" },
      },
    },
    settlement: {
      status: {
        type: String,
        enum: ["PENDING", "AVAILABLE", "PAYOUT_PENDING", "PAID", "FAILED", "REVERSED"],
        default: "PENDING",
        index: true,
      },
      grossMinor: { type: Number, min: 0, default: 0 },
      commissionBps: { type: Number, min: 0, max: 10000, default: 0 },
      commissionMinor: { type: Number, min: 0, default: 0 },
      providerNetMinor: { type: Number, min: 0, default: 0 },
      earningId: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderEarning", default: null },
      settledAt: { type: Date, default: null },
      failureReason: { type: String, maxlength: 500, default: "" },
    },
  },
  { timestamps: true, versionKey: false },
);

serviceBookingSchema.index({ providerId: 1, "slot.startAt": 1 });
serviceBookingSchema.index({ userId: 1, "slot.startAt": -1 });

module.exports = mongoose.model("ServiceBooking", serviceBookingSchema);
