const Department = require('../models/Department');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/ApiResponse');
const catchAsync = require('../utils/catchAsync');

const listDepartments = catchAsync(async (req, res) => {
  const departments = await Department.find().sort({ name: 1 });
  sendSuccess(res, 200, 'Departments.', { departments });
});

const createDepartment = catchAsync(async (req, res) => {
  const { name, categories, description, activeStaffCount } = req.body;
  const department = await Department.create({ name, categories, description, activeStaffCount });
  sendSuccess(res, 201, 'Department created.', { department });
});

const updateDepartment = catchAsync(async (req, res) => {
  const department = await Department.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!department) throw new ApiError(404, 'Department not found.');
  sendSuccess(res, 200, 'Department updated.', { department });
});

module.exports = { listDepartments, createDepartment, updateDepartment };
