const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Donor = require('../models/Donor');
const Hospital = require('../models/Hospital');

const JWT_SECRET = process.env.JWT_SECRET || 'lifelink_dev_jwt_secret_change_in_production';

function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.id).select('-passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'Invalid authentication token.' });
    }
    if (user.accountStatus === 'suspended' || user.accountStatus === 'inactive') {
      return res.status(403).json({
        error: `Your account is ${user.accountStatus}. Please contact an administrator.`,
      });
    }

    req.user = user;
    if (user.role === 'donor') {
      req.donor = await Donor.findOne({ userId: user._id });
    } else if (user.role === 'hospital') {
      req.hospital = await Hospital.findOne({ userId: user._id });
    }

    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Required role: ${roles.join(' or ')}.`,
      });
    }
    return next();
  };
}

function requireVerifiedHospital(req, res, next) {
  if (!req.hospital) {
    return res.status(404).json({ error: 'Hospital profile not found.' });
  }
  if (req.hospital.verificationStatus !== 'Verified') {
    return res.status(403).json({
      error: `Hospital verification is ${req.hospital.verificationStatus}. Administrator verification is required before publishing requests or campaigns.`,
    });
  }
  return next();
}

module.exports = {
  JWT_SECRET,
  signToken,
  protect,
  authorize,
  requireVerifiedHospital,
};
