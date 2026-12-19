const express = require('express');
const Donor = require('../models/Donor');
const BloodRequest = require('../models/BloodRequest');
const RequestResponse = require('../models/RequestResponse');
const Campaign = require('../models/Campaign');
const CampaignParticipant = require('../models/CampaignParticipant');
const DonationHistory = require('../models/DonationHistory');
const { protect, authorize, requireVerifiedHospital } = require('../middleware/auth');
const { calculateDistanceKm, toGeoPoint, maskContactNumber } = require('../utils/geo');
const { createAndEmitNotifications, notifyAdmins } = require('../services/notificationService');

const router = express.Router();

router.use(protect, authorize('hospital'));

async function notifyNearbyDonorsForCampaign(camp, hospital) {
  const donors = await Donor.find({
    campaignNotificationsEnabled: { $ne: false },
  }).populate('userId', 'accountStatus name');

  const eligibleDonors = donors.filter((d) => {
    if (d.userId?.accountStatus !== 'active') return false;
    const dist = calculateDistanceKm(d.location, camp.location);
    const sameCity = d.city && camp.city && d.city.toLowerCase() === camp.city.toLowerCase();
    return sameCity || (dist !== null && dist <= (camp.radiusKm || 25));
  });

  if (eligibleDonors.length > 0) {
    await createAndEmitNotifications(
      eligibleDonors.map((d) => ({
        recipientId: d.userId._id,
        title: `Nearby Camp: ${camp.campaignName}`,
        message: `A blood donation camp is happening near your location (${camp.venue}, ${camp.city}).`,
        notificationType: 'Campaign',
        relatedEntityId: camp._id,
      }))
    );
  }

  await notifyAdmins({
    title: 'New Campaign Published',
    message: `${hospital.hospitalName} published "${camp.campaignName}" in ${camp.city}.`,
    notificationType: 'Campaign',
    relatedEntityId: camp._id,
  });
}

