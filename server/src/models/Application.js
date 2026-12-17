const mongoose = require('mongoose');

// The allowed pipeline stages. The React app uses the same list.
const STATUSES = ['Wishlist', 'Applied', 'Interview', 'Offer', 'Rejected'];

const applicationSchema = new mongoose.Schema(
  {
    // Every application belongs to exactly one user.
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    company: {
      type: String,
      required: [true, 'Company is required'],
      trim: true,
      maxlength: [100, 'Company must be at most 100 characters'],
    },
    role: {
      type: String,
      required: [true, 'Role is required'],
      trim: true,
      maxlength: [100, 'Role must be at most 100 characters'],
    },
    status: {
      type: String,
      enum: { values: STATUSES, message: `Status must be one of: ${STATUSES.join(', ')}` },
      default: 'Applied',
    },
    location: { type: String, trim: true, maxlength: [100, 'Location must be at most 100 characters'], default: '' },
    appliedDate: { type: Date, default: Date.now },
    // Optional, but if present it must look like a web link.
    link: { type: String, trim: true, default: '', match: [/^(https?:\/\/\S+)?$/, 'Link must start with http:// or https://'] },
    notes: { type: String, trim: true, maxlength: [1000, 'Notes must be at most 1000 characters'], default: '' },
  },
  { timestamps: true }
);

const Application = mongoose.model('Application', applicationSchema);

module.exports = { Application, STATUSES };
