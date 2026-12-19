const express = require('express');
const Donor = require('../models/Donor');
const Hospital = require('../models/Hospital');
const Campaign = require('../models/Campaign');

const router = express.Router();

// GET /api/public/overview
router.get('/overview', async (_req, res, next) => {
  try {
    const [verifiedDonorsCount, verifiedHospitalsCount, upcomingCampaigns] = await Promise.all([
      Donor.countDocuments({ verificationStatus: 'Verified' }),
      Hospital.countDocuments({ verificationStatus: 'Verified' }),
      Campaign.find({ campaignStatus: 'Published' })
        .sort({ campaignDate: 1 })
        .limit(4)
        .populate('hospitalId', 'hospitalName hospitalType city'),
    ]);

    return res.json({
      verifiedDonorsCount,
      verifiedHospitalsCount,
      upcomingCampaigns,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
