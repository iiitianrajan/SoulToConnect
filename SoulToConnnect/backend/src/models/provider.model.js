
const mongoose = require("mongoose");

const providerProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    type: {
      type: String,
      enum: ["pandit"],
      default: "pandit",
      required: true,
    },

    fullName: {
      type: String,
      trim: true,
      maxlength: 120,
    },

    headline: {
      type: String,
      trim: true,
      maxlength: 160,
      default: "",
    },

    bio: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },

    profileImage: {
      type: String,
      trim: true,
      maxlength: 2048,
      default: "",
    },

    specialties: {
      type: [{
        type: String,
        enum: [
          "Vedic Astrology",
          "Tarot",
          "Numerology",
          "Palmistry",
          "Vastu",
          "Face Reading",
        ],
      }],
      default: [],
    },

    publicContact: {
      whatsappEnabled: {
        type: Boolean,
        default: false,
      },
      whatsappNumber: {
        type: String,
        trim: true,
        default: "",
        validate: {
          validator: (value) => !value || /^\+[1-9]\d{7,14}$/.test(value),
          message: "WhatsApp number must use international format",
        },
      },
    },

    ratingAverage: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
    },

    reviewCount: {
      type: Number,
      min: 0,
      default: 0,
    },

    experience: {
      type: Number,
      required: true,
      min: 0,
      max: 80,
    },

    languages: {
      type: [String],
      required: true,
      validate: {
        validator: (languages) => languages.length > 0,
        message: "At least one language is required",
      },
    },

    credentials: [
      {
        title: {
          type: String,
          required: true,
          trim: true,
        },
        issuedBy: {
          type: String,
          trim: true,
        },
        certificateUrl: {
          type: String,
          trim: true,
        },
        year: {
          type: Number,
          min: 1900,
          max: new Date().getFullYear(),
        },
      },
    ],

    verification: {
      status: {
        type: String,
        enum: ["pending", "verified", "rejected"],
        default: "pending",
      },
      verifiedAt: {
        type: Date,
        default: null,
      },
      rejectionReason: {
        type: String,
        default: null,
        trim: true,
      },
      reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
      reviewedAt: {
        type: Date,
        default: null,
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const providerModel= mongoose.model(
  "Provider",
  providerProfileSchema
);

module.exports = providerModel;
