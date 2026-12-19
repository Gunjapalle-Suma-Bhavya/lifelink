const mongoose = require('mongoose');

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const geoPointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    // Stored as [longitude, latitude]
    coordinates: {
      type: [Number],
      default: [77.5946, 12.9716],
      validate: {
        validator(coords) {
          return (
            Array.isArray(coords) &&
            coords.length === 2 &&
            Number.isFinite(coords[0]) &&
            Number.isFinite(coords[1]) &&
            coords[0] >= -180 &&
            coords[0] <= 180 &&
            coords[1] >= -90 &&
            coords[1] <= 90
          );
        },
        message: 'Location coordinates must be valid [longitude, latitude] numbers.',
      },
    },
  },
  { _id: false }
);

const donorSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    dateOfBirth: {
      type: Date,
      default: null,
    },
    bloodGroup: {
      type: String,
      enum: [...BLOOD_GROUPS, ''],
      default: '',
    },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other', 'Prefer not to say', ''],
      default: '',
    },
    address: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
    city: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100,
    },
    district: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100,
    },
    state: {
      type: String,
      default: '',
      trim: true,
      maxlength: 100,
    },
    location: {
      type: geoPointSchema,
      default: () => ({ type: 'Point', coordinates: [77.5946, 12.9716] }),
    },
    verificationDocument: {
      fileName: { type: String, default: null },
      storedName: { type: String, default: null },
      fileType: { type: String, default: null },
      fileSize: { type: String, default: null },
      uploadedAt: { type: Date, default: null },
      labName: { type: String, default: null },
      reportId: { type: String, default: null },
    },
    verificationStatus: {
      type: String,
      enum: ['Pending', 'Verified', 'Rejected'],
      default: 'Pending',
    },
    verificationNotes: {
      type: String,
      default: '',
    },
    availability: {
      type: Boolean,
      default: true,
    },
    lastDonationDate: {
      type: Date,
      default: null,
    },
    campaignNotificationsEnabled: {
      type: Boolean,
      default: true,
    },
    emergencyNotificationsEnabled: {
      type: Boolean,
      default: true,
    },
  },
  {
    collection: 'donors',
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

donorSchema.index({ location: '2dsphere' });
donorSchema.index({ bloodGroup: 1, verificationStatus: 1, availability: 1, city: 1 });

module.exports = mongoose.model('Donor', donorSchema);
module.exports.BLOOD_GROUPS = BLOOD_GROUPS;
