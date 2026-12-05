// A single error shape used everywhere in the app. Controllers throw this
// (or call next(new ApiError(...))) and the global error handler turns it
// into the consistent { success, message, errors } response shape.
class ApiError extends Error {
  constructor(statusCode, message, errors = []) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true; // distinguishes "expected" errors from bugs
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = ApiError;
