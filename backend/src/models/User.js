const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// Three roles exist in CivicFix AI:
// - citizen: files and tracks complaints
// - department_staff: manages complaints assigned to their department
// - admin: full oversight, analytics, user/department management
const ROLES = ['citizen', 'department_staff', 'admin'];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address'],
    },
    phone: {
      type: String,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 8,
      select: false, // never returned by default queries
    },
    role: {
      type: String,
      enum: ROLES,
      default: 'citizen',
    },
    // Only relevant for department_staff — which department queue they see
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },

    // ----- Verification / activation -----
    isVerified: {
      type: Boolean,
      default: false,
    },

    // ----- Account lockout (brute-force protection) -----
    failedLoginAttempts: {
      type: Number,
      default: 0,
    },
    lockUntil: {
      type: Date,
      default: null,
    },

    // ----- Refresh token rotation -----
    // Storing a hash (not the raw token) of the currently-valid refresh
    // token lets us invalidate sessions server-side (logout / reuse-detection)
    // without keeping a separate sessions collection for this project's scope.
    refreshTokenHash: {
      type: String,
      default: null,
      select: false,
    },

    lastLoginAt: Date,
  },
  { timestamps: true }
);

userSchema.index({ role: 1 });

// Hash password before saving, only if it changed
userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.isLocked = function isLocked() {
  return Boolean(this.lockUntil && this.lockUntil > Date.now());
};

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    department: this.department,
    isVerified: this.isVerified,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('User', userSchema);
module.exports.ROLES = ROLES;
