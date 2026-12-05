const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const { verifyAccessToken } = require('../utils/tokens');
const User = require('../models/User');

// Verifies the short-lived access token on the Authorization header and
// attaches the authenticated user (minus password) to req.user.
const protect = catchAsync(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new ApiError(401, 'Not authenticated. Please log in.');
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    const message =
      err.name === 'TokenExpiredError'
        ? 'Session expired. Please refresh or log in again.'
        : 'Invalid authentication token.';
    throw new ApiError(401, message);
  }

  const user = await User.findById(payload.sub);
  if (!user) throw new ApiError(401, 'User belonging to this token no longer exists.');
  if (user.isLocked()) throw new ApiError(403, 'Account is temporarily locked.');

  req.user = user;
  next();
});

// Role-based access control: usage -> authorize('admin', 'department_staff')
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Not authenticated.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(403, `Role '${req.user.role}' is not permitted to perform this action.`)
      );
    }
    next();
  };
}

module.exports = { protect, authorize };
