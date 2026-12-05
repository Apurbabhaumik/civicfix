const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/ApiResponse');
const catchAsync = require('../utils/catchAsync');
const { issueOtp, verifyOtp } = require('../utils/otp');
const { sendEmail, otpEmailTemplate } = require('../utils/sendEmail');
const { logEvent } = require('../utils/audit');
const env = require('../config/env');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
  REFRESH_COOKIE_NAME,
  refreshCookieOptions,
} = require('../utils/tokens');

// Helper: issues a fresh access+refresh pair, persists the refresh token's
// hash on the user (rotation/reuse-detection), and sets the httpOnly cookie.
async function issueSession(user, res) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  user.refreshTokenHash = hashToken(refreshToken);
  user.lastLoginAt = new Date();
  await user.save();

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, refreshCookieOptions());
  return accessToken;
}

/**
 * POST /api/v1/auth/register
 * Creates an unverified user and emails an OTP. Account cannot log in
 * until the OTP is verified via /verify-otp.
 */
const register = catchAsync(async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await User.findOne({ email });
  if (existing && existing.isVerified) {
    throw new ApiError(409, 'An account with this email already exists. Please log in.');
  }

  // If an unverified account already exists (abandoned signup), reuse it
  // rather than creating a duplicate and erroring on the unique index.
  let user = existing;
  if (user) {
    user.name = name;
    user.password = password; // pre-save hook re-hashes
    await user.save();
  } else {
    user = await User.create({ name, email, password, role: 'citizen' });
  }

  const code = await issueOtp(email, 'signup_verification');
  const { subject, html, text } = {
    subject: 'Verify your CivicFix AI account',
    ...otpEmailTemplate(code, 'signup_verification'),
  };
  await sendEmail({ to: email, subject, html, text });

  await logEvent('auth.register', req, { actor: user, metadata: { email } });
  await logEvent('auth.otp_sent', req, { actorEmail: email, metadata: { purpose: 'signup_verification' } });

  sendSuccess(res, 201, 'Registered. Check your email for a verification code.', {
    email,
  });
});

/**
 * POST /api/v1/auth/verify-otp
 * Verifies the signup OTP and activates the account.
 */
const verifySignupOtp = catchAsync(async (req, res) => {
  const { email, code } = req.body;

  const result = await verifyOtp(email, 'signup_verification', code);
  if (!result.ok) {
    throw new ApiError(400, otpFailureMessage(result.reason));
  }

  const user = await User.findOne({ email });
  if (!user) throw new ApiError(404, 'No account found for this email.');

  user.isVerified = true;
  await user.save();

  await logEvent('auth.otp_verified', req, { actor: user, metadata: { purpose: 'signup_verification' } });

  const accessToken = await issueSession(user, res);

  sendSuccess(res, 200, 'Account verified successfully.', {
    accessToken,
    user: user.toSafeJSON(),
  });
});

/**
 * POST /api/v1/auth/resend-otp
 * Body: { email, purpose: 'signup_verification' | 'password_reset' }
 */
const resendOtp = catchAsync(async (req, res) => {
  const { email } = req.body;
  const purpose = req.body.purpose === 'password_reset' ? 'password_reset' : 'signup_verification';

  const user = await User.findOne({ email });
  // Don't reveal whether the account exists — respond identically either way.
  if (user && !(purpose === 'signup_verification' && user.isVerified)) {
    const code = await issueOtp(email, purpose);
    const { html, text } = otpEmailTemplate(code, purpose);
    await sendEmail({
      to: email,
      subject: purpose === 'password_reset' ? 'Reset your CivicFix AI password' : 'Verify your CivicFix AI account',
      html,
      text,
    });
    await logEvent('auth.otp_sent', req, { actor: user, metadata: { purpose } });
  }

  sendSuccess(res, 200, 'If an account exists for this email, a code has been sent.');
});

/**
 * POST /api/v1/auth/login
 * Checks lockout state, verifies password, resets/increments failed-attempt
 * counters, and issues a session on success.
 */
const login = catchAsync(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password +refreshTokenHash');

  // Constant-shape failure: don't reveal whether the email exists.
  if (!user) {
    await logEvent('auth.login_failed', req, { actorEmail: email, metadata: { reason: 'no_such_user' } });
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (user.isLocked()) {
    await logEvent('auth.login_failed', req, { actor: user, metadata: { reason: 'locked' } });
    const minutesLeft = Math.ceil((user.lockUntil - Date.now()) / 60000);
    throw new ApiError(403, `Account locked due to repeated failed attempts. Try again in ${minutesLeft} minute(s).`);
  }

  if (!user.isVerified) {
    throw new ApiError(403, 'Please verify your email before logging in.');
  }

  const match = await user.comparePassword(password);

  if (!match) {
    user.failedLoginAttempts += 1;

    if (user.failedLoginAttempts >= env.lockout.maxLoginAttempts) {
      user.lockUntil = new Date(Date.now() + env.lockout.lockoutMinutes * 60 * 1000);
      user.failedLoginAttempts = 0;
      await user.save();
      await logEvent('auth.account_locked', req, { actor: user });
      throw new ApiError(
        403,
        `Too many failed attempts. Account locked for ${env.lockout.lockoutMinutes} minutes.`
      );
    }

    await user.save();
    await logEvent('auth.login_failed', req, { actor: user, metadata: { reason: 'bad_password' } });
    throw new ApiError(401, 'Invalid email or password.');
  }

  // Success — reset lockout counters
  user.failedLoginAttempts = 0;
  user.lockUntil = null;

  const accessToken = await issueSession(user, res);
  await logEvent('auth.login_success', req, { actor: user });

  sendSuccess(res, 200, 'Logged in successfully.', {
    accessToken,
    user: user.toSafeJSON(),
  });
});

