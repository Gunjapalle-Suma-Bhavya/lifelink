const express = require('express');
const Donor = require('../models/Donor');
const Hospital = require('../models/Hospital');
const BloodRequest = require('../models/BloodRequest');
const RequestResponse = require('../models/RequestResponse');
const Campaign = require('../models/Campaign');
const CampaignParticipant = require('../models/CampaignParticipant');
const DonationHistory = require('../models/DonationHistory');
const { protect, authorize } = require('../middleware/auth');
const { uploadPrivateDoc, formatFileSize } = require('../middleware/upload');
const { calculateDistanceKm, toGeoPoint } = require('../utils/geo');
const { createAndEmitNotifications, notifyAdmins } = require('../services/notificationService');

const router = express.Router();

router.use(protect, authorize('donor'));

// GET /api/donor/profile
router.get('/profile', async (req, res) => {
  return res.json({ user: req.user, donor: req.donor });
});

// PUT /api/donor/profile
router.put(
  '/profile',
  uploadPrivateDoc.single('verificationDocument'),
  async (req, res, next) => {
    try {
      const {
        name,
        mobileNumber,
        dateOfBirth,
        gender,
        address,
        location,
        city,
        district,
        state,
        bloodGroup,
        lastDonationDate,
        labName,
        reportId,
        campaignNotificationsEnabled,
        emergencyNotificationsEnabled,
        notificationPreferences,
      } = req.body;

      let userDirty = false;
      if (name && name.trim()) {
        req.user.name = name.trim();
        userDirty = true;
      }
      if (mobileNumber !== undefined && mobileNumber.trim()) {
        req.user.mobileNumber = mobileNumber.trim();
        userDirty = true;
      }
      if (userDirty) await req.user.save();

      if (bloodGroup !== undefined && bloodGroup !== '') {
        if (!Donor.BLOOD_GROUPS.includes(bloodGroup)) {
          return res.status(400).json({ error: 'Unsupported blood group.' });
        }
        req.donor.bloodGroup = bloodGroup;
      }

      if (dateOfBirth !== undefined) {
        req.donor.dateOfBirth = dateOfBirth ? new Date(dateOfBirth) : null;
      }
      if (gender !== undefined) req.donor.gender = gender;
      if (address !== undefined) req.donor.address = address.trim();
      else if (typeof location === 'string' && !location.trim().startsWith('{')) {
        req.donor.address = location.trim();
      }
      if (location) {
        const parsedLoc =
          typeof location === 'string' && location.trim().startsWith('{')
            ? (() => {
                try {
                  return JSON.parse(location);
                } catch {
                  return null;
                }
              })()
            : typeof location === 'object'
            ? location
            : null;
        if (parsedLoc) {
          req.donor.location = toGeoPoint(parsedLoc, req.donor.location?.coordinates);
        }
      }
      if (city !== undefined) req.donor.city = city.trim();
      if (district !== undefined) req.donor.district = district.trim();
      if (state !== undefined) req.donor.state = state.trim();
      if (lastDonationDate !== undefined) {
        req.donor.lastDonationDate = lastDonationDate ? new Date(lastDonationDate) : null;
      }

      if (campaignNotificationsEnabled !== undefined) {
        req.donor.campaignNotificationsEnabled =
          campaignNotificationsEnabled === true || campaignNotificationsEnabled === 'true';
      }
      if (emergencyNotificationsEnabled !== undefined) {
        req.donor.emergencyNotificationsEnabled =
          emergencyNotificationsEnabled === true || emergencyNotificationsEnabled === 'true';
      }
      if (notificationPreferences) {
        const parsed =
          typeof notificationPreferences === 'string'
            ? JSON.parse(notificationPreferences)
            : notificationPreferences;
        if (parsed.campaignAnnouncements !== undefined) {
          req.donor.campaignNotificationsEnabled = Boolean(parsed.campaignAnnouncements);
        }
        if (parsed.emergencyRequests !== undefined) {
          req.donor.emergencyNotificationsEnabled = Boolean(parsed.emergencyRequests);
        }
      }

      let docUpdated = false;
      if (req.file) {
        req.donor.verificationDocument = {
          fileName: req.file.originalname,
          storedName: req.file.filename,
          fileType: req.file.mimetype,
          fileSize: formatFileSize(req.file.size),
          uploadedAt: new Date(),
          labName: labName || 'Certified Diagnostic Center',
          reportId: reportId || `LAB-${Math.floor(10000 + Math.random() * 90000)}`,
        };
        req.donor.verificationStatus = 'Pending';
        req.donor.verificationNotes = '';
        docUpdated = true;
      }

      await req.donor.save();

      if (docUpdated) {
        await notifyAdmins({
          title: 'Blood Group Proof Uploaded',
          message: `${req.user.name} uploaded a verification report (${req.donor.bloodGroup || 'Unset'}) for review.`,
          notificationType: 'Verification',
          relatedEntityId: req.donor._id,
        });
      }

      return res.json({ user: req.user, donor: req.donor });
    } catch (err) {
      return next(err);
    }
  }
);

