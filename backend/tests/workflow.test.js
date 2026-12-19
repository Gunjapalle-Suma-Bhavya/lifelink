const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const { Server } = require('socket.io');

process.env.USE_MEMORY_DB = 'true';
process.env.MONGO_URI = 'mongodb://127.0.0.1:29999/lifelink_test_unused';
process.env.JWT_SECRET = 'test_jwt_secret';
process.env.ADMIN_PROVISION_KEY = 'TEST_ADMIN_KEY';

const { connectDB, disconnectDB, normalizeMongoUri } = require('../src/config/db');
const { createApp } = require('../src/app');
const { initSocket } = require('../src/services/notificationService');
const { seedDatabase } = require('../src/seed/seedData');

let server;
let baseUrl;

async function api(path, { method = 'GET', token, body, formData } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (formData) {
    payload = formData;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${baseUrl}${path}`, { method, headers, body: payload });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, data: json };
}

describe('LifeLink MERN Backend & Exact MongoDB Collections (SRS)', () => {
  before(async () => {
    await connectDB();
    await seedDatabase({ clearExisting: true });

    const app = createApp();
    server = http.createServer(app);
    const io = new Server(server);
    initSocket(io);

    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
  });

  it('safely URL-encodes special characters like @ in MongoDB URI passwords', () => {
    const scheme = 'mongodb+srv://';
    const user = 'test_user';
    const rawPass = 'pass@12345';
    const hostAndQuery = 'cluster0.example.invalid/lifelink?retryWrites=true&w=majority';
    const raw = `${scheme}${user}:${rawPass}@${hostAndQuery}`;
    const normalized = normalizeMongoUri(raw);
    assert.equal(normalized, `${scheme}${user}:pass%4012345@${hostAndQuery}`);
  });

  it('creates all 10 exact lowercase MongoDB collections and blocks public admin signup', async () => {
    const collections = (await mongoose.connection.db.listCollections().toArray()).map((c) => c.name);
    for (const expected of [
      'users',
      'donors',
      'hospitals',
      'bloodrequests',
      'requestresponses',
      'campaigns',
      'campaignparticipants',
      'notifications',
      'donationhistory',
      'auditlogs',
    ]) {
      assert.ok(collections.includes(expected), `Missing MongoDB collection: ${expected}`);
    }

    const adminSignup = await api('/api/auth/register/admin', {
      method: 'POST',
      body: { email: 'hacker@evil.com', password: 'password123' },
    });
    assert.equal(adminSignup.status, 403);

    const adminProvision = await api('/api/auth/register/admin', {
      method: 'POST',
      body: {
        fullName: 'Dr. Kavita Rao',
        email: 'kavita.admin@lifelink.org',
        mobileNumber: '+91 98450 11223',
        password: 'password123',
        confirmPassword: 'password123',
        adminSetupKey: 'TEST_ADMIN_KEY',
      },
    });
    assert.equal(adminProvision.status, 201);
    assert.equal(adminProvision.data.user.role, 'admin');
  });

  it('validates donor registration and returns duplicate-email conflict', async () => {
    const invalid = await api('/api/auth/register/donor', {
      method: 'POST',
      body: {
        fullName: 'Test Donor',
        email: 'not-an-email',
        mobileNumber: '123',
        password: 'password123',
        confirmPassword: 'password123',
        bloodGroup: 'O+',
      },
    });
    assert.equal(invalid.status, 400);

    const first = await api('/api/auth/register/donor', {
      method: 'POST',
      body: {
        fullName: 'Duplicate Donor',
        email: 'duplicate.donor@lifelink.org',
        mobileNumber: '+91 98765 43210',
        password: 'password123',
        confirmPassword: 'password123',
        bloodGroup: 'A+',
      },
    });
    assert.equal(first.status, 201);

    const duplicate = await api('/api/auth/register/donor', {
      method: 'POST',
      body: {
        fullName: 'Duplicate Donor Two',
        email: 'DUPLICATE.DONOR@Lifelink.org',
        mobileNumber: '+91 98765 43211',
        password: 'password123',
        confirmPassword: 'password123',
        bloodGroup: 'B+',
      },
    });
    assert.equal(duplicate.status, 409);
  });

  it('runs complete Donor -> Hospital -> Admin end-to-end workflows with GeoJSON & boolean availability', async () => {
    const donorReg = await api('/api/auth/register/donor', {
      method: 'POST',
      body: {
        fullName: 'Vikram Rao',
        email: 'vikram.test@lifelink.org',
        mobileNumber: '+91 99887 76655',
        password: 'password123',
        confirmPassword: 'password123',
        bloodGroup: 'B+',
      },
    });
    assert.equal(donorReg.status, 201);
    assert.equal(donorReg.data.user.accountStatus, 'active');
    assert.equal(donorReg.data.donor.availability, true);
    assert.equal(donorReg.data.donor.location.type, 'Point');
    assert.equal(donorReg.data.donor.location.coordinates.length, 2);

    const donorToken = donorReg.data.token;
    const donorId = donorReg.data.donor._id;

    // Upload valid PDF blood group report + address
    const goodForm = new FormData();
    goodForm.append('bloodGroup', 'B+');
    goodForm.append('address', 'HSR Layout Sector 2');
    goodForm.append('city', 'Nandyal');
    goodForm.append('district', 'Nandyal');
    goodForm.append('state', 'Andhra Pradesh');
    goodForm.append('gender', 'Male');
    goodForm.append('dateOfBirth', '1997-04-12');
    goodForm.append(
      'verificationDocument',
      new Blob(['%PDF-1.4 Valid B+ Lab Report'], { type: 'application/pdf' }),
      'vikram_bplus.pdf'
    );
    const profileRes = await api('/api/donor/profile', {
      method: 'PUT',
      token: donorToken,
      formData: goodForm,
    });
    assert.equal(profileRes.status, 200);
    assert.equal(profileRes.data.donor.bloodGroup, 'B+');
    assert.equal(profileRes.data.donor.address, 'HSR Layout Sector 2');
    assert.equal(profileRes.data.donor.verificationStatus, 'Pending');

    // Toggle boolean availability false then true
    const availOff = await api('/api/donor/availability', {
      method: 'PATCH',
      token: donorToken,
      body: { availability: false },
    });
    assert.equal(availOff.status, 200);
    assert.equal(availOff.data.donor.availability, false);

    await api('/api/donor/availability', {
      method: 'PATCH',
      token: donorToken,
      body: { availability: true },
    });

    // Hospital registration
    const hospForm = new FormData();
    hospForm.append('hospitalName', 'Metro Care Government Hospital');
    hospForm.append('hospitalType', 'Government');
    hospForm.append('email', 'metro@gov.in');
    hospForm.append('mobileNumber', '+91 80 2200 1122');
    hospForm.append('address', '10 MG Road');
    hospForm.append('city', 'Nandyal');
    hospForm.append('district', 'Nandyal');
    hospForm.append('state', 'Andhra Pradesh');
    hospForm.append('registrationNumber', 'GOV-AP-9910');
    hospForm.append('password', 'hospital123');
    hospForm.append('confirmPassword', 'hospital123');
    hospForm.append(
      'registrationDocument',
      new Blob(['%PDF-1.4 License'], { type: 'application/pdf' }),
      'metro_license.pdf'
    );
    const hospReg = await api('/api/auth/register/hospital', {
      method: 'POST',
      formData: hospForm,
    });
    assert.equal(hospReg.status, 201);
    assert.equal(hospReg.data.hospital.officialEmail, 'metro@gov.in');
    const hospToken = hospReg.data.token;
    const hospitalId = hospReg.data.hospital._id;

    // Unverified hospital blocked
    const blockedReq = await api('/api/hospital/requests', {
      method: 'POST',
      token: hospToken,
      body: {
        bloodGroup: 'B+',
        unitsRequired: 1,
        urgency: 'Critical',
        requiredDate: '2026-12-25',
        department: 'ICU',
      },
    });
    assert.equal(blockedReq.status, 403);

    // Admin login & verifications
    const adminLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'sumabhavya@lifelink.org', password: 'bhavya@12345' },
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;

    const verifyDonor = await api(`/api/admin/donors/${donorId}/verify`, {
      method: 'PATCH',
      token: adminToken,
      body: { verificationStatus: 'Verified' },
    });
    assert.equal(verifyDonor.status, 200);

    const verifyHosp = await api(`/api/admin/hospitals/${hospitalId}/verify`, {
      method: 'PATCH',
      token: adminToken,
      body: { verificationStatus: 'Verified' },
    });
    assert.equal(verifyHosp.status, 200);
    assert.ok(verifyHosp.data.hospital.verifiedBy);
    assert.ok(verifyHosp.data.hospital.verifiedAt);

    // Verified hospital creates Open request with today's date (emergency) & rejects past date
    const todayDate = new Date().toISOString().slice(0, 10);
    const yesterdayDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const pastReq = await api('/api/hospital/requests', {
      method: 'POST',
      token: hospToken,
      body: {
        bloodGroup: 'B+',
        unitsRequired: 1,
        urgency: 'Critical',
        requiredDate: yesterdayDate,
        department: 'ICU',
      },
    });
    assert.equal(pastReq.status, 400);

    const createReq = await api('/api/hospital/requests', {
      method: 'POST',
      token: hospToken,
      body: {
        patientReference: 'ER-2026-99',
        bloodGroup: 'B+',
        unitsRequired: 2,
        urgency: 'Critical',
        requiredDate: todayDate,
        department: 'Emergency Trauma',
        notes: 'Immediate need',
      },
    });
    assert.equal(createReq.status, 201);
    assert.equal(createReq.data.request.requestStatus, 'Open');
    assert.equal(createReq.data.request.hospitalLocation.type, 'Point');
    const requestId = createReq.data.request._id;

    const invalidUnitsRes = await api('/api/hospital/requests', {
      method: 'POST',
      token: hospToken,
      body: {
        bloodGroup: 'B+',
        unitsRequired: 0,
        urgency: 'Critical',
        requiredDate: todayDate,
        department: 'ICU',
      },
    });
    assert.equal(invalidUnitsRes.status, 400);

    // Matching donors returns masked phone & distanceKm
    const matchRes = await api('/api/hospital/matching-donors?bloodGroup=B%2B', {
      token: hospToken,
    });
    assert.equal(matchRes.status, 200);
    const matchedVikram = matchRes.data.donors.find((d) => d._id === donorId);
    assert.ok(matchedVikram);
    assert.ok(matchedVikram.maskedMobile.includes('••••'));
    assert.equal(matchedVikram.mobileNumber, undefined);

    // Dispatch & Donor accepts
    const dispatchRes = await api(`/api/hospital/requests/${requestId}/dispatch`, {
      method: 'POST',
      token: hospToken,
      body: { donorIds: [donorId] },
    });
    assert.equal(dispatchRes.status, 201);
    const responseId = dispatchRes.data.responses[0]._id;

    const acceptRes = await api(`/api/donor/requests/${responseId}/respond`, {
      method: 'PATCH',
      token: donorToken,
      body: { responseStatus: 'Accepted', message: 'On my way' },
    });
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.data.response.responseStatus, 'Accepted');
    assert.equal(acceptRes.data.response.message, 'On my way');

    // Reject zero units donated cleanly, then confirm 1 unit out of 2 -> Partially Fulfilled, plus confirmedBy userId
    const zeroUnitsConfirm = await api(`/api/hospital/responses/${responseId}/confirm-donation`, {
      method: 'POST',
      token: hospToken,
      body: { unitsDonated: 0 },
    });
    assert.equal(zeroUnitsConfirm.status, 400);

    const confirmRes = await api(`/api/hospital/responses/${responseId}/confirm-donation`, {
      method: 'POST',
      token: hospToken,
      body: { unitsDonated: 1 },
    });
    assert.equal(confirmRes.status, 201);
    assert.equal(confirmRes.data.donation.confirmationStatus, 'Confirmed');
    assert.ok(confirmRes.data.donation.confirmedBy);

    // Campaign creation, interest, Not Marked -> Attended
    const campCreate = await api('/api/hospital/campaigns', {
      method: 'POST',
      token: hospToken,
      body: {
        campaignName: 'Nandyal Life Camp',
        description: 'Community donation camp',
        venue: 'Town Hall',
        city: 'Nandyal',
        district: 'Nandyal',
        state: 'Andhra Pradesh',
        campaignDate: '2026-12-30',
        startTime: '09:00',
        endTime: '15:00',
        contactPerson: 'Dr. Nair',
        contactNumber: '+91 80 2200 1122',
        registrationLimit: 50,
        publishNow: true,
      },
    });
    assert.equal(campCreate.status, 201);
    const campId = campCreate.data.campaign._id;

    const interestRes = await api(`/api/donor/campaigns/${campId}/interest`, {
      method: 'POST',
      token: donorToken,
    });
    assert.equal(interestRes.status, 200);
    assert.equal(interestRes.data.participant.attendanceStatus, 'Not Marked');
    const participantId = interestRes.data.participant._id;

    const attendRes = await api(`/api/hospital/campaigns/${campId}/participants/${participantId}`, {
      method: 'PATCH',
      token: hospToken,
      body: { attendanceStatus: 'Attended' },
    });
    assert.equal(attendRes.status, 200);
    assert.equal(attendRes.data.participant.attendanceStatus, 'Attended');

    // Audit logs recorded with new action enum
    const audits = await api('/api/admin/audit-logs', { token: adminToken });
    assert.equal(audits.status, 200);
    assert.ok(audits.data.auditLogs.some((a) => a.action === 'Verification'));

    // Signed-in admin can add another administrator inside the portal; non-admin is blocked (403)
    const forbiddenAddAdmin = await api('/api/admin/admins', {
      method: 'POST',
      token: donorToken,
      body: {
        fullName: 'Unauthorized User',
        email: 'unauth@lifelink.org',
        mobileNumber: '+91 90000 00000',
        password: 'password123',
      },
    });
    assert.equal(forbiddenAddAdmin.status, 403);

    const addedAdmin = await api('/api/admin/admins', {
      method: 'POST',
      token: adminToken,
      body: {
        fullName: 'Co-Admin Anjali',
        email: 'anjali.admin@lifelink.org',
        mobileNumber: '+91 91111 22222',
        password: 'password123',
        confirmPassword: 'password123',
      },
    });
    assert.equal(addedAdmin.status, 201);
    assert.equal(addedAdmin.data.admin.role, 'admin');

    const adminsList = await api('/api/admin/admins', { token: adminToken });
    assert.equal(adminsList.status, 200);
    assert.ok(adminsList.data.admins.some((a) => a.email === 'anjali.admin@lifelink.org'));
  });
});
