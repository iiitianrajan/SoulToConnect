const mongoose = require("mongoose");

const providerServiceSchema = new mongoose.Schema(
  {
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Provider",
      required: true,
    },

    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true,
    },

    // Store money in minor units, e.g. 10000 = ₹100.00 for INR.
    priceMinor: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: "Price must be an integer in minor units",
      },
    },

    currency: {
      type: String,
      required: true,
      default: "INR",
      uppercase: true,
      match: /^[A-Z]{3}$/,
    },

    durationMinutes: {
      type: Number,
      required: true,
      min: 5,
      max: 1440,
      validate: {
        validator: Number.isInteger,
        message: "Duration must be a whole number of minutes",
      },
    },

    deliveryModes: {
      type: [String],
      required: true,
      enum: ["online", "in_person"],
      validate: {
        validator: (modes) =>
          modes.length > 0 &&
          new Set(modes).size === modes.length,
        message: "Select at least one unique delivery mode",
      },
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// One offering per provider/service pair.
providerServiceSchema.index(
  { providerId: 1, serviceId: 1 },
  { unique: true }
);

// Useful for looking up active offers for a service.
providerServiceSchema.index(
  { serviceId: 1, isActive: 1 }
);

const providerServiceModel = mongoose.model(
  "ProviderService",
  providerServiceSchema
);

module.exports = providerServiceModel
