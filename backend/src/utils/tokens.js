const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const env = require("../config/env");

// --- Access token: short-lived, sent in the Authorization header, carries
//     identity + role so middleware can authorize without a DB hit on every
//     request. ---
function signAccessToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    env.jwt.accessSecret,
    { expiresIn: env.jwt.accessExpiresIn },
  );
}

// --- Refresh token: long-lived, stored ONLY in an httpOnly secure cookie,
//     never accessible to JS. We also store a hash of it on the user
//     document so a leaked/stale token can be detected and the session
//     revoked (basic reuse detection). ---
function signRefreshToken(user) {
  return jwt.sign({ sub: user._id.toString() }, env.jwt.refreshSecret, {
    expiresIn: env.jwt.refreshExpiresIn,
  });
}

function verifyAccessToken(token) {
  return jwt.verify(token, env.jwt.accessSecret);
}

function verifyRefreshToken(token) {
  return jwt.verify(token, env.jwt.refreshSecret);
}

// We never store the raw refresh token anywhere persistent — only a SHA-256
// hash of it. Even a database leak can't be replayed into a valid session.
function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

const REFRESH_COOKIE_NAME = "cf_refresh_token";

function refreshCookieOptions() {
  return {
    httpOnly: true,
    secure: env.nodeEnv === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/v1/auth", // only sent to auth routes that need it
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days, mirrors JWT_REFRESH_EXPIRES_IN default
  };
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  hashToken,
  REFRESH_COOKIE_NAME,
  refreshCookieOptions,
};
