const mongoose = require('mongoose');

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

const campaignSchema = new mongoose.Schema(
  {
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hospital',
      required: true,
    },
    campaignName: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    district: {
      type: String,
      required: true,
      trim: true,
    },
    state: {
      type: String,
      required: true,
      trim: true,
    },
    location: {
      type: geoPointSchema,
      default: () => ({ type: 'Point', coordinates: [77.5946, 12.9716] }),
    },
    campaignDate: {
      type: Date,
      required: true,
    },
    startTime: {
      type: String,
      required: true,
    },
    endTime: {
      type: String,
      required: true,
    },
    registrationLimit: {
      type: Number,
      default: null,
    },
    radiusKm: {
      type: Number,
      default: 25,
    },
    campaignStatus: {
      type: String,
      enum: ['Draft', 'Published', 'Cancelled', 'Completed'],
      default: 'Draft',
    },
    contactPerson: {
      type: String,
      required: true,
      trim: true,
    },
    contactNumber: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    collection: 'campaigns',
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

campaignSchema.index({ location: '2dsphere' });
campaignSchema.index({ campaignDate: 1, campaignStatus: 1 });
campaignSchema.index({ campaignStatus: 1, city: 1, campaignDate: 1 });

module.exports = mongoose.model('Campaign', campaignSchema);
