const mongoose = require("mongoose");
const bcrypt = require('bcryptjs')

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      lowercase: true,
      trim: true,
      maxlength: 254,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Please enter a valid email address",
      ],
    },

    phone: {
      type: String,
      required: [true, "Phone number is required"],
      trim: true,
      match: [
        /^\+[1-9]\d{1,14}$/,
        "Phone number must use international format",
      ],
    },

    password: {
      type: String,
      select: false,
    },

    role: {
      type: String,
      // Legacy provider role names remain valid while provider profiles are
      // gradually adopted throughout the application.
      enum: ["user", "pandit", "astrologer", "provider", "admin"],
      default: "user",
      required: true,
    },

    profilePicture: {
      type: String,
      default: '',
      trim: true,
      maxlength: 2048,
    },

    gender: {
      type: String,
      trim: true,
      maxlength: 50,
      default: null,
    },

    emailVerified: {
      type: Boolean,
      default: false,
    },

    phoneVerified: {
      type: Boolean,
      default: false,
    },

    // Separate professional verification from account verification.
    providerVerificationStatus: {
      type: String,
      enum: ["not_applicable", "pending", "approved", "rejected"],
      default: "not_applicable",
    },

    accountStatus: {
      type: String,
      enum: ["active", "suspended"],
      default: "active",
      required: true,
    },
  },
  {
    timestamps: true,
  },
);


// Database-level unique indexes.
userSchema.index({ email: 1 }, { unique: true, name: "uniq_user_email" });

userSchema.index({ phone: 1 }, { unique: true, name: "uniq_user_phone" });

// userSchema.pre("save",async function(next){
//     if(!this.isModified("password")){
//         return 
//     }

//     const hash = await bcrypt.hash(this.password,10);
//     this.password = hash;

//     return 
// })

userSchema.methods.comparePassword =  async function(password){
    return bcrypt.compare(password,this.password)
}



const userModel= mongoose.model("User", userSchema);

module.exports = userModel;