// PATCH /api/donor/availability
router.patch('/availability', async (req, res, next) => {
  try {
    const { availability } = req.body;
    if (typeof availability === 'boolean') {
      req.donor.availability = availability;
    } else if (availability === 'Available' || availability === 'true') {
      req.donor.availability = true;
    } else if (availability === 'Temporarily Unavailable' || availability === 'false') {
      req.donor.availability = false;
    } else {
      return res.status(400).json({ error: 'Availability must be a boolean.' });
    }

    await req.donor.save();
    return res.json({ donor: req.donor });
  } catch (err) {
    return next(err);
  }
});

// GET /api/donor/requests
router.get('/requests', async (req, res, next) => {
  try {
    const responses = await RequestResponse.find({ donorId: req.donor._id })
      .sort({ createdAt: -1 })
      .populate({
        path: 'requestId',
        populate: { path: 'hospitalId' },
      });

    return res.json({ responses });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/donor/requests/:responseId/respond
router.patch('/requests/:responseId/respond', async (req, res, next) => {
  try {
    const { responseStatus, message = '' } = req.body;
    if (!['Accepted', 'Rejected', 'Withdrawn'].includes(responseStatus)) {
      return res.status(400).json({ error: 'Response must be Accepted, Rejected, or Withdrawn.' });
    }

    const resp = await RequestResponse.findOne({
      _id: req.params.responseId,
      donorId: req.donor._id,
    });
    if (!resp) {
      return res.status(404).json({ error: 'Emergency request response not found.' });
    }

    const bloodReq = await BloodRequest.findById(resp.requestId);
    if (!bloodReq || bloodReq.requestStatus === 'Cancelled') {
      return res.status(400).json({ error: 'This blood request has been cancelled.' });
    }

    resp.responseStatus = responseStatus;
    resp.respondedAt = new Date();
    if (message) resp.message = message.trim();
    await resp.save();

    const hosp = await Hospital.findById(bloodReq.hospitalId);
    if (hosp) {
      await createAndEmitNotifications([
        {
          recipientId: hosp.userId,
          title: `Donor ${responseStatus} Request`,
          message: `A donor (${req.user.name}, ${req.donor.bloodGroup}) ${responseStatus.toLowerCase()} your blood request for ${bloodReq.department}.`,
          notificationType: 'Emergency',
          relatedEntityId: bloodReq._id,
        },
      ]);
    }

    return res.json({ response: resp });
  } catch (err) {
    return next(err);
  }
});

// GET /api/donor/campaigns
router.get('/campaigns', async (req, res, next) => {
  try {
    const { search = '' } = req.query;
    const q = String(search).trim().toLowerCase();

    const campaigns = await Campaign.find({ campaignStatus: 'Published' })
      .sort({ campaignDate: 1 })
      .populate('hospitalId');

    const campIds = campaigns.map((c) => c._id);
    const allParticipants = await CampaignParticipant.find({ campaignId: { $in: campIds } });

    const enriched = campaigns
      .map((c) => {
        const campObj = c.toObject();
        const interestedCount = allParticipants.filter(
          (cp) => String(cp.campaignId) === String(c._id) && cp.participationStatus === 'Interested'
        ).length;
        const myParticipation = allParticipants.find(
          (cp) => String(cp.campaignId) === String(c._id) && String(cp.donorId) === String(req.donor._id)
        );
        return {
          ...campObj,
          distanceKm: calculateDistanceKm(req.donor.location, c.location),
          interestedCount,
          myParticipation: myParticipation || null,
        };
      })
      .filter(
        (c) =>
          !q ||
          c.campaignName.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q) ||
          c.district.toLowerCase().includes(q) ||
          c.venue.toLowerCase().includes(q)
      )
      .sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));

    return res.json({ campaigns: enriched });
  } catch (err) {
    return next(err);
  }
});

