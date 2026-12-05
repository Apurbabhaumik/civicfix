const mongoose = require('mongoose');

// A lightweight, append-only audit trail. This is what lets you answer
// "who changed what, and when" in a viva — e.g. show the evaluator a real
// login-failure or complaint-reassignment trail instead of just claiming
// the system logs things.
const auditLogSchema = new mongoose.Schema(
  {
    event: {
      type: String,
      required: true,
      enum: [
        'auth.register',
        'auth.otp_sent',
        'auth.otp_verified',
        'auth.login_success',
        'auth.login_failed',
        'auth.account_locked',
        'auth.logout',
        'auth.password_reset_requested',
        'auth.password_reset_success',
        'auth.token_refresh',
        'auth.token_reuse_detected',
        'complaint.status_changed',
        'complaint.reassigned',
      ],
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorEmail: String, // kept even if actor lookup fails (e.g. unknown login email)
    ip: String,
    userAgent: String,
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

auditLogSchema.index({ event: 1, createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
