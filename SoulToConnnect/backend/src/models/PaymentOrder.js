const mongoose = require("mongoose");

const paymentOrderSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    gateway: { type: String, enum: ["razorpay"], default: "razorpay" },
    gatewayOrderId: { type: String, required: true, unique: true, index: true },
    // Leave unpaid documents without this field so the sparse unique index
    // permits more than one pending order.
    gatewayPaymentId: { type: String, default: undefined, sparse: true, unique: true, index: true },
    contextType: {
      type: String,
      enum: ["standalone", "catalog_hold", "puja_booking", "wallet_topup"],
      required: true,
    },
    holdId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    availabilityId: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderAvailability", default: null },
    offeringId: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderService", default: null },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", default: null, index: true },
    deliveryMode: {
      type: String,
      enum: ["online", "in_person"],
      default: undefined,
    },
    serviceAddress: {
      line1: { type: String, trim: true, maxlength: 250, default: "" },
      line2: { type: String, trim: true, maxlength: 250, default: "" },
      city: { type: String, trim: true, maxlength: 120, default: "" },
      region: { type: String, trim: true, maxlength: 120, default: "" },
      postalCode: { type: String, trim: true, maxlength: 30, default: "" },
      countryCode: { type: String, trim: true, uppercase: true, match: /^[A-Z]{2}$/, default: "IN" },
    },
    customerTimezone: { type: String, trim: true, maxlength: 100, default: "UTC" },
    customerLocale: { type: String, trim: true, maxlength: 50, default: "en-IN" },
    amountMinor: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: "Payment amount must be an integer in minor units",
      },
    },
    currency: { type: String, default: "INR", uppercase: true, match: /^[A-Z]{3}$/ },
    receipt: { type: String, required: true },
    status: {
      type: String,
      enum: ["created", "paid", "failed", "paid_needs_review"],
      default: "created",
      index: true,
    },
    signature: { type: String, default: null, select: false },
    paidAt: { type: Date, default: null },
    failureReason: { type: String, default: null, maxlength: 500 },
    refund: {
      refundId: { type: String, default: null },
      amountMinor: { type: Number, default: 0 },
      status: { type: String, enum: ["NOT_REQUIRED", "PENDING", "PROCESSED", "FAILED"], default: "NOT_REQUIRED" },
      requestedAt: { type: Date, default: null },
      processedAt: { type: Date, default: null },
      failureReason: { type: String, maxlength: 500, default: "" },
    },
    accounting: {
      status: {
        type: String,
        enum: ["PENDING", "POSTED", "FAILED", "REVIEW"],
        default: "PENDING",
        index: true,
      },
      ledgerTransactionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "LedgerTransaction",
        default: null,
      },
      postedAt: { type: Date, default: null },
      failureReason: { type: String, maxlength: 500, default: "" },
    },
  },
  { timestamps: true, versionKey: false },
);

paymentOrderSchema.index(
  { holdId: 1 },
  {
    unique: true,
    partialFilterExpression: { contextType: "catalog_hold" },
    name: "uniq_catalog_hold_payment",
  },
);

module.exports = mongoose.model("PaymentOrder", paymentOrderSchema);
