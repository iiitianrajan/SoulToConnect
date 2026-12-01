const mongoose = require("mongoose");

const contactSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 120,
  },

  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
    match: [
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      "Please use a valid email address"
    ]
  },

  subject: {
    type: String,
    required: true,
    enum: [
      "Booking support",
      "Payment issue",
      "Provider verification",
      "Technical issue",
      "General inquiry",
    ],
  },

  message: {
    type: String,
    required: true,
    trim: true,
    minlength: 10,
    maxlength: 3000,
  },

  status: {
    type: String,
    enum: ["new", "in_progress", "resolved"],
    default: "new",
    index: true,
  },

  notification: {
    inApp: {
      type: String,
      enum: ["not_requested", "created", "no_admin", "failed"],
      default: "not_requested",
    },
    email: {
      type: String,
      enum: ["not_requested", "sent", "simulated", "failed"],
      default: "not_requested",
    },
    attemptedAt: { type: Date, default: null },
  },

}, { timestamps: true });

contactSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Contact", contactSchema);
