const mongoose = require('mongoose');

const campaignParticipantSchema = new mongoose.Schema(
  {
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campaign',
      required: true,
    },
    donorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Donor',
      required: true,
    },
    participationStatus: {
      type: String,
      enum: ['Interested', 'Cancelled'],
      default: 'Interested',
    },
    attendanceStatus: {
      type: String,
      enum: ['Not Marked', 'Attended', 'Did Not Attend'],
      default: 'Not Marked',
    },
    registeredAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: 'campaignparticipants',
    timestamps: { createdAt: false, updatedAt: 'updatedAt' },
  }
);

campaignParticipantSchema.index({ campaignId: 1, donorId: 1 }, { unique: true });
campaignParticipantSchema.index({ donorId: 1 });

module.exports = mongoose.model('CampaignParticipant', campaignParticipantSchema);
