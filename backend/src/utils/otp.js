const crypto = require('crypto');
const Otp = require('../models/Otp');
const env = require('../config/env');

function generateNumericCode(length) {
  // crypto.randomInt is cryptographically strong — don't use Math.random()
  // for anything security-adjacent, even "just" an OTP.
  const min = 10 ** (length - 1);
  const max = 10 ** length - 1;
  return String(crypto.randomInt(min, max + 1));
}

// Invalidate any previous un-consumed OTPs of the same purpose for this
// email, then issue a fresh one. Returns the PLAINTEXT code (to email) —
// only the hash is ever persisted.
async function issueOtp(email, purpose) {
  await Otp.deleteMany({ email: email.toLowerCase(), purpose, consumedAt: null });

  const code = generateNumericCode(env.otp.length);
  const codeHash = await Otp.hashCode(code);
  const expiresAt = new Date(Date.now() + env.otp.expiresMin * 60 * 1000);

  await Otp.create({ email: email.toLowerCase(), codeHash, purpose, expiresAt });

  return code;
}

// Verifies a code. Returns { ok: true } or { ok: false, reason }.
// Tracks attempts per-document to rate-limit brute-forcing a 6-digit code.
async function verifyOtp(email, purpose, candidateCode) {
  const otpDoc = await Otp.findOne({
    email: email.toLowerCase(),
    purpose,
    consumedAt: null,
  }).sort({ createdAt: -1 });

  if (!otpDoc) return { ok: false, reason: 'not_found' };
  if (otpDoc.expiresAt < new Date()) return { ok: false, reason: 'expired' };
  if (otpDoc.attempts >= env.otp.maxAttempts) {
    return { ok: false, reason: 'too_many_attempts' };
  }

  const matches = await otpDoc.compareCode(candidateCode);

  if (!matches) {
    otpDoc.attempts += 1;
    await otpDoc.save();
    return { ok: false, reason: 'invalid' };
  }

  otpDoc.consumedAt = new Date();
  await otpDoc.save();
  return { ok: true };
}

module.exports = { issueOtp, verifyOtp };
