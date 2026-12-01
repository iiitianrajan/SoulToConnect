const mongoose = require("mongoose");

const holdSchema = new mongoose.Schema(
  {
    holdId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    offeringId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProviderService",
      required: true,
    },
    deliveryMode: {
      type: String,
      enum: ["online", "in_person"],
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { _id: false },
);

const providerAvailabilitySchema = new mongoose.Schema(
  {
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Provider",
      required: true,
      index: true,
    },
    startAt: {
      type: Date,
      required: true,
    },
    endAt: {
      type: Date,
      required: true,
    },
    timezone: {
      type: String,
      required: true,
      default: "UTC",
      trim: true,
      maxlength: 100,
    },
    deliveryModes: {
      type: [String],
      enum: ["online", "in_person"],
      required: true,
      validate: {
        validator: (modes) => modes.length > 0 && new Set(modes).size === modes.length,
        message: "Select at least one unique delivery mode",
      },
    },
    status: {
      type: String,
      enum: ["available", "held", "blocked", "booked"],
      default: "available",
      index: true,
    },
    hold: {
      type: holdSchema,
      default: null,
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceBooking",
      default: null,
    },
  },
  { timestamps: true, versionKey: false },
);

providerAvailabilitySchema.pre("validate", function () {
  if (this.startAt && this.endAt && this.endAt <= this.startAt) {
    this.invalidate("endAt", "Availability end time must be after start time");
  }
});

providerAvailabilitySchema.index(
  { providerId: 1, startAt: 1, endAt: 1 },
  { unique: true, name: "uniq_provider_availability" },
);
providerAvailabilitySchema.index({ providerId: 1, status: 1, startAt: 1 });
providerAvailabilitySchema.index({ status: 1, "hold.expiresAt": 1 });

module.exports = mongoose.model("ProviderAvailability", providerAvailabilitySchema);
