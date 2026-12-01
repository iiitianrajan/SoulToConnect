const userModel = require("../models/user.model");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { enqueueNotificationEmail } = require("../services/notificationQueue.service");
const { getJwtSecret } = require("../config/environment");

const TOKEN_TTL = "3d";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+[1-9]\d{7,14}$/;

const normalizeEmail = (email) =>
  typeof email === "string" ? email.trim().toLowerCase() : "";

const normalizePhone = (phone) =>
  typeof phone === "string" ? phone.trim().replace(/[\s()-]/g, "") : "";

const setAuthCookie = (res, token) => {
  const isProduction = process.env.NODE_ENV === "production";

  res.cookie("token", token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    maxAge: 3 * 24 * 60 * 60 * 1000,
  });
};

const createToken = (user) =>
  jwt.sign(
    { id: user._id, role: user.role },
    getJwtSecret(),
    { expiresIn: TOKEN_TTL },
  );

// Returns only safe user fields in API responses.
const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  profilePicture: user.profilePicture,
  gender: user.gender,
  emailVerified: user.emailVerified,
  phoneVerified: user.phoneVerified,
  providerVerificationStatus: user.providerVerificationStatus,
  accountStatus: user.accountStatus,
  createdAt: user.createdAt,
});

/**
 * @desc Register a new user and generate a JWT token.
 * @route POST /api/auth/signup
 * @access Public
 */
const userSignupController = async (req, res) => {
  try {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const password = req.body.password;
    const email = normalizeEmail(req.body.email);
    const phone = normalizePhone(req.body.phone);

    if (!name || !email || !phone || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email, phone and password are required",
      });
    }

    if (name.length < 2 || name.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Name must contain between 2 and 100 characters",
      });
    }

    if (!EMAIL_PATTERN.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address",
      });
    }

    if (!PHONE_PATTERN.test(phone)) {
      return res.status(400).json({
        success: false,
        message: "Phone number must use international format, for example +919876543210",
      });
    }

    if (typeof password !== "string" || password.length < 8 || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: "Password must contain between 8 and 128 characters",
      });
    }

    const existingUser = await userModel.findOne({
      $or: [{ email }, { phone }],
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email or phone already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await userModel.create({
      name,
      email,
      phone,
      password: hashedPassword,
      // Public registration must never be allowed to assign a privileged role.
      role: "user",
    });

    const token = createToken(user);
    setAuthCookie(res, token);

    try {
      await enqueueNotificationEmail(
        "USER_SIGNUP",
        { email: user.email, name: user.name },
        { jobId: `signup-${user._id}` },
      );
    } catch (notificationError) {
      // Account creation must not fail because an optional notification
      // provider or queue is temporarily unavailable.
      console.warn(`[Signup] Welcome notification skipped: ${notificationError.message}`);
    }

    return res.status(201).json({
      success: true,
      message: "Signup successful",
      token,
      user: publicUser(user),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email or phone already exists",
      });
    }

    if (error?.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error("SIGNUP ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

/**
 * @desc Login using email or phone and password
 * @route POST /api/auth/login
 * @access Public
 */
const userLoginController = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const phone = normalizePhone(req.body.phone);
    const password = req.body.password;

    if ((!email && !phone) || typeof password !== "string" || !password || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: "Email or phone and password are required",
      });
    }

    const loginIdentifiers = [];
    if (email) loginIdentifiers.push({ email });
    if (phone) loginIdentifiers.push({ phone });

    const user = await userModel
      .findOne({ $or: loginIdentifiers })
      .select("+password");

    if (!user || !user.password) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    if (user.accountStatus !== "active") {
      return res.status(403).json({
        success: false,
        message: "Account is suspended",
      });
    }

    const token = createToken(user);
    setAuthCookie(res, token);

    res.json({
      success: true,
      message: "User logged in successfully",
      token,
      user: publicUser(user),
    });
  } catch (error) {
    console.error("LOGIN ERROR:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

/**
 * @desc Get profile
 * @route POST /api/auth/me
 * @access Private
 */
const userProfileGetController = async (req, res) => {
  try {
    const user = await userModel.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.json({
      success: true,
      user: publicUser(user),
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

/**
 * @desc Get all users
 * @route POST /api/auth/me
 * @access Private
 */

const allUserController = async (req, res) => {
  try {
    const users = await userModel.find();
    const result = users.map((user) => publicUser(user));
    res.json(result);
  } catch (error) {
    console.error("FETCH ERROR:", error);
    res.status(500).json({ error: "Server error" });
  }
};

module.exports = {
  userSignupController,
  userLoginController,
  userProfileGetController,
  allUserController,
};
