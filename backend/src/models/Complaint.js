const mongoose = require('mongoose');

const CATEGORIES = ['pothole', 'garbage', 'water_leakage', 'streetlight', 'other'];
const SEVERITIES = ['low', 'medium', 'high'];
const STATUSES = ['submitted', 'classified', 'assigned', 'in_progress', 'resolved'];

const timelineEntrySchema = new mongoose.Schema(
  {
    status: { type: String, enum: STATUSES, required: true },
    note: String,
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const complaintSchema = new mongoose.Schema(
  {
    citizen: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    // ----- What the citizen submitted -----
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    photoUrl: { type: String, default: null },
    location: {
      // GeoJSON Point — required for 2dsphere geospatial queries (nearby/duplicate search)
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        // [longitude, latitude] — GeoJSON order, NOT [lat, lng]
        type: [Number],
        required: true,
        validate: {
          validator: (arr) => arr.length === 2,
          message: 'Coordinates must be [longitude, latitude]',
        },
      },
      address: String, // human-readable, optional reverse-geocoded or user-entered
    },

    // ----- ML pipeline output (Step 3/4) -----
    category: { type: String, enum: CATEGORIES, default: 'other' },
    categoryConfidence: { type: Number, min: 0, max: 1, default: null },
    severity: { type: String, enum: SEVERITIES, default: 'medium' },
    severityScore: { type: Number, min: 0, max: 1, default: null },
    priorityScore: { type: Number, min: 0, max: 100, default: null },
    priorityBreakdown: {
      // Kept so the UI can show *why* a score was assigned (explainability
      // requirement from the project brief) instead of a black-box number.
      severityWeight: Number,
      duplicateWeight: Number,
      categoryWeight: Number,
      ageWeight: Number,
    },
    isDuplicate: { type: Boolean, default: false },
    duplicateOf: { type: mongoose.Schema.Types.ObjectId, ref: 'Complaint', default: null },
    duplicateCount: { type: Number, default: 0 }, // how many other reports were matched to this one

    // ----- Routing & lifecycle -----
    status: { type: String, enum: STATUSES, default: 'submitted' },
    assignedDepartment: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },
    assignedStaff: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    timeline: [timelineEntrySchema],
    resolvedAt: { type: Date, default: null },
    estimatedResolutionDays: { type: Number, default: null },
  },
  { timestamps: true }
);

complaintSchema.index({ location: '2dsphere' });
complaintSchema.index({ status: 1, priorityScore: -1 });
complaintSchema.index({ assignedDepartment: 1, status: 1 });
complaintSchema.index({ category: 1 });

complaintSchema.methods.pushTimeline = function pushTimeline(status, note, changedBy) {
  this.timeline.push({ status, note, changedBy, at: new Date() });
  this.status = status;
  if (status === 'resolved') this.resolvedAt = new Date();
};

module.exports = mongoose.model('Complaint', complaintSchema);
module.exports.CATEGORIES = CATEGORIES;
module.exports.SEVERITIES = SEVERITIES;
module.exports.STATUSES = STATUSES;
