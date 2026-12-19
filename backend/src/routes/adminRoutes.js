const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Donor = require('../models/Donor');
const Hospital = require('../models/Hospital');
const BloodRequest = require('../models/BloodRequest');
const RequestResponse = require('../models/RequestResponse');
const Campaign = require('../models/Campaign');
const CampaignParticipant = require('../models/CampaignParticipant');
const DonationHistory = require('../models/DonationHistory');
const AuditLog = require('../models/AuditLog');
const { protect, authorize } = require('../middleware/auth');
const { createAndEmitNotifications } = require('../services/notificationService');

const router = express.Router();

router.use(protect, authorize('admin'));

async function logAdminAction(adminUser, action, targetUserId, description) {
  return AuditLog.create({
    adminId: adminUser._id,
    action,
    targetUserId: targetUserId || null,
    description,
  });
}

// GET /api/admin/overview (All 12 SRS Section 7.1 KPIs)
router.get('/overview', async (_req, res, next) => {
  try {
    const [
      totalDonors,
      totalHospitals,
      verifiedDonors,
      pendingDonorVerifications,
      verifiedHospitals,
      pendingHospitalVerifications,
      totalEmergencyRequests,
      acceptedRequests,
      completedDonations,
      totalCampaigns,
      upcomingCampaigns,
      totalCampaignRegistrations,
    ] = await Promise.all([
      Donor.countDocuments(),
      Hospital.countDocuments(),
      Donor.countDocuments({ verificationStatus: 'Verified' }),
      Donor.countDocuments({ verificationStatus: 'Pending' }),
      Hospital.countDocuments({ verificationStatus: 'Verified' }),
      Hospital.countDocuments({ verificationStatus: 'Pending' }),
      BloodRequest.countDocuments(),
      RequestResponse.countDocuments({ responseStatus: 'Accepted' }),
      DonationHistory.countDocuments({ confirmationStatus: 'Confirmed' }),
      Campaign.countDocuments(),
      Campaign.countDocuments({ campaignStatus: 'Published' }),
      CampaignParticipant.countDocuments({ participationStatus: { $ne: 'Cancelled' } }),
    ]);

    return res.json({
      stats: {
        totalDonors,
        totalHospitals,
        verifiedDonors,
        pendingDonorVerifications,
        verifiedHospitals,
        pendingHospitalVerifications,
        totalEmergencyRequests,
        acceptedRequests,
        completedDonations,
        totalCampaigns,
        upcomingCampaigns,
        totalCampaignRegistrations,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/admin/donors
router.get('/donors', async (_req, res, next) => {
  try {
    const donors = await Donor.find().sort({ createdAt: -1 }).populate('userId', '-passwordHash');
    return res.json({ donors });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/admin/donors/:donorId/verify
router.patch('/donors/:donorId/verify', async (req, res, next) => {
  try {
    const { verificationStatus, notes = '' } = req.body;
    if (!['Verified', 'Rejected'].includes(verificationStatus)) {
      return res.status(400).json({ error: 'Verification status must be Verified or Rejected.' });
    }

    const donor = await Donor.findById(req.params.donorId).populate('userId', 'name email');
    if (!donor) {
      return res.status(404).json({ error: 'Donor not found.' });
    }

    donor.verificationStatus = verificationStatus;
    donor.verificationNotes = notes;
    await donor.save();

    await createAndEmitNotifications([
      {
        recipientId: donor.userId._id,
        title: `Blood Group Verification ${verificationStatus}`,
        message:
          verificationStatus === 'Verified'
            ? 'Your donor profile has been verified. You are now eligible for emergency hospital requests!'
            : `Your blood group verification was rejected.${notes ? ` Reason: ${notes}` : ' Please upload a clear lab report.'}`,
        notificationType: 'Verification',
        relatedEntityId: donor._id,
      },
    ]);

    await logAdminAction(
      req.user,
      verificationStatus === 'Verified' ? 'Verification' : 'Rejection',
      donor.userId._id,
      `${verificationStatus === 'Verified' ? 'Approved' : 'Rejected'} donor ${donor.userId.name} (${donor.bloodGroup || 'Unset'}). ${notes}`
    );

    return res.json({ donor });
  } catch (err) {
    return next(err);
  }
});

// GET /api/admin/hospitals
router.get('/hospitals', async (_req, res, next) => {
  try {
    const hospitals = await Hospital.find()
      .sort({ createdAt: -1 })
      .populate('userId', '-passwordHash')
      .populate('verifiedBy', 'name');
    return res.json({ hospitals });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/admin/hospitals/:hospitalId/verify
router.patch('/hospitals/:hospitalId/verify', async (req, res, next) => {
  try {
    const { verificationStatus, notes = '' } = req.body;
    if (!['Verified', 'Rejected'].includes(verificationStatus)) {
      return res.status(400).json({ error: 'Verification status must be Verified or Rejected.' });
    }

    const hospital = await Hospital.findById(req.params.hospitalId);
    if (!hospital) {
      return res.status(404).json({ error: 'Hospital not found.' });
    }

    hospital.verificationStatus = verificationStatus;
    hospital.verificationNotes = notes;
    hospital.verifiedBy = req.user._id;
    hospital.verifiedAt = new Date();
    await hospital.save();

    await createAndEmitNotifications([
      {
        recipientId: hospital.userId,
        title: `Hospital Verification ${verificationStatus}`,
        message:
          verificationStatus === 'Verified'
            ? `${hospital.hospitalName} is now verified! You can publish emergency blood requests and donation campaigns.`
            : `Hospital verification was rejected.${notes ? ` Note: ${notes}` : ''}`,
        notificationType: 'Verification',
        relatedEntityId: hospital._id,
      },
    ]);

    await logAdminAction(
      req.user,
      verificationStatus === 'Verified' ? 'Verification' : 'Rejection',
      hospital.userId,
      `${verificationStatus === 'Verified' ? 'Approved' : 'Rejected'} hospital ${hospital.hospitalName} (Reg #${hospital.registrationNumber}). ${notes}`
    );

    return res.json({ hospital });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/admin/users/:userId/status
router.patch('/users/:userId/status', async (req, res, next) => {
  try {
    const target = await User.findById(req.params.userId).select('-passwordHash');
    if (!target) {
      return res.status(404).json({ error: 'User not found.' });
    }
    if (target.role === 'admin') {
      return res.status(403).json({ error: 'Cannot modify administrator account status via this endpoint.' });
    }

    const prevStatus = target.accountStatus;
    const nextStatus =
      req.body.accountStatus && ['active', 'suspended', 'inactive'].includes(req.body.accountStatus)
        ? req.body.accountStatus
        : prevStatus === 'active'
        ? 'suspended'
        : 'active';

    target.accountStatus = nextStatus;
    await target.save();

    await logAdminAction(
      req.user,
      nextStatus === 'suspended' || nextStatus === 'inactive' ? 'Suspension' : 'Reactivation',
      target._id,
      `Account for ${target.name} (${target.role}) changed from ${prevStatus} to ${nextStatus}.`
    );

    return res.json({ user: target });
  } catch (err) {
    return next(err);
  }
});

// GET /api/admin/requests
router.get('/requests', async (_req, res, next) => {
  try {
    const requests = await BloodRequest.find().sort({ createdAt: -1 }).populate('hospitalId');
    const responses = await RequestResponse.find();
    const enriched = requests.map((r) => {
      const resps = responses.filter((resp) => String(resp.requestId) === String(r._id));
      return {
        ...r.toObject(),
        totalDispatched: resps.length,
        acceptedCount: resps.filter((resp) => resp.responseStatus === 'Accepted').length,
      };
    });
    return res.json({ requests: enriched });
  } catch (err) {
    return next(err);
  }
});

// GET /api/admin/campaigns
router.get('/campaigns', async (_req, res, next) => {
  try {
    const campaigns = await Campaign.find().sort({ createdAt: -1 }).populate('hospitalId');
    const participants = await CampaignParticipant.find({ participationStatus: { $ne: 'Cancelled' } });
    const enriched = campaigns.map((c) => ({
      ...c.toObject(),
      participantsCount: participants.filter((p) => String(p.campaignId) === String(c._id)).length,
    }));
    return res.json({ campaigns: enriched });
  } catch (err) {
    return next(err);
  }
});

// GET /api/admin/campaigns/:campaignId/participants
router.get('/campaigns/:campaignId/participants', async (req, res, next) => {
  try {
    const participants = await CampaignParticipant.find({
      campaignId: req.params.campaignId,
    }).populate({
      path: 'donorId',
      populate: { path: 'userId', select: 'name email mobileNumber' },
    });
    return res.json({ participants });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/admin/campaigns/:campaignId/cancel
router.patch('/campaigns/:campaignId/cancel', async (req, res, next) => {
  try {
    const { reason = 'Cancelled by administrator during monitoring.' } = req.body;
    const camp = await Campaign.findById(req.params.campaignId).populate('hospitalId', 'userId');
    if (!camp) {
      return res.status(404).json({ error: 'Campaign not found.' });
    }

    camp.campaignStatus = 'Cancelled';
    await camp.save();

    const participants = await CampaignParticipant.find({
      campaignId: camp._id,
      participationStatus: 'Interested',
    }).populate('donorId');

    await createAndEmitNotifications(
      participants.map((p) => ({
        recipientId: p.donorId.userId,
        title: 'Campaign Cancelled',
        message: `"${camp.campaignName}" has been cancelled. Reason: ${reason}`,
        notificationType: 'Campaign',
        relatedEntityId: camp._id,
      }))
    );

    await logAdminAction(
      req.user,
      'CampaignCancellation',
      camp.hospitalId?.userId || null,
      `Cancelled campaign "${camp.campaignName}". Reason: ${reason}`
    );

    return res.json({ campaign: camp });
  } catch (err) {
    return next(err);
  }
});

// GET /api/admin/donations
router.get('/donations', async (_req, res, next) => {
  try {
    const donations = await DonationHistory.find()
      .sort({ confirmedAt: -1 })
      .populate({ path: 'donorId', populate: { path: 'userId', select: 'name' } })
      .populate('hospitalId')
      .populate('requestId')
      .populate('confirmedBy', 'name');
    return res.json({ donations });
  } catch (err) {
    return next(err);
  }
});

// GET /api/admin/audit-logs
router.get('/audit-logs', async (_req, res, next) => {
  try {
    const auditLogs = await AuditLog.find()
      .sort({ createdAt: -1 })
      .limit(200)
      .populate('adminId', 'name email')
      .populate('targetUserId', 'name email role');
    return res.json({ auditLogs });
  } catch (err) {
    return next(err);
  }
});

// GET /api/admin/admins
router.get('/admins', async (_req, res, next) => {
  try {
    const admins = await User.find({ role: 'admin' })
      .select('-passwordHash')
      .sort({ createdAt: -1 });
    return res.json({ admins });
  } catch (err) {
    return next(err);
  }
});

// POST /api/admin/admins (Signed-in admin provisions another administrator)
router.post('/admins', async (req, res, next) => {
  try {
    const { fullName, email, mobileNumber, password, confirmPassword } = req.body;
    if (!fullName || !email || !mobileNumber || !password) {
      return res.status(400).json({
        error: 'Full name, email, mobile number, and password are required.',
      });
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const createdAdmin = await User.create({
      name: fullName.trim(),
      email: normalizedEmail,
      passwordHash,
      mobileNumber: mobileNumber.trim(),
      role: 'admin',
      accountStatus: 'active',
      isEmailVerified: true,
    });

    await logAdminAction(
      req.user,
      'AdminProvisioning',
      createdAdmin._id,
      `Provisioned new administrator ${createdAdmin.name} (${createdAdmin.email}).`
    );

    return res.status(201).json({
      admin: {
        _id: createdAdmin._id,
        name: createdAdmin.name,
        email: createdAdmin.email,
        mobileNumber: createdAdmin.mobileNumber,
        role: createdAdmin.role,
        accountStatus: createdAdmin.accountStatus,
        isEmailVerified: createdAdmin.isEmailVerified,
        createdAt: createdAdmin.createdAt,
      },
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
