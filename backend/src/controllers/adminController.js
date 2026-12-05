const Complaint = require('../models/Complaint');
const Department = require('../models/Department');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/ApiResponse');
const catchAsync = require('../utils/catchAsync');

/**
 * GET /api/v1/admin/workload
 * Per-department open/in-progress/resolved/overdue counts.
 * "Overdue" = still open past its own estimatedResolutionDays.
 */
const getWorkload = catchAsync(async (req, res) => {
  const departments = await Department.find().lean();

  const results = await Promise.all(
    departments.map(async (dept) => {
      const base = { assignedDepartment: dept._id };
      const [open, inProgress, resolved, all] = await Promise.all([
        Complaint.countDocuments({ ...base, status: { $in: ['assigned', 'classified'] } }),
        Complaint.countDocuments({ ...base, status: 'in_progress' }),
        Complaint.countDocuments({ ...base, status: 'resolved' }),
        Complaint.find({ ...base, status: { $ne: 'resolved' } })
          .select('createdAt estimatedResolutionDays')
          .lean(),
      ]);

      const now = Date.now();
      const overdue = all.filter((c) => {
        const ageDays = (now - new Date(c.createdAt).getTime()) / 86400000;
        return c.estimatedResolutionDays && ageDays > c.estimatedResolutionDays;
      }).length;

      return {
        department: { id: dept._id, name: dept.name, activeStaffCount: dept.activeStaffCount },
        open,
        inProgress,
        resolved,
        overdue,
      };
    })
  );

  sendSuccess(res, 200, 'Department workload.', { workload: results });
});

/**
 * GET /api/v1/admin/resolution-stats
 * Average actual resolution time (days) per category, from resolved complaints.
 */
const getResolutionStats = catchAsync(async (req, res) => {
  const stats = await Complaint.aggregate([
    { $match: { status: 'resolved', resolvedAt: { $ne: null } } },
    {
      $project: {
        category: 1,
        days: { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 86400000] },
      },
    },
    {
      $group: {
        _id: '$category',
        avgDays: { $avg: '$days' },
        count: { $sum: 1 },
      },
    },
    { $sort: { avgDays: -1 } },
  ]);

  sendSuccess(res, 200, 'Resolution-time stats.', { stats });
});

/**
 * POST /api/v1/admin/simulate
 * A deliberately simple, explainable what-if model — NOT a full discrete-
 * event simulation. It scales a department's average resolution time
 * inversely with crew count: more crews working the same open-ticket
 * volume -> proportionally shorter average time. This is a standard
 * first-order approximation for a resource-constrained service queue
 * (similar in spirit to an M/M/c queue's intuition: average wait time
 * scales roughly with 1/servers, holding arrival rate constant), simplified
 * so it stays fully explainable in a viva rather than requiring a full
 * queueing-theory defense.
 *
 * Body: { departmentId, additionalStaff }
 */
const runWhatIfSimulation = catchAsync(async (req, res) => {
  const { departmentId, additionalStaff } = req.body;
  const extra = Number(additionalStaff);

  if (!departmentId || Number.isNaN(extra) || extra < 0) {
    throw new ApiError(400, 'departmentId and a non-negative additionalStaff number are required.');
  }

  const department = await Department.findById(departmentId);
  if (!department) throw new ApiError(404, 'Department not found.');

  const resolvedStats = await Complaint.aggregate([
    { $match: { assignedDepartment: department._id, status: 'resolved', resolvedAt: { $ne: null } } },
    {
      $project: {
        days: { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 86400000] },
      },
    },
    { $group: { _id: null, avgDays: { $avg: '$days' }, count: { $sum: 1 } } },
  ]);

  const currentAvgDays = resolvedStats[0]?.avgDays ?? 6; // fallback if no resolved history yet
  const currentStaff = Math.max(department.activeStaffCount, 1);
  const newStaff = currentStaff + extra;

  const projectedAvgDays = (currentAvgDays * currentStaff) / newStaff;

  const openCount = await Complaint.countDocuments({
    assignedDepartment: department._id,
    status: { $ne: 'resolved' },
  });

  sendSuccess(res, 200, 'Simulation complete.', {
    department: department.name,
    currentStaff,
    newStaff,
    openComplaints: openCount,
    currentAvgResolutionDays: Math.round(currentAvgDays * 10) / 10,
    projectedAvgResolutionDays: Math.round(projectedAvgDays * 10) / 10,
    improvementPercent: Math.round((1 - projectedAvgDays / currentAvgDays) * 1000) / 10,
    modelNote:
      'Simplified first-order model: resolution time scales inversely with staff count, holding incoming complaint volume constant. Not a full discrete-event simulation.',
  });
});

/**
 * GET /api/v1/admin/users
 */
const listUsers = catchAsync(async (req, res) => {
  const users = await User.find().select('-refreshTokenHash').populate('department', 'name').sort({ createdAt: -1 });
  sendSuccess(res, 200, 'Users.', { users });
});

/**
 * PATCH /api/v1/admin/users/:id
 * Admin can change a user's role and/or department assignment.
 */
const updateUser = catchAsync(async (req, res) => {
  const { role, department } = req.body;
  const update = {};
  if (role) update.role = role;
  if (department !== undefined) update.department = department || null;

  const user = await User.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
  if (!user) throw new ApiError(404, 'User not found.');
  sendSuccess(res, 200, 'User updated.', { user: user.toSafeJSON() });
});

module.exports = {
  getWorkload,
  getResolutionStats,
  runWhatIfSimulation,
  listUsers,
  updateUser,
};
