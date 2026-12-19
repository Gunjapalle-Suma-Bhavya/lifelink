const mongoose = require('mongoose');
const { BLOOD_GROUPS } = require('./Donor');

const geoPointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number],
      default: [77.5946, 12.9716],
    },
  },
  { _id: false }
);

const bloodRequestSchema = new mongoose.Schema(
  {
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hospital',
      required: true,
    },
    patientReference: {
      type: String,
      default: '',
      trim: true,
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: true,
    },
    unitsRequired: {
      type: Number,
      required: true,
      min: 1,
    },
    urgency: {
      type: String,
      enum: ['Critical', 'High', 'Normal'],
      default: 'High',
    },
    requiredDate: {
      type: Date,
      required: true,
    },
    hospitalLocation: {
      type: geoPointSchema,
      default: () => ({ type: 'Point', coordinates: [77.5946, 12.9716] }),
    },
    department: {
      type: String,
      required: true,
      trim: true,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
    requestStatus: {
      type: String,
      enum: ['Open', 'Partially Fulfilled', 'Fulfilled', 'Cancelled'],
      default: 'Open',
    },
  },
  {
    collection: 'bloodrequests',
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

bloodRequestSchema.index({ hospitalLocation: '2dsphere' });
bloodRequestSchema.index({ hospitalId: 1, requestStatus: 1, createdAt: -1 });

module.exports = mongoose.model('BloodRequest', bloodRequestSchema);