/**
 * POST /api/v1/auth/refresh
 * Reads the httpOnly refresh cookie, verifies it, checks it matches the
 * hash on record (reuse/rotation detection), and issues a new access token
 * + rotated refresh token.
 */
const refresh = catchAsync(async (req, res) => {
  const token = req.cookies[REFRESH_COOKIE_NAME];
  if (!token) throw new ApiError(401, 'No refresh token provided.');

  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch (err) {
    throw new ApiError(401, 'Invalid or expired refresh token. Please log in again.');
  }

  const user = await User.findById(payload.sub).select('+refreshTokenHash');
  if (!user) throw new ApiError(401, 'User no longer exists.');

  if (user.refreshTokenHash !== hashToken(token)) {
    // The presented token doesn't match what we last issued — likely reuse
    // of a stale/stolen token. Revoke the session defensively.
    user.refreshTokenHash = null;
    await user.save();
    await logEvent('auth.token_reuse_detected', req, { actor: user });
    throw new ApiError(401, 'Session invalid. Please log in again.');
  }

  const accessToken = await issueSession(user, res); // rotates refresh token too
  await logEvent('auth.token_refresh', req, { actor: user });

  sendSuccess(res, 200, 'Token refreshed.', { accessToken, user: user.toSafeJSON() });
});

/**
 * POST /api/v1/auth/logout
 * Clears the refresh cookie and invalidates the stored hash server-side.
 */
const logout = catchAsync(async (req, res) => {
  const token = req.cookies[REFRESH_COOKIE_NAME];

  if (token) {
    try {
      const payload = verifyRefreshToken(token);
      await User.findByIdAndUpdate(payload.sub, { refreshTokenHash: null });
      await logEvent('auth.logout', req, { actor: { _id: payload.sub } });
    } catch (err) {
      // Token already invalid/expired — nothing to revoke, fall through to clearing cookie.
    }
  }

  res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
  sendSuccess(res, 200, 'Logged out successfully.');
});

/**
 * POST /api/v1/auth/forgot-password
 * Always responds the same way regardless of whether the email exists,
 * to avoid leaking account existence.
 */
const forgotPassword = catchAsync(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });

  if (user) {
    const code = await issueOtp(email, 'password_reset');
    const { html, text } = otpEmailTemplate(code, 'password_reset');
    await sendEmail({ to: email, subject: 'Reset your CivicFix AI password', html, text });
    await logEvent('auth.password_reset_requested', req, { actor: user });
  }

  sendSuccess(res, 200, 'If an account exists for this email, a reset code has been sent.');
});

/**
 * POST /api/v1/auth/reset-password
 * Body: { email, code, newPassword }
 */
const resetPassword = catchAsync(async (req, res) => {
  const { email, code, newPassword } = req.body;

  const result = await verifyOtp(email, 'password_reset', code);
  if (!result.ok) throw new ApiError(400, otpFailureMessage(result.reason));

  const user = await User.findOne({ email }).select('+password');
  if (!user) throw new ApiError(404, 'No account found for this email.');

  user.password = newPassword; // re-hashed by pre-save hook
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  user.refreshTokenHash = null; // force re-login on all devices
  await user.save();

  await logEvent('auth.password_reset_success', req, { actor: user });

  sendSuccess(res, 200, 'Password reset successfully. Please log in with your new password.');
});

/**
 * GET /api/v1/auth/me
 * Returns the currently authenticated user (requires `protect` middleware).
 */
const getMe = catchAsync(async (req, res) => {
  sendSuccess(res, 200, 'Current user fetched.', { user: req.user.toSafeJSON() });
});

function otpFailureMessage(reason) {
  switch (reason) {
    case 'expired':
      return 'This code has expired. Please request a new one.';
    case 'too_many_attempts':
      return 'Too many incorrect attempts. Please request a new code.';
    case 'not_found':
      return 'No pending verification found. Please request a new code.';
    default:
      return 'Incorrect code. Please try again.';
  }
}

module.exports = {
  register,
  verifySignupOtp,
  resendOtp,
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
  getMe,
};
