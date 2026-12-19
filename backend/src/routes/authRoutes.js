const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Donor = require('../models/Donor');
const Hospital = require('../models/Hospital');
const { protect, signToken } = require('../middleware/auth');
const { uploadPrivateDoc, formatFileSize } = require('../middleware/upload');
const { toGeoPoint } = require('../utils/geo');
const { notifyAdmins } = require('../services/notificationService');

const router = express.Router();

// Secure Admin Provisioning (SRS Section 3: blocked for unrestricted public signup; requires valid ADMIN_PROVISION_KEY)
router.post('/register/admin', async (req, res, next) => {
  try {
    const expectedKey = process.env.ADMIN_PROVISION_KEY;
    const providedKey = String(req.body.adminSetupKey || '');

    if (!expectedKey || !providedKey) {
      return res.status(403).json({
        error: 'Administrator accounts cannot be created via unrestricted public signup. A valid Admin Setup Key is required.',
      });
    }

    const a = Buffer.from(providedKey);
    const b = Buffer.from(expectedKey);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(403).json({
        error: 'Invalid Administrator Setup Key.',
      });
    }

    const { fullName, email, mobileNumber, password, confirmPassword } = req.body;
    if (!fullName || !email || !mobileNumber || !password) {
      return res.status(400).json({ error: 'Full name, email, mobile number, and password are required.' });
    }
    if (password !== confirmPassword) {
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
    const user = await User.create({
      name: fullName.trim(),
      email: normalizedEmail,
      passwordHash,
      mobileNumber: mobileNumber.trim(),
      role: 'admin',
      accountStatus: 'active',
      isEmailVerified: true,
    });

    const token = signToken(user);
    return res.status(201).json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        mobileNumber: user.mobileNumber,
        role: user.role,
        accountStatus: user.accountStatus,
        isEmailVerified: user.isEmailVerified,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/register/donor
router.post('/register/donor', async (req, res, next) => {
  let createdUser = null;
  try {
    const { fullName, email, mobileNumber, password, confirmPassword } = req.body;
    if (!fullName || !email || !mobileNumber || !password || !confirmPassword) {
      return res.status(400).json({ error: 'All donor registration fields are required.' });
    }

    const trimmedName = String(fullName).trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      return res.status(400).json({
        error: 'Full name must be between 2 and 100 characters.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (normalizedEmail.length > 254 || !emailPattern.test(normalizedEmail)) {
      return res.status(400).json({
        error: 'Please enter a valid email address, such as name@example.com.',
      });
    }

    const normalizedMobile = String(mobileNumber).replace(/[^\d+]/g, '');
    const mobilePattern = /^(\+91|91)?[6-9]\d{9}$/;
    if (!mobilePattern.test(normalizedMobile)) {
      return res.status(400).json({
        error: 'Please enter a valid Indian mobile number (10 digits, optionally starting with +91).',
      });
    }
    const mobileDigits = normalizedMobile.replace(/\D/g, '');
    const canonicalMobile = `+91${mobileDigits.length === 10 ? mobileDigits : mobileDigits.slice(-10)}`;

    if (!Donor.BLOOD_GROUPS.includes(req.body.bloodGroup)) {
      return res.status(400).json({ error: 'Please select a valid blood group.' });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({
        error: 'Confirm password does not match the password.',
      });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({
        error: 'Password must be between 8 and 128 characters.',
      });
    }
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      return res.status(400).json({
        error: 'Password must contain at least one letter and one number.',
      });
    }

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const dob = req.body.dateOfBirth ? new Date(req.body.dateOfBirth) : null;
    if (
      req.body.dateOfBirth &&
      (Number.isNaN(dob?.getTime()) || dob >= new Date() || dob < new Date('1900-01-01'))
    ) {
      return res.status(400).json({
        error: 'Please enter a valid date of birth that is not in the future.',
      });
    }
    const allowedGender = ['', 'Male', 'Female', 'Other', 'Prefer not to say'];
    if (!allowedGender.includes(req.body.gender || '')) {
      return res.status(400).json({ error: 'Please select a valid gender.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    createdUser = await User.create({
      name: trimmedName,
      email: normalizedEmail,
      passwordHash,
      mobileNumber: canonicalMobile,
      role: 'donor',
      accountStatus: 'active',
      isEmailVerified: false,
    });

    const donor = await Donor.create({
      userId: createdUser._id,
      dateOfBirth: dob,
      gender: req.body.gender || '',
      bloodGroup: req.body.bloodGroup,
      address: req.body.address || '',
      city: req.body.city || 'Bengaluru',
      district: req.body.district || 'Bengaluru Urban',
      state: req.body.state || 'Karnataka',
      location: toGeoPoint(req.body.location),
      availability: true,
      campaignNotificationsEnabled: true,
      emergencyNotificationsEnabled: true,
    });

    try {
      await notifyAdmins({
        title: 'New Donor Registration',
        message: `${createdUser.name} registered as a donor and awaits profile & blood group verification.`,
        notificationType: 'Verification',
        relatedEntityId: donor._id,
      });
    } catch (notificationError) {
      console.error('[Registration Notification Error]', notificationError);
    }

    const token = signToken(createdUser);
    return res.status(201).json({
      token,
      user: {
        _id: createdUser._id,
        name: createdUser.name,
        email: createdUser.email,
        mobileNumber: createdUser.mobileNumber,
        role: createdUser.role,
        accountStatus: createdUser.accountStatus,
        isEmailVerified: createdUser.isEmailVerified,
        createdAt: createdUser.createdAt,
      },
      donor,
    });
  } catch (err) {
    if (createdUser) {
      try {
        await Promise.all([
          User.deleteOne({ _id: createdUser._id }),
          Donor.deleteOne({ userId: createdUser._id }),
        ]);
      } catch (rollbackError) {
        console.error('[Donor Registration Rollback Error]', rollbackError);
      }
    }
    if (err?.code === 11000) {
      return res.status(409).json({
        error: 'An account with this email already exists.',
      });
    }
    if (err?.name === 'ValidationError') {
      const message = Object.values(err.errors || {})
        .map((validationError) => validationError.message)
        .join(' ');
      return res.status(400).json({
        error: message || 'One or more donor registration fields are invalid.',
      });
    }
    if (err?.name === 'CastError') {
      return res.status(400).json({
        error: 'One or more donor registration fields are invalid.',
      });
    }
    return next(err);
  }
});

// POST /api/auth/register/hospital
router.post(
  '/register/hospital',
  uploadPrivateDoc.single('registrationDocument'),
  async (req, res, next) => {
    let createdUser = null;
    try {
      const {
        hospitalName,
        hospitalType,
        email,
        mobileNumber,
        address,
        city,
        district,
        state,
        registrationNumber,
        password,
        confirmPassword,
        contactPersonName,
      } = req.body;

      if (
        !String(hospitalName || '').trim() ||
        !hospitalType ||
        !String(email || '').trim() ||
        !String(mobileNumber || '').trim() ||
        !String(address || '').trim() ||
        !String(city || '').trim() ||
        !String(district || '').trim() ||
        !String(state || '').trim() ||
        !String(registrationNumber || '').trim() ||
        !password ||
        !confirmPassword
      ) {
        return res.status(400).json({ error: 'All hospital registration fields are required.' });
      }
      if (String(hospitalName).trim().length < 2 || String(hospitalName).trim().length > 150) {
        return res.status(400).json({ error: 'Hospital name must be between 2 and 150 characters.' });
      }
      if (String(registrationNumber).trim().length < 3 || String(registrationNumber).trim().length > 80) {
        return res.status(400).json({ error: 'Hospital registration number must be between 3 and 80 characters.' });
      }
      if (!['Government', 'Private'].includes(hospitalType)) {
        return res.status(400).json({ error: 'Hospital type must be Government or Private.' });
      }
      if (password !== confirmPassword) {
        return res.status(400).json({ error: 'Passwords do not match.' });
      }
      if (password.length < 8 || password.length > 128) {
        return res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      }
      if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        return res.status(400).json({
          error: 'Password must contain at least one letter and one number.',
        });
      }
      if (!req.file) {
        return res.status(400).json({
          error: 'Supporting registration document (PDF, JPG, PNG, or WEBP) is required.',
        });
      }

      const normalizedEmail = String(email).trim().toLowerCase();
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
      if (normalizedEmail.length > 254 || !emailPattern.test(normalizedEmail)) {
        return res.status(400).json({
          error: 'Please enter a valid official email address.',
        });
      }
      const normalizedMobile = String(mobileNumber).replace(/[^\d+]/g, '');
      const mobilePattern = /^(\+91|91)?[6-9]\d{9}$/;
      if (!mobilePattern.test(normalizedMobile)) {
        return res.status(400).json({
          error: 'Please enter a valid Indian mobile number (10 digits, optionally starting with +91).',
        });
      }
      const mobileDigits = normalizedMobile.replace(/\D/g, '');
      const canonicalMobile = `+91${mobileDigits.length === 10 ? mobileDigits : mobileDigits.slice(-10)}`;
      const existing = await User.findOne({ email: normalizedEmail });
      if (existing) {
        return res.status(409).json({
          error: 'A hospital or user account with this official email already exists.',
        });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      createdUser = await User.create({
        name: (contactPersonName || hospitalName).trim(),
        email: normalizedEmail,
        passwordHash,
        mobileNumber: canonicalMobile,
        role: 'hospital',
        accountStatus: 'active',
        isEmailVerified: false,
      });

      const registrationDocument = {
        fileName: req.file.originalname,
        storedName: req.file.filename,
        fileType: req.file.mimetype,
        fileSize: formatFileSize(req.file.size),
        uploadedAt: new Date(),
        issuingAuthority:
          hospitalType === 'Government'
            ? 'State Health & Family Welfare Dept'
            : 'Clinical Establishments Regulatory Authority',
      };

      const parsedLocation =
        typeof req.body.location === 'string'
          ? (() => {
              try {
                return JSON.parse(req.body.location);
              } catch {
                return null;
              }
            })()
          : req.body.location;

      const hospital = await Hospital.create({
        userId: createdUser._id,
        hospitalName: hospitalName.trim(),
        hospitalType,
        registrationNumber: registrationNumber.trim(),
        officialEmail: normalizedEmail,
        mobileNumber: canonicalMobile,
        address: address.trim(),
        city: city.trim(),
        district: district.trim(),
        state: state.trim(),
        location: toGeoPoint(parsedLocation),
        registrationDocument,
        verificationStatus: 'Pending',
      });

      try {
        await notifyAdmins({
          title: 'New Hospital Registration',
          message: `${hospital.hospitalName} (${hospitalType}) submitted registration #${hospital.registrationNumber} for verification.`,
          notificationType: 'Verification',
          relatedEntityId: hospital._id,
        });
      } catch (notificationError) {
        console.error('[Hospital Registration Notification Error]', notificationError);
      }

      const token = signToken(createdUser);
      return res.status(201).json({
        token,
        user: {
          _id: createdUser._id,
          name: createdUser.name,
          email: createdUser.email,
          mobileNumber: createdUser.mobileNumber,
          role: createdUser.role,
          accountStatus: createdUser.accountStatus,
          isEmailVerified: createdUser.isEmailVerified,
          createdAt: createdUser.createdAt,
        },
        hospital,
      });
    } catch (err) {
      if (createdUser) {
        try {
          await Promise.all([
            User.deleteOne({ _id: createdUser._id }),
            Hospital.deleteOne({ userId: createdUser._id }),
          ]);
        } catch (rollbackError) {
          console.error('[Hospital Registration Rollback Error]', rollbackError);
        }
      }
      if (err?.code === 11000) {
        return res.status(409).json({
          error: 'A hospital or user account with this email or registration number already exists.',
        });
      }
      if (err?.name === 'ValidationError') {
        const message = Object.values(err.errors || {})
          .map((validationError) => validationError.message)
          .join(' ');
        return res.status(400).json({
          error: message || 'One or more hospital registration fields are invalid.',
        });
      }
      if (err?.name === 'CastError') {
        return res.status(400).json({
          error: 'One or more hospital registration fields are invalid.',
        });
      }
      return next(err);
    }
  }
);

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (user.accountStatus === 'suspended' || user.accountStatus === 'inactive') {
      return res.status(403).json({
        error: `Your account is ${user.accountStatus}. Please contact an administrator.`,
      });
    }

    let profile = null;
    if (user.role === 'donor') profile = await Donor.findOne({ userId: user._id });
    if (user.role === 'hospital') profile = await Hospital.findOne({ userId: user._id });

    const token = signToken(user);
    return res.json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        mobileNumber: user.mobileNumber,
        role: user.role,
        accountStatus: user.accountStatus,
        isEmailVerified: user.isEmailVerified,
        createdAt: user.createdAt,
      },
      donor: user.role === 'donor' ? profile : null,
      hospital: user.role === 'hospital' ? profile : null,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  return res.json({
    user: req.user,
    donor: req.donor || null,
    hospital: req.hospital || null,
  });
});

module.exports = router;
