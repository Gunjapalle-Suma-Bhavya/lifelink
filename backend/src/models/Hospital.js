const mongoose = require('mongoose');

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
        message: 'Hospital location coordinates must be valid [longitude, latitude] numbers.',
      },
    },
  },
  { _id: false }
);

const hospitalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    hospitalName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    hospitalType: {
      type: String,
      enum: ['Government', 'Private'],
      required: true,
    },
    registrationNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    officialEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    mobileNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20,
    },
    address: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    district: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    state: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    location: {
      type: geoPointSchema,
      default: () => ({ type: 'Point', coordinates: [77.5946, 12.9716] }),
    },
    registrationDocument: {
      fileName: { type: String, default: null },
      storedName: { type: String, default: null },
      fileType: { type: String, default: null },
      fileSize: { type: String, default: null },
      uploadedAt: { type: Date, default: null },
      issuingAuthority: { type: String, default: null },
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
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'hospitals',
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

hospitalSchema.index({ location: '2dsphere' });
hospitalSchema.index({ verificationStatus: 1, hospitalType: 1, city: 1 });
hospitalSchema.index({ registrationNumber: 1 });

module.exports = mongoose.model('Hospital', hospitalSchema);
