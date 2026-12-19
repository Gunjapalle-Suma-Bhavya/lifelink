const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Donor = require('../models/Donor');
const Hospital = require('../models/Hospital');
const BloodRequest = require('../models/BloodRequest');
const RequestResponse = require('../models/RequestResponse');
const Campaign = require('../models/Campaign');
const CampaignParticipant = require('../models/CampaignParticipant');
const Notification = require('../models/Notification');
const DonationHistory = require('../models/DonationHistory');
const AuditLog = require('../models/AuditLog');

const PRIVATE_UPLOAD_DIR = path.join(__dirname, '../../uploads/private');

function ensureSampleFile(storedName, content) {
  if (!fs.existsSync(PRIVATE_UPLOAD_DIR)) {
    fs.mkdirSync(PRIVATE_UPLOAD_DIR, { recursive: true });
  }
  const fullPath = path.join(PRIVATE_UPLOAD_DIR, storedName);
  if (!fs.existsSync(fullPath)) {
    fs.writeFileSync(fullPath, content, 'utf8');
  }
}

async function seedDatabase({ clearExisting = false } = {}) {
  if (clearExisting) {
    await Promise.all([
      User.deleteMany({}),
      Donor.deleteMany({}),
      Hospital.deleteMany({}),
      BloodRequest.deleteMany({}),
      RequestResponse.deleteMany({}),
      Campaign.deleteMany({}),
      CampaignParticipant.deleteMany({}),
      Notification.deleteMany({}),
      DonationHistory.deleteMany({}),
      AuditLog.deleteMany({}),
    ]);
  } else {
    const existingUsers = await User.countDocuments();
    if (existingUsers > 0) {
      return { seeded: false, message: 'Database already contains data.' };
    }
  }

  const donorPass = await bcrypt.hash('donor123', 10);
  const hospitalPass = await bcrypt.hash('hospital123', 10);
  const adminPass = await bcrypt.hash(process.env.ADMIN_SEED_PASSWORD || 'bhavya@12345', 10);

  const [uD1, uD2, uD3, uD4, uD5, uH1, uH2, uH3, uAdmin] = await User.insertMany([
    { name: 'Aarav Sharma', email: 'aarav.donor@lifelink.org', passwordHash: donorPass, mobileNumber: '+91 98204 51209', role: 'donor', accountStatus: 'active', isEmailVerified: true },
    { name: 'Priya Nair', email: 'priya.donor@lifelink.org', passwordHash: donorPass, mobileNumber: '+91 98451 22018', role: 'donor', accountStatus: 'active', isEmailVerified: true },
    { name: 'Rohan Verma', email: 'rohan.donor@lifelink.org', passwordHash: donorPass, mobileNumber: '+91 97310 88421', role: 'donor', accountStatus: 'active', isEmailVerified: true },
    { name: 'Sneha Kulkarni', email: 'sneha.donor@lifelink.org', passwordHash: donorPass, mobileNumber: '+91 99002 33190', role: 'donor', accountStatus: 'active', isEmailVerified: true },
    { name: 'Kabir Mehta', email: 'kabir.donor@lifelink.org', passwordHash: donorPass, mobileNumber: '+91 98860 77412', role: 'donor', accountStatus: 'active', isEmailVerified: true },
    { name: 'Dr. Ramesh Rao', email: 'bloodbank@citygeneral.gov.in', passwordHash: hospitalPass, mobileNumber: '+91 80 2297 4400', role: 'hospital', accountStatus: 'active', isEmailVerified: true },
    { name: 'Ananya Deshmukh', email: 'coord@apollograce.org', passwordHash: hospitalPass, mobileNumber: '+91 80 4120 9900', role: 'hospital', accountStatus: 'active', isEmailVerified: true },
    { name: 'Dr. Thomas Kurian', email: 'admin@stjuderegional.org', passwordHash: hospitalPass, mobileNumber: '+91 80 2558 3120', role: 'hospital', accountStatus: 'active', isEmailVerified: true },
    {
      name: process.env.ADMIN_SEED_NAME || 'Suma Bhavya',
      email: process.env.ADMIN_SEED_EMAIL || 'sumabhavya@lifelink.org',
      passwordHash: adminPass,
      mobileNumber: '+91 80 4000 0199',
      role: 'admin',
      accountStatus: 'active',
      isEmailVerified: true,
    },
  ]);

  const sampleDocFiles = [
    ['seed_aarav_report.pdf', '%PDF-1.4 Sample Certified Blood Group Report (O+) - Aarav Sharma'],
    ['seed_priya_report.jpg', 'Sample Blood Group Certificate (O+) - Priya Nair'],
    ['seed_rohan_report.pdf', '%PDF-1.4 Sample ABO Rh Certificate (A+) - Rohan Verma'],
    ['seed_sneha_report.pdf', '%PDF-1.4 Sample Blood Group Report (B-) - Sneha Kulkarni'],
    ['seed_kabir_report.png', 'Sample Donor Card (AB+) - Kabir Mehta'],
    ['seed_citygeneral_license.pdf', '%PDF-1.4 Government Blood Bank License GOV-KA-BLR-0194'],
    ['seed_apollograce_reg.pdf', '%PDF-1.4 NABH Clinical Registration PVT-KA-2024-8821'],
    ['seed_stjude_reg.pdf', '%PDF-1.4 Hospital Registration Certificate PVT-KA-2026-4410'],
  ];
  sampleDocFiles.forEach(([name, content]) => ensureSampleFile(name, content));

  const [d1, d2, d3, d4, d5] = await Donor.insertMany([
    {
      userId: uD1._id,
      dateOfBirth: new Date('1996-05-14'),
      bloodGroup: 'O+',
      gender: 'Male',
      address: 'Indiranagar, 100 Feet Road',
      city: 'Bengaluru',
      district: 'Bengaluru Urban',
      state: 'Karnataka',
      location: { type: 'Point', coordinates: [77.6408, 12.9784] },
      verificationDocument: {
        fileName: 'Aarav_Blood_Group_Lab_Report.pdf',
        storedName: 'seed_aarav_report.pdf',
        fileType: 'application/pdf',
        fileSize: '420 KB',
        uploadedAt: new Date('2026-10-12T10:00:00Z'),
        labName: 'Metropolis Clinical Diagnostics',
        reportId: 'MCD-88412',
      },
      verificationStatus: 'Verified',
      availability: true,
      lastDonationDate: new Date('2026-12-08'),
      campaignNotificationsEnabled: true,
      emergencyNotificationsEnabled: true,
    },
    {
      userId: uD2._id,
      dateOfBirth: new Date('1998-09-21'),
      bloodGroup: 'O+',
      gender: 'Female',
      address: 'Koramangala 4th Block',
      city: 'Bengaluru',
      district: 'Bengaluru Urban',
      state: 'Karnataka',
      location: { type: 'Point', coordinates: [77.6245, 12.9352] },
      verificationDocument: {
        fileName: 'Priya_CBC_BloodType.jpg',
        storedName: 'seed_priya_report.jpg',
        fileType: 'image/jpeg',
        fileSize: '615 KB',
        uploadedAt: new Date('2026-10-18T11:30:00Z'),
        labName: 'SRL Diagnostics Center',
        reportId: 'SRL-55019',
      },
      verificationStatus: 'Verified',
      availability: true,
      campaignNotificationsEnabled: true,
      emergencyNotificationsEnabled: true,
    },
    {
      userId: uD3._id,
      dateOfBirth: new Date('1995-02-11'),
      bloodGroup: 'A+',
      gender: 'Male',
      address: 'Jayanagar 3rd Block',
      city: 'Bengaluru',
      district: 'Bengaluru Urban',
      state: 'Karnataka',
      location: { type: 'Point', coordinates: [77.5838, 12.9299] },
      verificationDocument: {
        fileName: 'Rohan_ABO_Rh_Cert.pdf',
        storedName: 'seed_rohan_report.pdf',
        fileType: 'application/pdf',
        fileSize: '380 KB',
        uploadedAt: new Date('2026-11-02T14:40:00Z'),
        labName: 'Apollo Diagnostics',
        reportId: 'APL-19204',
      },
      verificationStatus: 'Verified',
      availability: true,
      campaignNotificationsEnabled: true,
      emergencyNotificationsEnabled: true,
    },
    {
      userId: uD4._id,
      dateOfBirth: new Date('1999-07-04'),
      bloodGroup: 'B-',
      gender: 'Female',
      address: 'Whitefield Main Road',
      city: 'Bengaluru',
      district: 'Bengaluru Urban',
      state: 'Karnataka',
      location: { type: 'Point', coordinates: [77.75, 12.9698] },
      verificationDocument: {
        fileName: 'Sneha_Blood_Report_2026.pdf',
        storedName: 'seed_sneha_report.pdf',
        fileType: 'application/pdf',
        fileSize: '510 KB',
        uploadedAt: new Date('2026-12-14T09:15:00Z'),
        labName: 'Thyrocare Certified Lab',
        reportId: 'THY-77310',
      },
      verificationStatus: 'Pending',
      availability: true,
      campaignNotificationsEnabled: true,
      emergencyNotificationsEnabled: true,
    },
    {
      userId: uD5._id,
      dateOfBirth: new Date('1993-11-28'),
      bloodGroup: 'AB+',
      gender: 'Male',
      address: 'Malleshwaram 8th Cross',
      city: 'Bengaluru',
      district: 'Bengaluru Urban',
      state: 'Karnataka',
      location: { type: 'Point', coordinates: [77.5643, 13.0031] },
      verificationDocument: {
        fileName: 'Kabir_Donor_Card.png',
        storedName: 'seed_kabir_report.png',
        fileType: 'image/png',
        fileSize: '295 KB',
        uploadedAt: new Date('2026-12-01T11:00:00Z'),
        labName: 'Red Cross Blood Center',
        reportId: 'IRC-41022',
      },
      verificationStatus: 'Verified',
      availability: false,
      campaignNotificationsEnabled: true,
      emergencyNotificationsEnabled: true,
    },
  ]);

  const [h1, h2, h3] = await Hospital.insertMany([
    {
      userId: uH1._id,
      hospitalName: 'City General Hospital',
      hospitalType: 'Government',
      registrationNumber: 'GOV-KA-BLR-0194',
      officialEmail: 'bloodbank@citygeneral.gov.in',
      mobileNumber: '+91 80 2297 4400',
      address: 'Victoria Hospital Campus, Fort Road',
      city: 'Bengaluru',
      district: 'Bengaluru Urban',
      state: 'Karnataka',
      location: { type: 'Point', coordinates: [77.5738, 12.9634] },
      registrationDocument: {
        fileName: 'CityGeneral_Gov_BloodBank_License.pdf',
        storedName: 'seed_citygeneral_license.pdf',
        fileType: 'application/pdf',
        fileSize: '1.2 MB',
        uploadedAt: new Date('2026-09-20T08:15:00Z'),
        issuingAuthority: 'State Health & Family Welfare Dept',
      },
      verificationStatus: 'Verified',
      verifiedBy: uAdmin._id,
      verifiedAt: new Date('2026-09-21T10:00:00Z'),
    },
    {
      userId: uH2._id,
      hospitalName: 'Apollo Grace Medical Center',
      hospitalType: 'Private',
      registrationNumber: 'PVT-KA-2024-8821',
      officialEmail: 'coord@apollograce.org',
      mobileNumber: '+91 80 4120 9900',
      address: '154 Bannerghatta Main Road',
      city: 'Bengaluru',
      district: 'Bengaluru Urban',
      state: 'Karnataka',
      location: { type: 'Point', coordinates: [77.5985, 12.8958] },
      registrationDocument: {
        fileName: 'ApolloGrace_NABH_Clinical_Reg.pdf',
        storedName: 'seed_apollograce_reg.pdf',
        fileType: 'application/pdf',
        fileSize: '940 KB',
        uploadedAt: new Date('2026-10-05T10:20:00Z'),
        issuingAuthority: 'Karnataka Private Medical Establishments Act',
      },
      verificationStatus: 'Verified',
      verifiedBy: uAdmin._id,
      verifiedAt: new Date('2026-10-06T11:20:00Z'),
    },
    {
      userId: uH3._id,
      hospitalName: 'St. Jude Regional Hospital',
      hospitalType: 'Private',
      registrationNumber: 'PVT-KA-2026-4410',
      officialEmail: 'admin@stjuderegional.org',
      mobileNumber: '+91 80 2558 3120',
      address: '22 Richmond Road, Shanthala Nagar',
      city: 'Bengaluru',
      district: 'Bengaluru Urban',
      state: 'Karnataka',
      location: { type: 'Point', coordinates: [77.601, 12.9675] },
      registrationDocument: {
        fileName: 'StJude_Hospital_Reg_Certificate.pdf',
        storedName: 'seed_stjude_reg.pdf',
        fileType: 'application/pdf',
        fileSize: '860 KB',
        uploadedAt: new Date('2026-12-10T12:45:00Z'),
        issuingAuthority: 'Directorate of Health Services',
      },
      verificationStatus: 'Pending',
    },
  ]);

  const [req1, req2, req3] = await BloodRequest.insertMany([
    {
      hospitalId: h1._id,
      patientReference: 'ICU-TRM-014',
      bloodGroup: 'O+',
      unitsRequired: 2,
      urgency: 'Critical',
      requiredDate: new Date('2026-12-20'),
      hospitalLocation: h1.location,
      department: 'Trauma & Emergency ICU',
      notes: 'Urgent surgical requirement for road-traffic trauma case. Donor screening at Wing B Blood Bank.',
      requestStatus: 'Open',
    },
    {
      hospitalId: h2._id,
      patientReference: 'CRD-BYP-088',
      bloodGroup: 'A+',
      unitsRequired: 1,
      urgency: 'High',
      requiredDate: new Date('2026-12-22'),
      hospitalLocation: h2.location,
      department: 'Cardiothoracic Surgery',
      notes: 'Scheduled bypass surgery requiring fresh packed red cells.',
      requestStatus: 'Open',
    },
    {
      hospitalId: h1._id,
      patientReference: 'OBG-MAT-002',
      bloodGroup: 'O+',
      unitsRequired: 1,
      urgency: 'Normal',
      requiredDate: new Date('2026-12-08'),
      hospitalLocation: h1.location,
      department: 'Maternity & Obstetrics',
      notes: 'Post-operative transfusion support completed smoothly.',
      requestStatus: 'Fulfilled',
    },
  ]);

  await RequestResponse.insertMany([
    { requestId: req1._id, donorId: d1._id, responseStatus: 'Pending', completionStatus: 'Pending' },
    { requestId: req1._id, donorId: d2._id, responseStatus: 'Accepted', respondedAt: new Date(), message: 'Can arrive within 45 mins.', completionStatus: 'Pending' },
    { requestId: req2._id, donorId: d3._id, responseStatus: 'Accepted', respondedAt: new Date(), message: 'Available tomorrow morning.', completionStatus: 'Pending' },
    { requestId: req3._id, donorId: d1._id, responseStatus: 'Accepted', respondedAt: new Date('2026-12-07T11:20:00Z'), completionStatus: 'Completed' },
  ]);

  const [camp1, camp2, camp3] = await Campaign.insertMany([
    {
      hospitalId: h1._id,
      campaignName: 'Winter Lifeline Blood Drive',
      description: 'Annual community blood donation camp hosted by City General Hospital Blood Bank. Includes complimentary hemoglobin checkup, refreshments, and official donor certificate.',
      venue: 'Indiranagar Community Hall, 12th Main',
      city: 'Bengaluru',
      district: 'Bengaluru Urban',
      state: 'Karnataka',
      location: { type: 'Point', coordinates: [77.6412, 12.9716] },
      campaignDate: new Date('2026-12-24'),
      startTime: '09:00',
      endTime: '16:00',
      registrationLimit: 120,
      radiusKm: 25,
      campaignStatus: 'Published',
      contactPerson: 'Dr. Ramesh Rao',
      contactNumber: '+91 80 2297 4418',
    },
    {
      hospitalId: h2._id,
      campaignName: 'Tech Park Pulse Donation Camp',
      description: 'Mobile blood collection units parked at Tower C Plaza with sterile single-use collection kits and rapid medical screening.',
      venue: 'Ecospace Business Park, Bellandur',
      city: 'Bengaluru',
      district: 'Bengaluru Urban',
      state: 'Karnataka',
      location: { type: 'Point', coordinates: [77.6762, 12.9279] },
      campaignDate: new Date('2026-12-29'),
      startTime: '10:00',
      endTime: '17:00',
      registrationLimit: 80,
      radiusKm: 30,
      campaignStatus: 'Published',
      contactPerson: 'Ananya Deshmukh',
      contactNumber: '+91 80 4120 9945',
    },
    {
      hospitalId: h1._id,
      campaignName: 'Youth Red Ribbon Camp',
      description: 'University campus blood donation awareness and collection drive.',
      venue: 'Central College Auditorium',
      city: 'Bengaluru',
      district: 'Bengaluru Urban',
      state: 'Karnataka',
      location: { type: 'Point', coordinates: [77.5872, 12.9756] },
      campaignDate: new Date('2026-11-25'),
      startTime: '09:30',
      endTime: '15:30',
      registrationLimit: 100,
      radiusKm: 20,
      campaignStatus: 'Completed',
      contactPerson: 'Dr. Ramesh Rao',
      contactNumber: '+91 80 2297 4418',
    },
  ]);

  await CampaignParticipant.insertMany([
    { campaignId: camp1._id, donorId: d2._id, participationStatus: 'Interested', attendanceStatus: 'Not Marked' },
    { campaignId: camp1._id, donorId: d3._id, participationStatus: 'Interested', attendanceStatus: 'Not Marked' },
    { campaignId: camp3._id, donorId: d1._id, participationStatus: 'Interested', attendanceStatus: 'Attended' },
  ]);

  const [dh1] = await DonationHistory.insertMany([
    {
      requestId: req3._id,
      donorId: d1._id,
      hospitalId: h1._id,
      donationDate: new Date('2026-12-08'),
      unitsDonated: 1,
      confirmationStatus: 'Confirmed',
      confirmedBy: uH1._id,
      confirmedAt: new Date('2026-12-08T15:30:00Z'),
    },
  ]);

  await Notification.insertMany([
    {
      recipientId: uD1._id,
      title: 'Critical O+ Blood Request Nearby',
      message: 'A hospital has sent you an emergency blood request for Trauma & Emergency ICU (2 units O+).',
      notificationType: 'Emergency',
      relatedEntityId: req1._id,
      isRead: false,
    },
    {
      recipientId: uD1._id,
      title: 'Nearby Camp: Winter Lifeline Blood Drive',
      message: 'A blood donation camp is happening near your location on Dec 24.',
      notificationType: 'Campaign',
      relatedEntityId: camp1._id,
      isRead: false,
    },
    {
      recipientId: uD1._id,
      title: 'Official Donation Confirmed',
      message: 'City General Hospital confirmed your 1 unit O+ donation from Dec 08.',
      notificationType: 'Donation',
      relatedEntityId: dh1._id,
      isRead: true,
    },
    {
      recipientId: uH1._id,
      title: 'Donor Accepted Emergency Request',
      message: 'A donor has accepted your blood request for Trauma & Emergency ICU.',
      notificationType: 'Emergency',
      relatedEntityId: req1._id,
      isRead: false,
    },
    {
      recipientId: uAdmin._id,
      title: 'Pending Hospital Verification',
      message: 'St. Jude Regional Hospital (Private) submitted registration documents for verification.',
      notificationType: 'Verification',
      relatedEntityId: h3._id,
      isRead: false,
    },
    {
      recipientId: uAdmin._id,
      title: 'Pending Donor Blood Group Proof',
      message: 'Sneha Kulkarni uploaded a B- lab verification report awaiting admin review.',
      notificationType: 'Verification',
      relatedEntityId: d4._id,
      isRead: false,
    },
  ]);

  await AuditLog.insertMany([
    {
      adminId: uAdmin._id,
      action: 'Verification',
      targetUserId: uH2._id,
      description: 'Approved Apollo Grace Medical Center (NABH license PVT-KA-2024-8821).',
    },
    {
      adminId: uAdmin._id,
      action: 'Verification',
      targetUserId: uD1._id,
      description: 'Approved Aarav Sharma (O+) blood group report MCD-88412.',
    },
  ]);

  return { seeded: true, message: 'Seeded LifeLink database successfully.' };
}

