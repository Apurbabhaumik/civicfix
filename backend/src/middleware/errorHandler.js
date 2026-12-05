const ApiError = require('../utils/ApiError');
const env = require('../config/env');

// Normalizes Mongoose/JWT/validation errors into ApiError so every error
// response — expected or not — has the same { success, message, errors } shape.
function normalizeError(err) {
  if (err instanceof ApiError) return err;

  // Mongoose duplicate key (e.g. email already registered)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    return new ApiError(409, `An account with this ${field} already exists.`);
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => e.message);
    return new ApiError(400, 'Validation failed.', errors);
  }

  // Mongoose bad ObjectId
  if (err.name === 'CastError') {
    return new ApiError(400, `Invalid value for ${err.path}.`);
  }

  return new ApiError(500, env.nodeEnv === 'production' ? 'Something went wrong.' : err.message);
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const normalized = normalizeError(err);

  if (!normalized.isOperational && env.nodeEnv !== 'test') {
    // eslint-disable-next-line no-console
    console.error('[unexpected error]', err);
  }

  res.status(normalized.statusCode).json({
    success: false,
    message: normalized.message,
    errors: normalized.errors || [],
    ...(env.nodeEnv === 'development' ? { stack: err.stack } : {}),
  });
}

function notFound(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

module.exports = { errorHandler, notFound };
