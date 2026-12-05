const { body, validationResult } = require('express-validator');
const ApiError = require('../../utils/ApiError');

function validate(req, res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();
  next(new ApiError(400, 'Validation failed.', errors.array().map((e) => e.msg)));
}

const createComplaintValidator = [
  body('description').trim().isLength({ min: 10, max: 1000 }).withMessage('Description must be 10-1000 characters.'),
  body('latitude').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude.'),
  body('longitude').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude.'),
  validate,
];

const updateStatusValidator = [
  body('status').isIn(['assigned', 'in_progress', 'resolved']).withMessage('Invalid status.'),
  body('note').optional().trim().isLength({ max: 500 }),
  validate,
];

const reassignValidator = [
  body('departmentId').isMongoId().withMessage('A valid departmentId is required.'),
  validate,
];

module.exports = { createComplaintValidator, updateStatusValidator, reassignValidator };
