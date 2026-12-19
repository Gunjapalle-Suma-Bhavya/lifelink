const mongoose = require('mongoose');

const donationHistorySchema = new mongoose.Schema(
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
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hospital',
      required: true,
    },
    donationDate: {
      type: Date,
      required: true,
    },
    unitsDonated: {
      type: Number,
      required: true,
      min: 1,
    },
    confirmationStatus: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Rejected'],
      default: 'Confirmed',
    },
    confirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    confirmedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: 'donationhistory',
    timestamps: true,
  }
);

donationHistorySchema.index({ donorId: 1, hospitalId: 1, confirmedAt: -1 });
donationHistorySchema.index({ requestId: 1, confirmationStatus: 1 });

module.exports = mongoose.model('DonationHistory', donationHistorySchema);
