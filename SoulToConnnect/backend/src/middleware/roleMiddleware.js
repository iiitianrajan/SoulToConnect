const authorizeRoles = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Authentication is required",
    });
  }

  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: "You do not have permission to perform this action",
    });
  }

  return next();
};

/** Restrict access to admin users only. */
const adminMiddleware = authorizeRoles("admin");

// Keep the default callable export used by existing routes.
adminMiddleware.authorizeRoles = authorizeRoles;

module.exports = adminMiddleware;
