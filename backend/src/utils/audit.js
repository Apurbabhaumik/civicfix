const AuditLog = require('../models/AuditLog');

// Fire-and-forget audit logging. Deliberately never throws into the
// request flow — a failed audit write should never break a login.
async function logEvent(event, req, { actor = null, actorEmail = null, metadata = {} } = {}) {
  try {
    await AuditLog.create({
      event,
      actor: actor ? actor._id || actor : null,
      actorEmail: actorEmail || (actor && actor.email) || null,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
      metadata,
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[audit] failed to log event', event, err.message);
  }
}

module.exports = { logEvent };
