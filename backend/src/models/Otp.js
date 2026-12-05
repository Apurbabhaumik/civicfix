const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// OTPs are stored hashed (never plaintext) and auto-expire via a TTL index.
// One purpose per document so a reset-password OTP can never be replayed
// to verify a signup, and vice versa.
const otpSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    codeHash: {
      type: String,
      required: true,
    },
    purpose: {
      type: String,
      enum: ['signup_verification', 'password_reset'],
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    consumedAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

// TTL index: MongoDB automatically deletes documents once expiresAt passes.
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpSchema.index({ email: 1, purpose: 1 });

otpSchema.statics.hashCode = function hashCode(code) {
  return bcrypt.hash(code, 10);
};

otpSchema.methods.compareCode = function compareCode(candidate) {
  return bcrypt.compare(candidate, this.codeHash);
};

module.exports = mongoose.model('Otp', otpSchema);
