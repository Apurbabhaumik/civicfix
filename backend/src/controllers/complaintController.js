const Complaint = require('../models/Complaint');
const Department = require('../models/Department');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/ApiResponse');
const catchAsync = require('../utils/catchAsync');
const { classify, predictSeverity, checkDuplicates } = require('../utils/mlClient');
const { computePriorityScore, estimateResolutionDays } = require('../utils/priorityScore');
const { logEvent } = require('../utils/audit');

const DUPLICATE_RADIUS_METERS = 200; // "nearby" for duplicate detection
const DUPLICATE_WINDOW_DAYS = 14; // only compare against recent reports
const DUPLICATE_SIMILARITY_THRESHOLD = 0.6; // from the ML service's cosine similarity

/**
 * POST /api/v1/complaints
 * Citizen files a new complaint. Runs the full ML pipeline synchronously
 * (classify -> severity -> duplicate check -> priority score -> auto-route)
 * so the citizen immediately sees where their report landed.
 */
const createComplaint = catchAsync(async (req, res) => {
  const { description, longitude, latitude, address } = req.body;

  if (!description || longitude === undefined || latitude === undefined) {
    throw new ApiError(400, 'description, longitude, and latitude are required.');
  }

  const lng = Number(longitude);
  const lat = Number(latitude);
  if (Number.isNaN(lng) || Number.isNaN(lat)) {
    throw new ApiError(400, 'longitude and latitude must be numbers.');
  }

  // 1. Classification
  const classification = await classify(description);

  // 2. Severity
  const severityResult = await predictSeverity(description, classification.category);

  // 3. Duplicate detection — find nearby, recent, same-category complaints,
  //    then let the ML service compare text similarity against them.
  const since = new Date(Date.now() - DUPLICATE_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  const nearby = await Complaint.find({
    category: classification.category,
    createdAt: { $gte: since },
    location: {
      $near: {
        $geometry: { type: 'Point', coordinates: [lng, lat] },
        $maxDistance: DUPLICATE_RADIUS_METERS,
      },
    },
  })
    .select('description')
    .limit(20)
    .lean();

  const dupResult = await checkDuplicates(
    description,
    nearby.map((c) => ({ id: c._id.toString(), text: c.description }))
  );
  const matches = (dupResult.matches || []).filter((m) => m.similarity >= DUPLICATE_SIMILARITY_THRESHOLD);
  const isDuplicate = matches.length > 0;
  const duplicateOf = isDuplicate ? matches[0].id : null;
  const duplicateCount = matches.length;

  // 4. Priority score (transparent formula — see utils/priorityScore.js)
  const { score: priorityScore, breakdown } = computePriorityScore({
    severity: severityResult.severity,
    duplicateCount,
    category: classification.category,
    ageDays: 0,
  });

  // 5. Auto-routing: find a department that handles this category
  const department = await Department.findOne({ categories: classification.category });

  const complaint = new Complaint({
    citizen: req.user._id,
    description,
    photoUrl: req.file ? `/uploads/${req.file.filename}` : null,
    location: { type: 'Point', coordinates: [lng, lat], address },
    category: classification.category,
    categoryConfidence: classification.confidence,
    severity: severityResult.severity,
    severityScore: severityResult.severityScore,
    priorityScore,
    priorityBreakdown: breakdown,
    isDuplicate,
    duplicateOf,
    duplicateCount,
    assignedDepartment: department ? department._id : null,
    status: department ? 'assigned' : 'classified',
    estimatedResolutionDays: estimateResolutionDays(priorityScore),
  });

  complaint.timeline.push({ status: 'submitted', at: complaint.createdAt || new Date() });
  complaint.timeline.push({ status: 'classified', at: new Date() });
  if (department) complaint.timeline.push({ status: 'assigned', at: new Date() });

  await complaint.save();

  // If this is a duplicate, bump the original's duplicate count too, so its
  // priority score reflects the pressure (recomputed lazily on next view —
  // kept simple here rather than cascading recalculation).
  if (duplicateOf) {
    await Complaint.findByIdAndUpdate(duplicateOf, { $inc: { duplicateCount: 1 } });
  }

  await logEvent('complaint.status_changed', req, {
    actor: req.user,
    metadata: { complaintId: complaint._id, status: complaint.status, auto: true },
  });

  sendSuccess(res, 201, 'Complaint submitted and routed.', { complaint });
});

/**
 * GET /api/v1/complaints/mine
 * Citizen's own complaints — the "application tracker" view.
 */
const getMyComplaints = catchAsync(async (req, res) => {
  const complaints = await Complaint.find({ citizen: req.user._id })
    .populate('assignedDepartment', 'name')
    .sort({ createdAt: -1 });
  sendSuccess(res, 200, 'Your complaints.', { complaints });
});

/**
 * GET /api/v1/complaints/:id
 * Any authenticated user can view a single complaint's detail/timeline,
 * but citizens may only view their own (enforced below) while staff/admin
 * can view any.
 */
const getComplaintById = catchAsync(async (req, res) => {
  const complaint = await Complaint.findById(req.params.id)
    .populate('citizen', 'name email')
    .populate('assignedDepartment', 'name')
    .populate('assignedStaff', 'name email');

  if (!complaint) throw new ApiError(404, 'Complaint not found.');

  const isOwner = complaint.citizen._id.toString() === req.user._id.toString();
  const isStaffOrAdmin = ['department_staff', 'admin'].includes(req.user.role);
  if (!isOwner && !isStaffOrAdmin) {
    throw new ApiError(403, 'You do not have access to this complaint.');
  }

  sendSuccess(res, 200, 'Complaint detail.', { complaint });
});

/**
 * GET /api/v1/complaints/map
 * Public-ish (any authenticated user) lightweight feed for the map view —
 * citizens see nearby/transparency view, admins see the full hotspot feed.
 */
const getComplaintsForMap = catchAsync(async (req, res) => {
  const filter = {};
  if (req.query.category) filter.category = req.query.category;
  if (req.query.status) filter.status = req.query.status;

  const complaints = await Complaint.find(filter)
    .select('description category severity priorityScore status location createdAt')
    .limit(500)
    .lean();

  sendSuccess(res, 200, 'Map data.', { complaints });
});

/**
 * GET /api/v1/complaints/queue
 * Department staff's prioritized queue — only complaints assigned to their
 * own department, sorted by priority score (highest first).
 */
const getDepartmentQueue = catchAsync(async (req, res) => {
  if (!req.user.department) {
    throw new ApiError(400, 'Your account is not assigned to a department.');
  }

  const complaints = await Complaint.find({ assignedDepartment: req.user.department })
    .populate('citizen', 'name')
    .sort({ priorityScore: -1, createdAt: 1 });

  sendSuccess(res, 200, 'Department queue.', { complaints });
});

/**
 * PATCH /api/v1/complaints/:id/status
 * Department staff (their own department only) or admin updates status.
 */
const updateStatus = catchAsync(async (req, res) => {
  const { status, note } = req.body;
  if (!['in_progress', 'resolved', 'assigned'].includes(status)) {
    throw new ApiError(400, 'Invalid status value.');
  }

  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) throw new ApiError(404, 'Complaint not found.');

  if (
    req.user.role === 'department_staff' &&
    String(complaint.assignedDepartment) !== String(req.user.department)
  ) {
    throw new ApiError(403, 'This complaint is not assigned to your department.');
  }

  complaint.pushTimeline(status, note, req.user._id);
  if (status === 'in_progress' && !complaint.assignedStaff) {
    complaint.assignedStaff = req.user._id;
  }
  await complaint.save();

  await logEvent('complaint.status_changed', req, {
    actor: req.user,
    metadata: { complaintId: complaint._id, status, note },
  });

  sendSuccess(res, 200, 'Status updated.', { complaint });
});

/**
 * PATCH /api/v1/complaints/:id/reassign
 * Admin-only manual override of department routing.
 */
const reassignComplaint = catchAsync(async (req, res) => {
  const { departmentId } = req.body;
  const department = await Department.findById(departmentId);
  if (!department) throw new ApiError(404, 'Department not found.');

  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) throw new ApiError(404, 'Complaint not found.');

  const previousDept = complaint.assignedDepartment;
  complaint.assignedDepartment = department._id;
  complaint.assignedStaff = null;
  if (complaint.status === 'classified') complaint.pushTimeline('assigned', 'Manually reassigned', req.user._id);
  await complaint.save();

  await logEvent('complaint.reassigned', req, {
    actor: req.user,
    metadata: { complaintId: complaint._id, from: previousDept, to: department._id },
  });

  sendSuccess(res, 200, 'Complaint reassigned.', { complaint });
});

module.exports = {
  createComplaint,
  getMyComplaints,
  getComplaintById,
  getComplaintsForMap,
  getDepartmentQueue,
  updateStatus,
  reassignComplaint,
};