// GET /api/hospital/overview
router.get('/overview', async (req, res, next) => {
  try {
    await req.hospital.populate('verifiedBy', 'name');
    const myRequests = await BloodRequest.find({ hospitalId: req.hospital._id });
    const reqIds = myRequests.map((r) => r._id);
    const [acceptedResponses, completedDonations, myCampaigns] = await Promise.all([
      RequestResponse.countDocuments({ requestId: { $in: reqIds }, responseStatus: 'Accepted' }),
      DonationHistory.countDocuments({ hospitalId: req.hospital._id, confirmationStatus: 'Confirmed' }),
      Campaign.find({ hospitalId: req.hospital._id }),
    ]);

    return res.json({
      user: req.user,
      hospital: req.hospital,
      stats: {
        totalRequests: myRequests.length,
        pendingRequests: myRequests.filter((r) =>
          ['Open', 'Partially Fulfilled'].includes(r.requestStatus)
        ).length,
        acceptedResponses,
        completedDonations,
        totalCampaigns: myCampaigns.length,
        upcomingCampaigns: myCampaigns.filter((c) => c.campaignStatus === 'Published').length,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/hospital/requests
router.get('/requests', async (req, res, next) => {
  try {
    const requests = await BloodRequest.find({ hospitalId: req.hospital._id }).sort({ createdAt: -1 });
    return res.json({ requests });
  } catch (err) {
    return next(err);
  }
});

// POST /api/hospital/requests (Requires verified hospital)
router.post('/requests', requireVerifiedHospital, async (req, res, next) => {
  try {
    const {
      bloodGroup,
      unitsRequired,
      urgency,
      requiredDate,
      department,
      notes,
      additionalNotes,
      patientReference,
    } = req.body;

    if (!bloodGroup || !unitsRequired || !requiredDate || !department) {
      return res.status(400).json({ error: 'Blood group, units, required date, and department are required.' });
    }

    if (!Donor.BLOOD_GROUPS.includes(bloodGroup)) {
      return res.status(400).json({ error: 'Please select a valid blood group.' });
    }
    const units = Number(unitsRequired);
    if (!Number.isInteger(units) || units < 1 || units > 100) {
      return res.status(400).json({ error: 'Units required must be a whole number between 1 and 100.' });
    }
    if (!['Critical', 'High', 'Normal', 'Standard'].includes(urgency || 'High')) {
      return res.status(400).json({ error: 'Urgency must be Critical, High, or Normal.' });
    }
    const parsedRequiredDate = new Date(requiredDate);
    const dateDeadline =
      typeof requiredDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(requiredDate.trim())
        ? new Date(`${requiredDate.trim()}T23:59:59.999Z`)
        : parsedRequiredDate;
    if (Number.isNaN(parsedRequiredDate.getTime()) || dateDeadline.getTime() < Date.now()) {
      return res.status(400).json({ error: 'Required date cannot be in the past.' });
    }
    if (department.trim().length > 100) {
      return res.status(400).json({ error: 'Department must be 100 characters or fewer.' });
    }

    const normalizedUrgency = urgency === 'Standard' ? 'Normal' : urgency || 'High';

    const created = await BloodRequest.create({
      hospitalId: req.hospital._id,
      patientReference: (patientReference || '').trim(),
      bloodGroup,
      unitsRequired: units,
      urgency: normalizedUrgency,
      requiredDate: new Date(requiredDate),
      hospitalLocation: req.hospital.location,
      department: department.trim(),
      notes: (notes ?? additionalNotes ?? '').trim(),
      requestStatus: 'Open',
    });

    return res.status(201).json({ request: created });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/hospital/requests/:requestId/cancel
router.patch('/requests/:requestId/cancel', requireVerifiedHospital, async (req, res, next) => {
  try {
    const bloodReq = await BloodRequest.findOne({
      _id: req.params.requestId,
      hospitalId: req.hospital._id,
    });
    if (!bloodReq) {
      return res.status(404).json({ error: 'Blood request not found.' });
    }

    bloodReq.requestStatus = 'Cancelled';
    await bloodReq.save();

    const affected = await RequestResponse.find({
      requestId: bloodReq._id,
      completionStatus: { $ne: 'Completed' },
    }).populate('donorId');

    const notifs = affected
      .filter((r) => r.donorId?.userId)
      .map((r) => ({
        recipientId: r.donorId.userId,
        title: 'Emergency Request Cancelled',
        message: `${req.hospital.hospitalName} cancelled the ${bloodReq.bloodGroup} blood request for ${bloodReq.department}.`,
        notificationType: 'Emergency',
        relatedEntityId: bloodReq._id,
      }));

    await createAndEmitNotifications(notifs);
    return res.json({ request: bloodReq });
  } catch (err) {
    return next(err);
  }
});

// GET /api/hospital/matching-donors?bloodGroup=O+&city=Bengaluru
// SRS Section 8: Only Verified, available=true, active donors; private contact info masked!
router.get('/matching-donors', requireVerifiedHospital, async (req, res, next) => {
  try {
    const { bloodGroup, city = '' } = req.query;
    const query = {
      verificationStatus: 'Verified',
      availability: true,
    };
    if (bloodGroup) {
      query.bloodGroup = bloodGroup;
    }

    const donors = await Donor.find(query).populate('userId', 'name mobileNumber accountStatus');
    const cityQ = String(city).trim().toLowerCase();

    const safeDonors = donors
      .filter((d) => {
        if (d.userId?.accountStatus !== 'active') return false;
        if (
          cityQ &&
          !d.city.toLowerCase().includes(cityQ) &&
          !d.district.toLowerCase().includes(cityQ)
        ) {
          return false;
        }
        return true;
      })
      .map((d) => ({
        _id: d._id,
        name: d.userId.name,
        bloodGroup: d.bloodGroup,
        address: d.address,
        city: d.city,
        district: d.district,
        state: d.state,
        verificationStatus: d.verificationStatus,
        availability: d.availability,
        maskedMobile: maskContactNumber(d.userId.mobileNumber),
        distanceKm: calculateDistanceKm(req.hospital.location, d.location),
      }))
      .sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));

    return res.json({ donors: safeDonors });
  } catch (err) {
    return next(err);
  }
});

// POST /api/hospital/requests/:requestId/dispatch
router.post('/requests/:requestId/dispatch', requireVerifiedHospital, async (req, res, next) => {
  try {
    const { donorIds } = req.body;
    if (!Array.isArray(donorIds) || donorIds.length === 0) {
      return res.status(400).json({ error: 'Select at least one verified donor.' });
    }

    const bloodReq = await BloodRequest.findOne({
      _id: req.params.requestId,
      hospitalId: req.hospital._id,
    });
    if (!bloodReq || !['Open', 'Partially Fulfilled'].includes(bloodReq.requestStatus)) {
      return res.status(404).json({ error: 'Open blood request not found.' });
    }

    const eligibleDonors = await Donor.find({
      _id: { $in: donorIds },
      bloodGroup: bloodReq.bloodGroup,
      verificationStatus: 'Verified',
      availability: true,
    }).populate('userId', 'accountStatus');

    const activeEligible = eligibleDonors.filter((d) => d.userId?.accountStatus === 'active');
    const existing = await RequestResponse.find({ requestId: bloodReq._id }).select('donorId');
    const existingSet = new Set(existing.map((e) => String(e.donorId)));

    const freshDonors = activeEligible.filter((d) => !existingSet.has(String(d._id)));
    if (freshDonors.length === 0) {
      return res.status(400).json({ error: 'No new eligible donors to notify.' });
    }

    const createdResponses = await RequestResponse.insertMany(
      freshDonors.map((d) => ({
        requestId: bloodReq._id,
        donorId: d._id,
        responseStatus: 'Pending',
        completionStatus: 'Pending',
      }))
    );

    const notifs = freshDonors
      .filter((d) => d.emergencyNotificationsEnabled !== false)
      .map((d) => ({
        recipientId: d.userId._id,
        title: `${bloodReq.urgency} ${bloodReq.bloodGroup} Blood Request`,
        message: `A hospital (${req.hospital.hospitalName}) has sent you an emergency blood request for ${bloodReq.department}.`,
        notificationType: 'Emergency',
        relatedEntityId: bloodReq._id,
      }));

    await createAndEmitNotifications(notifs);
    return res.status(201).json({ responses: createdResponses });
  } catch (err) {
    return next(err);
  }
});

// GET /api/hospital/responses
// SRS Section 8: Contact details revealed only once donor accepts!
router.get('/responses', async (req, res, next) => {
  try {
    const myRequests = await BloodRequest.find({ hospitalId: req.hospital._id }).select('_id');
    const reqIds = myRequests.map((r) => r._id);

    const responses = await RequestResponse.find({ requestId: { $in: reqIds } })
      .sort({ createdAt: -1 })
      .populate('requestId')
      .populate({
        path: 'donorId',
        populate: { path: 'userId', select: 'name email mobileNumber' },
      });

    const sanitized = responses.map((r) => {
      const obj = r.toObject();
      const accepted = obj.responseStatus === 'Accepted';
      const phone = obj.donorId?.userId?.mobileNumber;
      return {
        ...obj,
        donorContact: accepted
          ? {
              mobileNumber: phone,
              email: obj.donorId?.userId?.email,
              authorized: true,
            }
          : {
              mobileNumber: maskContactNumber(phone),
              email: null,
              authorized: false,
            },
      };
    });

    return res.json({ responses: sanitized });
  } catch (err) {
    return next(err);
  }
});

// POST /api/hospital/responses/:responseId/confirm-donation
router.post('/responses/:responseId/confirm-donation', requireVerifiedHospital, async (req, res, next) => {
  try {
    const resp = await RequestResponse.findById(req.params.responseId);
    if (!resp) {
      return res.status(404).json({ error: 'Donor response not found.' });
    }
    const bloodReq = await BloodRequest.findOne({
      _id: resp.requestId,
      hospitalId: req.hospital._id,
    });
    if (!bloodReq) {
      return res.status(403).json({ error: 'Unauthorized to confirm donation for this request.' });
    }
    if (resp.responseStatus !== 'Accepted') {
      return res.status(400).json({ error: 'Donor must have accepted the request before confirming donation.' });
    }
    if (resp.completionStatus === 'Completed') {
      return res.status(400).json({ error: 'Donation already confirmed.' });
    }

    const rawUnits = req.body.unitsDonated;
    const unitsDonated =
      rawUnits !== undefined && rawUnits !== null && rawUnits !== ''
        ? Number(rawUnits)
        : bloodReq.unitsRequired || 1;
    if (!Number.isInteger(unitsDonated) || unitsDonated < 1 || unitsDonated > 100) {
      return res.status(400).json({ error: 'Units donated must be a whole number between 1 and 100.' });
    }

    const totalConfirmedUnits = await DonationHistory.aggregate([
      { $match: { requestId: bloodReq._id, confirmationStatus: 'Confirmed' } },
      { $group: { _id: null, total: { $sum: '$unitsDonated' } } },
    ]);
    const confirmedBefore = totalConfirmedUnits[0]?.total || 0;
    if (confirmedBefore + unitsDonated > bloodReq.unitsRequired) {
      return res.status(400).json({
        error: `Units donated would exceed the remaining requirement of ${Math.max(
          bloodReq.unitsRequired - confirmedBefore,
          0
        )} unit(s).`,
      });
    }

    resp.completionStatus = 'Completed';
    await resp.save();

    const runningUnits = (totalConfirmedUnits[0]?.total || 0) + unitsDonated;
    bloodReq.requestStatus = runningUnits >= bloodReq.unitsRequired ? 'Fulfilled' : 'Partially Fulfilled';
    await bloodReq.save();

    const now = new Date();
    const historyEntry = await DonationHistory.create({
      requestId: bloodReq._id,
      donorId: resp.donorId,
      hospitalId: req.hospital._id,
      donationDate: now,
      unitsDonated,
      confirmationStatus: 'Confirmed',
      confirmedBy: req.user._id,
      confirmedAt: now,
    });

    const donor = await Donor.findById(resp.donorId);
    if (donor) {
      donor.lastDonationDate = now;
      await donor.save();
    }

    try {
      await createAndEmitNotifications(
        [
          donor && {
            recipientId: donor.userId,
            title: 'Official Donation Confirmed',
            message: `${req.hospital.hospitalName} confirmed your ${unitsDonated} unit(s) ${donor.bloodGroup} donation. Recorded in official history.`,
            notificationType: 'Donation',
            relatedEntityId: historyEntry._id,
          },
          {
            recipientId: req.user._id,
            title: 'Donation Record Logged',
            message: `Confirmed ${unitsDonated} unit(s) donation for request ${bloodReq.department}.`,
            notificationType: 'Donation',
            relatedEntityId: historyEntry._id,
          },
        ].filter(Boolean)
      );
    } catch (notificationError) {
      console.error('[Donation Confirmation Notification Error]', notificationError);
    }

    return res.status(201).json({ donation: historyEntry, response: resp });
  } catch (err) {
    return next(err);
  }
});

// GET /api/hospital/campaigns
router.get('/campaigns', async (req, res, next) => {
  try {
    const campaigns = await Campaign.find({ hospitalId: req.hospital._id }).sort({ createdAt: -1 });
    const campIds = campaigns.map((c) => c._id);
    const participants = await CampaignParticipant.find({
      campaignId: { $in: campIds },
      participationStatus: { $ne: 'Cancelled' },
    });

    const enriched = campaigns.map((c) => ({
      ...c.toObject(),
      participantsCount: participants.filter((p) => String(p.campaignId) === String(c._id)).length,
    }));
    return res.json({ campaigns: enriched });
  } catch (err) {
    return next(err);
  }
});

// POST /api/hospital/campaigns
router.post('/campaigns', requireVerifiedHospital, async (req, res, next) => {
  try {
    const {
      campaignName,
      description,
      venue,
      city,
      district,
      state,
      campaignDate,
      startTime,
      endTime,
      contactPerson,
      contactNumber,
      registrationLimit,
      radiusKm,
      publishNow,
      location,
    } = req.body;

    if (
      !campaignName ||
      !description ||
      !venue ||
      !city ||
      !district ||
      !state ||
      !campaignDate ||
      !startTime ||
      !endTime ||
      !contactPerson ||
      !contactNumber
    ) {
      return res.status(400).json({ error: 'All required campaign fields must be provided.' });
    }

    const parsedCampDate = new Date(campaignDate);
    if (Number.isNaN(parsedCampDate.getTime())) {
      return res.status(400).json({ error: 'Please provide a valid campaign date.' });
    }
    if (/^\d{2}:\d{2}$/.test(startTime) && /^\d{2}:\d{2}$/.test(endTime) && endTime <= startTime) {
      return res.status(400).json({ error: 'Campaign end time must be after start time.' });
    }
    const parsedLimit =
      registrationLimit !== undefined && registrationLimit !== null && registrationLimit !== ''
        ? Number(registrationLimit)
        : null;
    if (parsedLimit !== null && (!Number.isInteger(parsedLimit) || parsedLimit < 1)) {
      return res.status(400).json({ error: 'Registration limit must be a positive whole number.' });
    }
    const parsedRadius = radiusKm !== undefined && radiusKm !== '' ? Number(radiusKm) : 25;
    if (!Number.isFinite(parsedRadius) || parsedRadius < 1 || parsedRadius > 500) {
      return res.status(400).json({ error: 'Notification radius must be between 1 and 500 km.' });
    }

    const camp = await Campaign.create({
      hospitalId: req.hospital._id,
      campaignName: campaignName.trim(),
      description: description.trim(),
      venue: venue.trim(),
      city: city.trim(),
      district: district.trim(),
      state: state.trim(),
      location: toGeoPoint(location, req.hospital.location?.coordinates),
      campaignDate: parsedCampDate,
      startTime,
      endTime,
      contactPerson: contactPerson.trim(),
      contactNumber: contactNumber.trim(),
      registrationLimit: parsedLimit,
      radiusKm: parsedRadius,
      campaignStatus: publishNow ? 'Published' : 'Draft',
    });

    if (camp.campaignStatus === 'Published') {
      try {
        await notifyNearbyDonorsForCampaign(camp, req.hospital);
      } catch (notificationError) {
        console.error('[Campaign Notification Error]', notificationError);
      }
    }

    return res.status(201).json({ campaign: camp });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/hospital/campaigns/:campaignId
router.put('/campaigns/:campaignId', requireVerifiedHospital, async (req, res, next) => {
  try {
    const camp = await Campaign.findOne({
      _id: req.params.campaignId,
      hospitalId: req.hospital._id,
    });
    if (!camp) {
      return res.status(404).json({ error: 'Campaign not found.' });
    }

    const updatable = [
      'campaignName',
      'description',
      'venue',
      'city',
      'district',
      'state',
      'campaignDate',
      'startTime',
      'endTime',
      'contactPerson',
      'contactNumber',
      'registrationLimit',
      'radiusKm',
    ];
    updatable.forEach((field) => {
      if (req.body[field] !== undefined) {
        if (field === 'registrationLimit') {
          camp[field] = req.body[field] ? Number(req.body[field]) : null;
        } else if (field === 'campaignDate') {
          camp[field] = new Date(req.body[field]);
        } else {
          camp[field] = req.body[field];
        }
      }
    });

    await camp.save();

    const participants = await CampaignParticipant.find({
      campaignId: camp._id,
      participationStatus: 'Interested',
    }).populate('donorId');

    const notifs = participants
      .filter((p) => p.donorId?.campaignNotificationsEnabled !== false)
      .map((p) => ({
        recipientId: p.donorId.userId,
        title: 'Campaign Details Updated',
        message: `${camp.campaignName} has updated details (${camp.venue}).`,
        notificationType: 'Campaign',
        relatedEntityId: camp._id,
      }));

    await createAndEmitNotifications(notifs);
    return res.json({ campaign: camp });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/hospital/campaigns/:campaignId/status
router.patch('/campaigns/:campaignId/status', requireVerifiedHospital, async (req, res, next) => {
  try {
    const { campaignStatus } = req.body;
    if (!['Published', 'Completed', 'Cancelled'].includes(campaignStatus)) {
      return res.status(400).json({ error: 'Invalid campaign status.' });
    }

    const camp = await Campaign.findOne({
      _id: req.params.campaignId,
      hospitalId: req.hospital._id,
    });
    if (!camp) {
      return res.status(404).json({ error: 'Campaign not found.' });
    }

    const prevStatus = camp.campaignStatus;
    camp.campaignStatus = campaignStatus;
    await camp.save();

    if (campaignStatus === 'Published' && prevStatus !== 'Published') {
      await notifyNearbyDonorsForCampaign(camp, req.hospital);
    } else if (campaignStatus === 'Cancelled') {
      const participants = await CampaignParticipant.find({
        campaignId: camp._id,
        participationStatus: 'Interested',
      }).populate('donorId');
      await createAndEmitNotifications(
        participants.map((p) => ({
          recipientId: p.donorId.userId,
          title: 'Campaign Cancelled',
          message: `"${camp.campaignName}" has been cancelled by ${req.hospital.hospitalName}.`,
          notificationType: 'Campaign',
          relatedEntityId: camp._id,
        }))
      );
    }

    return res.json({ campaign: camp });
  } catch (err) {
    return next(err);
  }
});

// GET /api/hospital/campaigns/:campaignId/participants
router.get('/campaigns/:campaignId/participants', async (req, res, next) => {
  try {
    const camp = await Campaign.findOne({
      _id: req.params.campaignId,
      hospitalId: req.hospital._id,
    });
    if (!camp) {
      return res.status(404).json({ error: 'Campaign not found.' });
    }

    const participants = await CampaignParticipant.find({ campaignId: camp._id }).populate({
      path: 'donorId',
      populate: { path: 'userId', select: 'name' },
    });

    return res.json({ participants });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/hospital/campaigns/:campaignId/participants/:participantId
router.patch(
  '/campaigns/:campaignId/participants/:participantId',
  requireVerifiedHospital,
  async (req, res, next) => {
    try {
      const { attendanceStatus } = req.body;
      if (!['Not Marked', 'Attended', 'Did Not Attend'].includes(attendanceStatus)) {
        return res.status(400).json({ error: 'Invalid attendance status.' });
      }

      const camp = await Campaign.findOne({
        _id: req.params.campaignId,
        hospitalId: req.hospital._id,
      });
      if (!camp) {
        return res.status(404).json({ error: 'Campaign not found.' });
      }

      const participant = await CampaignParticipant.findOneAndUpdate(
        { _id: req.params.participantId, campaignId: camp._id },
        { attendanceStatus },
        { returnDocument: 'after' }
      );
      if (!participant) {
        return res.status(404).json({ error: 'Participant not found.' });
      }

      return res.json({ participant });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
