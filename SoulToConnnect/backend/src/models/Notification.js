const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceBooking", default: null },
    contactId: { type: mongoose.Schema.Types.ObjectId, ref: "Contact", default: null },
    type: {
      type: String,
      enum: [
        "BOOKING_CONFIRMED",
        "BOOKING_CANCELLED",
        "BOOKING_RESCHEDULED",
        "SERVICE_STARTED",
        "PROOF_ADDED",
        "SERVICE_COMPLETED",
        "REVIEW_RECEIVED",
        "CONTACT_MESSAGE",
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    delivery: {
      email: { type: String, enum: ["not_requested", "queued", "sent", "simulated", "failed"], default: "not_requested" },
      sms: { type: String, enum: ["not_requested", "sent", "skipped", "failed"], default: "not_requested" },
    },
    readAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

notificationSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);
