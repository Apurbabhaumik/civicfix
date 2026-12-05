const { body, validationResult } = require('express-validator');
const ApiError = require('../../utils/ApiError');

// Runs after a chain of express-validator checks; turns their errors into
// our standard ApiError/ApiResponse shape instead of express-validator's own.
function validate(req, res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();

  const messages = errors.array().map((e) => e.msg);
  next(new ApiError(400, 'Validation failed.', messages));
}

const registerValidator = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
  body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail(),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .matches(/\d/)
    .withMessage('Password must contain at least one number')
    .matches(/[A-Z]/)
    .withMessage('Password must contain at least one uppercase letter'),
  validate,
];

const loginValidator = [
  body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
  validate,
];

const otpVerifyValidator = [
  body('email').trim().isEmail().normalizeEmail(),
  body('code')
    .trim()
    .isLength({ min: 4, max: 8 })
    .withMessage('Invalid OTP code')
    .isNumeric()
    .withMessage('OTP must be numeric'),
  validate,
];

const emailOnlyValidator = [
  body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail(),
  validate,
];

const resetPasswordValidator = [
  body('email').trim().isEmail().normalizeEmail(),
  body('code').trim().isLength({ min: 4, max: 8 }).isNumeric(),
  body('newPassword')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters')
    .matches(/\d/)
    .withMessage('Password must contain at least one number')
    .matches(/[A-Z]/)
    .withMessage('Password must contain at least one uppercase letter'),
  validate,
];

module.exports = {
  registerValidator,
  loginValidator,
  otpVerifyValidator,
  emailOnlyValidator,
  resetPasswordValidator,
};
