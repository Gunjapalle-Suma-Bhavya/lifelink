const mongoose = require('mongoose');

const requestResponseSchema = new mongoose.Schema(
  {
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodRequest',
      required: true,
    },
    donorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Donor',
      required: true,
    },
    responseStatus: {
      type: String,
      enum: ['Pending', 'Accepted', 'Rejected', 'Withdrawn'],
      default: 'Pending',
    },
    respondedAt: {
      type: Date,
      default: null,
    },
    message: {
      type: String,
      default: '',
      trim: true,
    },
    completionStatus: {
      type: String,
      enum: ['Pending', 'Completed'],
      default: 'Pending',
    },
  },
  {
    collection: 'requestresponses',
    timestamps: true,
  }
);

requestResponseSchema.index({ requestId: 1, donorId: 1 }, { unique: true });
requestResponseSchema.index({ donorId: 1 });

module.exports = mongoose.model('RequestResponse', requestResponseSchema);
