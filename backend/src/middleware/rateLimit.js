const rateLimit = require("express-rate-limit");
const env = require("../config/env");

// Protects login/registration from brute force. Disabled in automated tests.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 10_000 : env.authRateLimit,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Too many authentication attempts. Please try again in 15 minutes." },
});

module.exports = { authLimiter };
