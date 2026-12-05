const mongoose = require('mongoose');

// Departments are the routing targets for classified complaints.
// `categories` drives auto-routing: Complaint.category -> matching
// Department.categories -> assignedDepartment.
const departmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    categories: [
      {
        type: String,
        enum: ['pothole', 'garbage', 'water_leakage', 'streetlight', 'other'],
      },
    ],
    description: { type: String, trim: true },
    activeStaffCount: {
      // Used by the what-if simulation (Step 6) as the current "crew" baseline.
      type: Number,
      default: 3,
      min: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Department', departmentSchema);