async function ensurePrimaryAdmin() {
  const adminName = process.env.ADMIN_SEED_NAME || 'Suma Bhavya';
  const adminEmail = (process.env.ADMIN_SEED_EMAIL || 'sumabhavya@lifelink.org').toLowerCase();
  const adminPassRaw = process.env.ADMIN_SEED_PASSWORD || 'bhavya@12345';
  const passwordHash = await bcrypt.hash(adminPassRaw, 10);

  let primaryAdmin = await User.findOne({ email: adminEmail });
  if (!primaryAdmin) {
    primaryAdmin = await User.create({
      name: adminName,
      email: adminEmail,
      passwordHash,
      mobileNumber: '+91 80 4000 0199',
      role: 'admin',
      accountStatus: 'active',
      isEmailVerified: true,
    });
  } else {
    primaryAdmin.name = adminName;
    primaryAdmin.passwordHash = passwordHash;
    primaryAdmin.role = 'admin';
    primaryAdmin.accountStatus = 'active';
    primaryAdmin.isEmailVerified = true;
    await primaryAdmin.save();
  }

  // Remove old Meera Iyer demo admin if present, reassigning references cleanly
  const oldDemoAdmin = await User.findOne({ email: 'admin@lifelink.org' });
  if (oldDemoAdmin && String(oldDemoAdmin._id) !== String(primaryAdmin._id)) {
    await Promise.all([
      Notification.updateMany({ recipientId: oldDemoAdmin._id }, { recipientId: primaryAdmin._id }),
      AuditLog.updateMany({ adminId: oldDemoAdmin._id }, { adminId: primaryAdmin._id }),
      Hospital.updateMany({ verifiedBy: oldDemoAdmin._id }, { verifiedBy: primaryAdmin._id }),
    ]);
    await User.deleteOne({ _id: oldDemoAdmin._id });
  }

  return primaryAdmin;
}

module.exports = { seedDatabase, ensurePrimaryAdmin };