// POST /api/donor/campaigns/:campaignId/interest
router.post('/campaigns/:campaignId/interest', async (req, res, next) => {
  try {
    const camp = await Campaign.findById(req.params.campaignId);
    if (!camp || camp.campaignStatus !== 'Published') {
      return res.status(404).json({ error: 'Published campaign not found.' });
    }

    const interestedCount = await CampaignParticipant.countDocuments({
      campaignId: camp._id,
      participationStatus: 'Interested',
    });

    if (camp.registrationLimit && interestedCount >= camp.registrationLimit) {
      return res.status(400).json({ error: 'Campaign registration limit has been reached.' });
    }

    const participant = await CampaignParticipant.findOneAndUpdate(
      { campaignId: camp._id, donorId: req.donor._id },
      {
        participationStatus: 'Interested',
        attendanceStatus: 'Not Marked',
        registeredAt: new Date(),
      },
      { returnDocument: 'after', upsert: true }
    );

    const hosp = await Hospital.findById(camp.hospitalId);
    if (hosp) {
      await createAndEmitNotifications([
        {
          recipientId: hosp.userId,
          title: 'New Campaign Registration',
          message: `${req.user.name} registered interest for ${camp.campaignName}.`,
          notificationType: 'Campaign',
          relatedEntityId: camp._id,
        },
      ]);
    }

    return res.json({ participant });
  } catch (err) {
    return next(err);
  }
});

// POST /api/donor/campaigns/:campaignId/cancel
router.post('/campaigns/:campaignId/cancel', async (req, res, next) => {
  try {
    const camp = await Campaign.findById(req.params.campaignId);
    if (!camp) {
      return res.status(404).json({ error: 'Campaign not found.' });
    }

    const participant = await CampaignParticipant.findOneAndUpdate(
      { campaignId: camp._id, donorId: req.donor._id },
      { participationStatus: 'Cancelled' },
      { returnDocument: 'after' }
    );

    if (!participant) {
      return res.status(404).json({ error: 'Registration not found.' });
    }

    const hosp = await Hospital.findById(camp.hospitalId);
    if (hosp) {
      await createAndEmitNotifications([
        {
          recipientId: hosp.userId,
          title: 'Campaign Registration Cancelled',
          message: `${req.user.name} cancelled their registration for ${camp.campaignName}.`,
          notificationType: 'Campaign',
          relatedEntityId: camp._id,
        },
      ]);
    }

    return res.json({ participant });
  } catch (err) {
    return next(err);
  }
});

// GET /api/donor/history
router.get('/history', async (req, res, next) => {
  try {
    const [responses, donations, campaigns] = await Promise.all([
      RequestResponse.find({ donorId: req.donor._id })
        .sort({ createdAt: -1 })
        .populate({ path: 'requestId', populate: { path: 'hospitalId' } }),
      DonationHistory.find({ donorId: req.donor._id })
        .sort({ confirmedAt: -1 })
        .populate('hospitalId')
        .populate('requestId')
        .populate('confirmedBy', 'name'),
      CampaignParticipant.find({ donorId: req.donor._id })
        .sort({ registeredAt: -1 })
        .populate({ path: 'campaignId', populate: { path: 'hospitalId' } }),
    ]);

    return res.json({ responses, donations, campaigns });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
