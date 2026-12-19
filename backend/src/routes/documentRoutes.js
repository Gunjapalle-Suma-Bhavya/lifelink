const fs = require('fs');
const path = require('path');
const express = require('express');
const Donor = require('../models/Donor');
const Hospital = require('../models/Hospital');
const { protect } = require('../middleware/auth');
const { PRIVATE_UPLOAD_DIR } = require('../middleware/upload');

const router = express.Router();

// Protected private document access (SRS Section 4.3 & Section 12)
// Only authorized Administrators or the owning Donor/Hospital can access.
router.get('/:entityType/:id', protect, async (req, res, next) => {
  try {
    const { entityType, id } = req.params;
    let docMeta = null;

    if (entityType === 'donor') {
      const donor = await Donor.findById(id);
      if (!donor) return res.status(404).json({ error: 'Donor not found.' });
      const isOwner = String(donor.userId) === String(req.user._id);
      if (req.user.role !== 'admin' && !isOwner) {
        return res.status(403).json({
          error: 'Access denied. Donor verification documents are restricted to authorized administrators.',
        });
      }
      docMeta = donor.verificationDocument;
    } else if (entityType === 'hospital') {
      const hospital = await Hospital.findById(id);
      if (!hospital) return res.status(404).json({ error: 'Hospital not found.' });
      const isOwner = String(hospital.userId) === String(req.user._id);
      if (req.user.role !== 'admin' && !isOwner) {
        return res.status(403).json({
          error: 'Access denied. Hospital registration documents are restricted to authorized administrators.',
        });
      }
      docMeta = hospital.registrationDocument;
    } else {
      return res.status(400).json({ error: 'Invalid document entity type.' });
    }

    if (!docMeta || !docMeta.fileName) {
      return res.status(404).json({ error: 'No verification document uploaded.' });
    }

    if (req.query.download === '1' && docMeta.storedName) {
      const safeName = path.basename(docMeta.storedName);
      const filePath = path.join(PRIVATE_UPLOAD_DIR, safeName);
      if (fs.existsSync(filePath)) {
        res.setHeader('Content-Type', docMeta.fileType || 'application/octet-stream');
        res.setHeader('Content-Disposition', `inline; filename="${docMeta.fileName}"`);
        return fs.createReadStream(filePath).pipe(res);
      }
    }

    return res.json({ document: docMeta });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
