const rateLimit = require('express-rate-limit');

// Tight limiter for login/OTP endpoints — these are the classic
// brute-force / OTP-guessing / email-bombing targets.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many attempts from this IP. Please try again in a few minutes.',
  },
});

// Looser limiter for general OTP resend to stop mailbox-bombing abuse
// while still allowing legitimate "didn't get the code" retries.
const otpRequestLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many OTP requests. Please wait before requesting another code.',
  },
});

// Used later for complaint submission to prevent spam filing.
const complaintSubmitLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many complaints submitted recently. Please try again later.',
  },
});

module.exports = { authLimiter, otpRequestLimiter, complaintSubmitLimiter };
