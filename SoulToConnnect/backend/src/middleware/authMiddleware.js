const jwt = require("jsonwebtoken");
const userModel = require("../models/user.model");
const { getJwtSecret } = require("../config/environment");

const getToken = (req) => {
  const authorization = req.headers.authorization;

  if (typeof authorization === "string") {
    const [scheme, token] = authorization.trim().split(/\s+/);
    if (/^Bearer$/i.test(scheme) && token) return token;
  }

  return req.cookies?.token || null;
};

const authMiddleware = async (req, res, next) => {
  const token = getToken(req);

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized access, token is missing",
    });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    const user = await userModel.findById(decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized access, user no longer exists",
      });
    }

    if (user.accountStatus !== "active") {
      return res.status(403).json({
        success: false,
        message: "Account is suspended",
      });
    }

    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Unauthorized access, token is invalid or expired",
    });
  }
};

module.exports = { authMiddleware };
