const rateLimit  = require('express-rate-limit') 
const loginLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 5,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      message: "Too many login attempts. Try again after 10 minutes."
    });
  }
});

module.exports = loginLimiter