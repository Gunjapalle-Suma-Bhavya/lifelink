import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { apiRequest, getStoredToken, setStoredToken } from '../services/api';

const LifeLinkContext = createContext(null);

const DEMO_CREDENTIALS = {
  usr_donor_1: { email: 'aarav.donor@lifelink.org', password: 'donor123' },
  usr_donor_4: { email: 'sneha.donor@lifelink.org', password: 'donor123' },
  usr_hosp_1: { email: 'bloodbank@citygeneral.gov.in', password: 'hospital123' },
  usr_hosp_3: { email: 'admin@stjuderegional.org', password: 'hospital123' },
};

const EMPTY_STATE = {
  currentUser: null,
  currentDonor: null,
  currentHospital: null,
  users: [],
  donors: [],
  hospitals: [],
  bloodRequests: [],
  requestResponses: [],
  campaigns: [],
  campaignParticipants: [],
  notifications: [],
  donationHistory: [],
  auditLogs: [],
  admins: [],
  publicStats: { verifiedDonorsCount: 0, verifiedHospitalsCount: 0 },
  adminStats: null,
  loading: true,
};

function normalizeDonorForUi(donor, user) {
  if (!donor) return null;
  const availBool = typeof donor.availability === 'boolean' ? donor.availability : donor.availability === 'Available';
  const geoCoords = donor.location?.coordinates || [77.5946, 12.9716];
  return {
    ...donor,
    mobileNumber: donor.mobileNumber || user?.mobileNumber || '',
    location: donor.address || (typeof donor.location === 'string' ? donor.location : ''),
    geoLocation: { type: 'Point', coordinates: geoCoords },
    availabilityBool: availBool,
    availability: availBool ? 'Available' : 'Temporarily Unavailable',
    notificationPreferences: {
      emergencyRequests: donor.emergencyNotificationsEnabled ?? true,
      campaignAnnouncements: donor.campaignNotificationsEnabled ?? true,
      campaignUpdates: donor.campaignNotificationsEnabled ?? true,
    },
  };
}

export function LifeLinkProvider({ children }) {
  const [state, setState] = useState(EMPTY_STATE);
  const [toasts, setToasts] = useState([]);

  const pushToast = useCallback((title, description = '', tone = 'info') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadPublicOverview = useCallback(async () => {
    try {
      const data = await apiRequest('/api/public/overview');
      const hospitalsMap = new Map();
      const normalizedCamps = (data.upcomingCampaigns || []).map((c) => {
        if (c.hospitalId && typeof c.hospitalId === 'object') {
          hospitalsMap.set(c.hospitalId._id, c.hospitalId);
          return { ...c, hospitalId: c.hospitalId._id };
        }
        return c;
      });
      setState((prev) => ({
        ...prev,
        publicStats: {
          verifiedDonorsCount: data.verifiedDonorsCount || 0,
          verifiedHospitalsCount: data.verifiedHospitalsCount || 0,
        },
        ...(prev.currentUser
          ? {}
          : {
              campaigns: normalizedCamps,
              hospitals: Array.from(hospitalsMap.values()),
            }),
      }));
    } catch {
      // Ignore if backend is starting up
    }
  }, []);

  const loadDonorWorkspace = useCallback(async () => {
    const [profileRes, reqRes, campRes, histRes, notifRes] = await Promise.all([
      apiRequest('/api/donor/profile'),
      apiRequest('/api/donor/requests'),
      apiRequest('/api/donor/campaigns'),
      apiRequest('/api/donor/history'),
      apiRequest('/api/notifications'),
    ]);

    const hospMap = new Map();
    const reqMap = new Map();

    const normalizeResponse = (r) => {
      const reqObj = r.requestId;
      if (reqObj && typeof reqObj === 'object') {
        const hospObj = reqObj.hospitalId;
        if (hospObj && typeof hospObj === 'object') {
          hospMap.set(hospObj._id, hospObj);
          reqMap.set(reqObj._id, {
            ...reqObj,
            hospitalId: hospObj._id,
            additionalNotes: reqObj.notes || '',
          });
        } else {
          reqMap.set(reqObj._id, { ...reqObj, additionalNotes: reqObj.notes || '' });
        }
        return { ...r, requestId: reqObj._id };
      }
      return r;
    };

    const responses = (reqRes.responses || []).map(normalizeResponse);

    const participantRows = [];
    const camps = (campRes.campaigns || []).map((c) => {
      if (c.hospitalId && typeof c.hospitalId === 'object') {
        hospMap.set(c.hospitalId._id, c.hospitalId);
      }
      if (c.myParticipation) {
        participantRows.push(c.myParticipation);
      }
      return {
        ...c,
        hospitalId: c.hospitalId?._id || c.hospitalId,
      };
    });

    const historyCamps = (histRes.campaigns || []).map((cp) => {
      const campObj = cp.campaignId;
      if (campObj && typeof campObj === 'object') {
        if (campObj.hospitalId && typeof campObj.hospitalId === 'object') {
          hospMap.set(campObj.hospitalId._id, campObj.hospitalId);
        }
      }
      return {
        ...cp,
        campaignId: campObj?._id || cp.campaignId,
      };
    });

    const cpMap = new Map();
    [...participantRows, ...historyCamps].forEach((cp) => cpMap.set(cp._id, cp));

    const donations = (histRes.donations || []).map((dh) => {
      if (dh.hospitalId && typeof dh.hospitalId === 'object') {
        hospMap.set(dh.hospitalId._id, dh.hospitalId);
      }
      const reqObj = dh.requestId && typeof dh.requestId === 'object' ? dh.requestId : null;
      if (reqObj && !reqMap.has(reqObj._id)) {
        reqMap.set(reqObj._id, {
          ...reqObj,
          hospitalId: dh.hospitalId?._id || dh.hospitalId,
          additionalNotes: reqObj.notes || '',
        });
      }
      return {
        ...dh,
        hospitalId: dh.hospitalId?._id || dh.hospitalId,
        requestId: reqObj?._id || dh.requestId,
      };
    });

    setState((prev) => ({
      ...prev,
      currentUser: profileRes.user,
      currentDonor: normalizeDonorForUi(profileRes.donor, profileRes.user),
      currentHospital: null,
      hospitals: Array.from(hospMap.values()),
      bloodRequests: Array.from(reqMap.values()),
      requestResponses: responses,
      campaigns: camps,
      campaignParticipants: Array.from(cpMap.values()),
      donationHistory: donations,
      notifications: notifRes.notifications || [],
      loading: false,
    }));
  }, []);

  const loadHospitalWorkspace = useCallback(async () => {
    const [overviewRes, reqRes, respRes, campRes, matchRes, notifRes] = await Promise.all([
      apiRequest('/api/hospital/overview'),
      apiRequest('/api/hospital/requests'),
      apiRequest('/api/hospital/responses'),
      apiRequest('/api/hospital/campaigns'),
      (async () => {
        try {
          return await apiRequest('/api/hospital/matching-donors');
        } catch {
          return { donors: [] };
        }
      })(),
      apiRequest('/api/notifications'),
    ]);

    const userMap = new Map();
    const donorMap = new Map();

    (matchRes.donors || []).forEach((d) => {
      const syntheticUserId = `u_${d._id}`;
      userMap.set(syntheticUserId, { _id: syntheticUserId, name: d.name, accountStatus: 'active' });
      donorMap.set(d._id, {
        ...d,
        userId: syntheticUserId,
        location: d.address || '',
        mobileNumber: d.maskedMobile,
        availability: d.availability ? 'Available' : 'Temporarily Unavailable',
      });
    });

    const responses = (respRes.responses || []).map((r) => {
      const dObj = r.donorId;
      if (dObj && typeof dObj === 'object') {
        const uObj = dObj.userId;
        const uId = uObj?._id || `u_${dObj._id}`;
        if (uObj) {
          userMap.set(uId, {
            _id: uId,
            name: uObj.name,
            email: r.donorContact?.authorized ? r.donorContact.email : null,
            accountStatus: 'active',
          });
        }
        donorMap.set(dObj._id, {
          ...dObj,
          userId: uId,
          location: dObj.address || '',
          mobileNumber: r.donorContact?.mobileNumber || 'Protected',
          availability: dObj.availability ? 'Available' : 'Temporarily Unavailable',
        });
      }
      return {
        ...r,
        requestId: r.requestId?._id || r.requestId,
        donorId: dObj?._id || r.donorId,
      };
    });

    const campList = campRes.campaigns || [];
    const participantLists = await Promise.all(
      campList.map(async (c) => {
        try {
          const pRes = await apiRequest(`/api/hospital/campaigns/${c._id}/participants`);
          return pRes.participants || [];
        } catch {
          return [];
        }
      })
    );

    const allParticipants = participantLists.flat().map((cp) => {
      const dObj = cp.donorId;
      if (dObj && typeof dObj === 'object') {
        const uObj = dObj.userId;
        const uId = uObj?._id || `u_${dObj._id}`;
        if (uObj && !userMap.has(uId)) {
          userMap.set(uId, { _id: uId, name: uObj.name, accountStatus: 'active' });
        }
        if (!donorMap.has(dObj._id)) {
          donorMap.set(dObj._id, {
            ...dObj,
            userId: uId,
            location: dObj.address || '',
            availability: dObj.availability ? 'Available' : 'Temporarily Unavailable',
          });
        }
      }
      return {
        ...cp,
        donorId: dObj?._id || cp.donorId,
      };
    });

    const completedDonations = responses
      .filter((r) => r.completionStatus === 'Completed')
      .map((r) => ({ _id: `dh_${r._id}`, requestId: r.requestId, donorId: r.donorId }));

    const normalizedRequests = (reqRes.requests || []).map((r) => ({
      ...r,
      additionalNotes: r.notes || '',
    }));

    setState((prev) => ({
      ...prev,
      currentUser: overviewRes.user,
      currentDonor: null,
      currentHospital: overviewRes.hospital,
      hospitals: [overviewRes.hospital],
      users: Array.from(userMap.values()),
      donors: Array.from(donorMap.values()),
      bloodRequests: normalizedRequests,
      requestResponses: responses,
      campaigns: campList,
      campaignParticipants: allParticipants,
      donationHistory: completedDonations,
      notifications: notifRes.notifications || [],
      loading: false,
    }));
  }, []);

  const loadAdminWorkspace = useCallback(async () => {
    const [overviewRes, donorsRes, hospitalsRes, reqRes, campRes, donationsRes, auditRes, notifRes, adminsRes] =
      await Promise.all([
        apiRequest('/api/admin/overview'),
        apiRequest('/api/admin/donors'),
        apiRequest('/api/admin/hospitals'),
        apiRequest('/api/admin/requests'),
        apiRequest('/api/admin/campaigns'),
        apiRequest('/api/admin/donations'),
        apiRequest('/api/admin/audit-logs'),
        apiRequest('/api/notifications'),
        apiRequest('/api/admin/admins'),
      ]);

    const userMap = new Map();
    const donors = (donorsRes.donors || []).map((d) => {
      const u = d.userId && typeof d.userId === 'object' ? d.userId : null;
      if (u) userMap.set(u._id, u);
      return normalizeDonorForUi({ ...d, userId: u?._id || d.userId }, u);
    });

    const hospitals = (hospitalsRes.hospitals || []).map((h) => {
      if (h.userId && typeof h.userId === 'object') {
        userMap.set(h.userId._id, h.userId);
        return { ...h, userId: h.userId._id };
      }
      return h;
    });

    const bloodRequests = (reqRes.requests || []).map((r) => ({
      ...r,
      hospitalId: r.hospitalId?._id || r.hospitalId,
      additionalNotes: r.notes || '',
    }));

    const campaigns = (campRes.campaigns || []).map((c) => ({
      ...c,
      hospitalId: c.hospitalId?._id || c.hospitalId,
    }));

    const participantLists = await Promise.all(
      campaigns.map(async (c) => {
        try {
          const pRes = await apiRequest(`/api/admin/campaigns/${c._id}/participants`);
          return pRes.participants || [];
        } catch {
          return [];
        }
      })
    );

    const campaignParticipants = participantLists.flat().map((cp) => ({
      ...cp,
      donorId: cp.donorId?._id || cp.donorId,
    }));

    const requestResponses = bloodRequests.flatMap((r) =>
      Array.from({ length: r.acceptedCount || 0 }, (_, idx) => ({
        _id: `adm_resp_${r._id}_${idx}`,
        requestId: r._id,
        responseStatus: 'Accepted',
      }))
    );

    const donations = (donationsRes.donations || []).map((dh) => ({
      ...dh,
      donorId: dh.donorId?._id || dh.donorId,
      hospitalId: dh.hospitalId?._id || dh.hospitalId,
      requestId: dh.requestId?._id || dh.requestId,
    }));

    const auditLogs = (auditRes.auditLogs || []).map((log) => ({
      ...log,
      adminName: log.adminId?.name || 'Administrator',
      targetName: log.targetUserId?.name || 'System Record',
      targetType: log.targetUserId?.role?.toUpperCase() || 'PLATFORM',
      details: log.description,
      timestamp: log.createdAt,
    }));

    setState((prev) => ({
      ...prev,
      users: Array.from(userMap.values()),
      donors,
      hospitals,
      bloodRequests,
      requestResponses,
      campaigns,
      campaignParticipants,
      donationHistory: donations,
      auditLogs,
      admins: adminsRes.admins || [],
      notifications: notifRes.notifications || [],
      adminStats: overviewRes.stats,
      loading: false,
    }));
  }, []);

  const refreshActiveWorkspace = useCallback(
    async (roleOverride) => {
      const role = roleOverride || state.currentUser?.role;
      if (role === 'donor') await loadDonorWorkspace();
      else if (role === 'hospital') await loadHospitalWorkspace();
      else if (role === 'admin') await loadAdminWorkspace();
    },
    [state.currentUser?.role, loadDonorWorkspace, loadHospitalWorkspace, loadAdminWorkspace]
  );

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      await loadPublicOverview();
      const token = getStoredToken();
      if (!token) {
        if (!cancelled) setState((prev) => ({ ...prev, loading: false }));
        return;
      }
      try {
        const me = await apiRequest('/api/auth/me');
        if (cancelled) return;
        setState((prev) => ({
          ...prev,
          currentUser: me.user,
          currentDonor: normalizeDonorForUi(me.donor, me.user),
          currentHospital: me.hospital,
        }));
        await refreshActiveWorkspace(me.user.role);
      } catch {
        setStoredToken(null);
        if (!cancelled) setState((prev) => ({ ...prev, loading: false }));
      }
    }
    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [loadPublicOverview, refreshActiveWorkspace]);

  useEffect(() => {
    const token = getStoredToken();
    const userId = state.currentUser?._id;
    if (!userId || !token) return;

    const socket = io('/', {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socket.on('notification:new', (notif) => {
      setState((prev) => ({
        ...prev,
        notifications: [notif, ...prev.notifications],
      }));
      pushToast(notif.title, notif.message, 'info');
      refreshActiveWorkspace();
    });

    return () => {
      socket.disconnect();
    };
  }, [state.currentUser?._id, pushToast, refreshActiveWorkspace]);

  const login = async (email, password) => {
    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      setStoredToken(data.token);
      setState((prev) => ({
        ...prev,
        currentUser: data.user,
        currentDonor: normalizeDonorForUi(data.donor, data.user),
        currentHospital: data.hospital,
      }));
      await refreshActiveWorkspace(data.user.role);
      pushToast(`Welcome back, ${data.user.name}`, `Signed in as ${data.user.role.toUpperCase()}`, 'success');
      return { ok: true, user: data.user };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const quickDemoLogin = async (demoId) => {
    const creds = DEMO_CREDENTIALS[demoId];
    if (!creds) return { ok: false, error: 'Demo account not configured.' };
    return login(creds.email, creds.password);
  };

  const logout = () => {
    setStoredToken(null);
    setState((prev) => ({ ...EMPTY_STATE, publicStats: prev.publicStats, loading: false }));
    loadPublicOverview();
    pushToast('Signed out', 'Your session has been securely closed.', 'info');
  };

  const registerAdmin = async ({
    fullName,
    email,
    mobileNumber,
    password,
    confirmPassword,
    adminSetupKey,
  }) => {
    try {
      const data = await apiRequest('/api/auth/register/admin', {
        method: 'POST',
        body: {
          fullName,
          email,
          mobileNumber,
          password,
          confirmPassword,
          adminSetupKey,
        },
      });
      setStoredToken(data.token);
      setState((prev) => ({
        ...prev,
        currentUser: data.user,
        currentDonor: null,
        currentHospital: null,
      }));
      await loadAdminWorkspace();
      pushToast('Administrator Provisioned', `Welcome, ${data.user.name}.`, 'success');
      return { ok: true, user: data.user };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const registerDonor = async ({
    fullName,
    email,
    mobileNumber,
    password,
    confirmPassword,
    gender,
    dateOfBirth,
    bloodGroup,
  }) => {
    try {
      const data = await apiRequest('/api/auth/register/donor', {
        method: 'POST',
        body: {
          fullName,
          email,
          mobileNumber,
          password,
          confirmPassword,
          ...(gender ? { gender } : {}),
          ...(dateOfBirth ? { dateOfBirth } : {}),
          ...(bloodGroup ? { bloodGroup } : {}),
        },
      });
      setStoredToken(data.token);
      setState((prev) => ({
        ...prev,
        currentUser: data.user,
        currentDonor: normalizeDonorForUi(data.donor, data.user),
      }));
      await loadDonorWorkspace();
      pushToast('Donor Account Created', 'Complete your profile & upload blood group proof to get verified.', 'success');
      return { ok: true, user: data.user };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const registerHospital = async (payload) => {
    try {
      const formData = new FormData();
      formData.append('hospitalName', payload.hospitalName);
      if (payload.contactPersonName) {
        formData.append('contactPersonName', payload.contactPersonName);
      }
      formData.append('hospitalType', payload.hospitalType);
      formData.append('email', payload.email);
      formData.append('mobileNumber', payload.mobileNumber);
      formData.append('address', payload.address);
      formData.append('city', payload.city);
      formData.append('district', payload.district);
      formData.append('state', payload.stateName);
      formData.append('registrationNumber', payload.registrationNumber);
      if (payload.lng !== undefined && payload.lat !== undefined && payload.lng !== '' && payload.lat !== '') {
        formData.append(
          'location',
          JSON.stringify({ type: 'Point', coordinates: [Number(payload.lng), Number(payload.lat)] })
        );
      }
      formData.append('password', payload.password);
      formData.append('confirmPassword', payload.confirmPassword);
      if (payload.file) {
        formData.append('registrationDocument', payload.file);
      } else if (payload.registrationDocument?.fileName) {
        formData.append('documentName', payload.registrationDocument.fileName);
      }

      const data = await apiRequest('/api/auth/register/hospital', {
        method: 'POST',
        formData,
      });
      setStoredToken(data.token);
      setState((prev) => ({
        ...prev,
        currentUser: data.user,
        currentHospital: data.hospital,
      }));
      await loadHospitalWorkspace();
      pushToast('Hospital Registered', 'Your registration is pending administrator verification.', 'success');
      return { ok: true, user: data.user };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const updateDonorProfile = async (_donorId, updates, newName) => {
    try {
      const formData = new FormData();
      if (newName) formData.append('name', newName);
      if (updates.mobileNumber !== undefined) formData.append('mobileNumber', updates.mobileNumber);
      if (updates.location !== undefined) formData.append('address', updates.location);
      if (updates.city !== undefined) formData.append('city', updates.city);
      if (updates.district !== undefined) formData.append('district', updates.district);
      if (updates.state !== undefined) formData.append('state', updates.state);
      if (updates.bloodGroup !== undefined) formData.append('bloodGroup', updates.bloodGroup);
      if (updates.dateOfBirth !== undefined) formData.append('dateOfBirth', updates.dateOfBirth);
      if (updates.gender !== undefined) formData.append('gender', updates.gender);
      if (updates.lastDonationDate !== undefined) {
        formData.append('lastDonationDate', updates.lastDonationDate);
      }
      if (updates.lng !== undefined && updates.lat !== undefined && updates.lng !== '' && updates.lat !== '') {
        formData.append(
          'location',
          JSON.stringify({ type: 'Point', coordinates: [Number(updates.lng), Number(updates.lat)] })
        );
      }
      if (updates.campaignNotificationsEnabled !== undefined) {
        formData.append('campaignNotificationsEnabled', String(updates.campaignNotificationsEnabled));
      }
      if (updates.emergencyNotificationsEnabled !== undefined) {
        formData.append('emergencyNotificationsEnabled', String(updates.emergencyNotificationsEnabled));
      }
      if (updates.notificationPreferences) {
        formData.append('notificationPreferences', JSON.stringify(updates.notificationPreferences));
      }
      if (updates.verificationDocument?.labName) {
        formData.append('labName', updates.verificationDocument.labName);
      }
      if (updates.verificationDocument?.reportId) {
        formData.append('reportId', updates.verificationDocument.reportId);
      }
      if (updates.file) {
        formData.append('verificationDocument', updates.file);
      }

      await apiRequest('/api/donor/profile', { method: 'PUT', formData });
      await loadDonorWorkspace();
      pushToast('Profile Updated', 'Your donor details and verification status have been saved.', 'success');
    } catch (err) {
      pushToast('Update Failed', err.message, 'error');
    }
  };

  const toggleDonorAvailability = async (_donorId, availability) => {
    try {
      const boolVal =
        typeof availability === 'boolean' ? availability : availability === 'Available';
      await apiRequest('/api/donor/availability', {
        method: 'PATCH',
        body: { availability: boolVal },
      });
      await loadDonorWorkspace();
      pushToast(
        'Availability Updated',
        `Status set to ${boolVal ? 'Available' : 'Temporarily Unavailable'}.`,
        'info'
      );
    } catch (err) {
      pushToast('Error', err.message, 'error');
    }
  };

  const respondToEmergencyRequest = async (responseId, responseStatus, message = '') => {
    try {
      await apiRequest(`/api/donor/requests/${responseId}/respond`, {
        method: 'PATCH',
        body: { responseStatus, message },
      });
      await loadDonorWorkspace();
      pushToast(
        `Request ${responseStatus}`,
        responseStatus === 'Accepted'
          ? 'The hospital has been notified and can now coordinate your donation.'
          : 'The hospital has been notified of your response.',
        responseStatus === 'Accepted' ? 'success' : 'info'
      );
    } catch (err) {
      pushToast('Error', err.message, 'error');
    }
  };

  const registerCampaignInterest = async (campaignId) => {
    try {
      await apiRequest(`/api/donor/campaigns/${campaignId}/interest`, { method: 'POST' });
      await loadDonorWorkspace();
      pushToast('Registered Interest!', 'You will receive reminders before the camp begins.', 'success');
    } catch (err) {
      pushToast('Error', err.message, 'error');
    }
  };

  const cancelCampaignRegistration = async (campaignId) => {
    try {
      await apiRequest(`/api/donor/campaigns/${campaignId}/cancel`, { method: 'POST' });
      await loadDonorWorkspace();
      pushToast('Registration Cancelled', 'Your spot has been released.', 'info');
    } catch (err) {
      pushToast('Error', err.message, 'error');
    }
  };

  const createBloodRequest = async (_hospitalId, payload) => {
    try {
      const data = await apiRequest('/api/hospital/requests', {
        method: 'POST',
        body: {
          ...payload,
          notes: payload.additionalNotes || payload.notes || '',
        },
      });
      await loadHospitalWorkspace();
      pushToast('Emergency Request Created', 'Now select compatible verified donors to notify.', 'success');
      return data.request;
    } catch (err) {
      pushToast('Error', err.message, 'error');
      return null;
    }
  };

  const sendRequestsToDonors = async (requestId, donorIds) => {
    try {
      await apiRequest(`/api/hospital/requests/${requestId}/dispatch`, {
        method: 'POST',
        body: { donorIds },
      });
      await loadHospitalWorkspace();
      pushToast('Requests Dispatched', `Notified ${donorIds.length} verified donor(s).`, 'success');
    } catch (err) {
      pushToast('Error', err.message, 'error');
    }
  };

  const cancelBloodRequest = async (requestId) => {
    try {
      await apiRequest(`/api/hospital/requests/${requestId}/cancel`, { method: 'PATCH' });
      await loadHospitalWorkspace();
      pushToast('Request Cancelled', 'Notified donors of the cancellation.', 'info');
    } catch (err) {
      pushToast('Error', err.message, 'error');
    }
  };

  const confirmDonationCompletion = async (responseId, unitsDonated = 1) => {
    try {
      await apiRequest(`/api/hospital/responses/${responseId}/confirm-donation`, {
        method: 'POST',
        body: { unitsDonated },
      });
      await loadHospitalWorkspace();
      pushToast('Donation Confirmed', 'Official donation record added to LifeLink history.', 'success');
    } catch (err) {
      pushToast('Error', err.message, 'error');
    }
  };

  const createOrUpdateCampaign = async (_hospitalId, payload, editingId = null) => {
    try {
      if (editingId) {
        await apiRequest(`/api/hospital/campaigns/${editingId}`, {
          method: 'PUT',
          body: payload,
        });
        pushToast('Campaign Updated', 'Registered donors have been notified of changes.', 'success');
      } else {
        await apiRequest('/api/hospital/campaigns', {
          method: 'POST',
          body: payload,
        });
        pushToast(
          payload.publishNow ? 'Campaign Published' : 'Campaign Saved as Draft',
          payload.publishNow
            ? 'Eligible nearby donors have been notified in real time.'
            : 'Publish it whenever you are ready.',
          'success'
        );
      }
      await loadHospitalWorkspace();
    } catch (err) {
      pushToast('Error', err.message, 'error');
    }
  };

  const updateCampaignStatus = async (campaignId, newStatus, reason = '') => {
    try {
      if (state.currentUser?.role === 'admin' && newStatus === 'Cancelled') {
        await apiRequest(`/api/admin/campaigns/${campaignId}/cancel`, {
          method: 'PATCH',
          body: { reason },
        });
        await loadAdminWorkspace();
      } else {
        await apiRequest(`/api/hospital/campaigns/${campaignId}/status`, {
          method: 'PATCH',
          body: { campaignStatus: newStatus },
        });
        await loadHospitalWorkspace();
      }
      pushToast(`Campaign ${newStatus}`, `Status updated to ${newStatus}.`, newStatus === 'Cancelled' ? 'info' : 'success');
    } catch (err) {
      pushToast('Error', err.message, 'error');
    }
  };

  const updateParticipantAttendance = async (participantId, attendanceStatus, campaignId) => {
    try {
      const targetCampId =
        campaignId ||
        state.campaignParticipants.find((cp) => cp._id === participantId)?.campaignId;
      await apiRequest(`/api/hospital/campaigns/${targetCampId}/participants/${participantId}`, {
        method: 'PATCH',
        body: { attendanceStatus },
      });
      await loadHospitalWorkspace();
      pushToast('Attendance Recorded', `Marked participant as ${attendanceStatus}.`, 'success');
    } catch (err) {
      pushToast('Error', err.message, 'error');
    }
  };

  const reviewDonorVerification = async (donorId, verificationStatus, notes = '') => {
    try {
      await apiRequest(`/api/admin/donors/${donorId}/verify`, {
        method: 'PATCH',
        body: { verificationStatus, notes },
      });
      await loadAdminWorkspace();
      pushToast(`Donor ${verificationStatus}`, 'Verification status updated and donor notified.', 'success');
    } catch (err) {
      pushToast('Error', err.message, 'error');
    }
  };

  const reviewHospitalVerification = async (hospitalId, verificationStatus, notes = '') => {
    try {
      await apiRequest(`/api/admin/hospitals/${hospitalId}/verify`, {
        method: 'PATCH',
        body: { verificationStatus, notes },
      });
      await loadAdminWorkspace();
      pushToast(`Hospital ${verificationStatus}`, 'Hospital verification updated.', 'success');
    } catch (err) {
      pushToast('Error', err.message, 'error');
    }
  };

  const toggleAccountStatus = async (userId) => {
    try {
      await apiRequest(`/api/admin/users/${userId}/status`, { method: 'PATCH' });
      await loadAdminWorkspace();
      pushToast('Account Status Updated', 'Administrative audit log recorded.', 'info');
    } catch (err) {
      pushToast('Error', err.message, 'error');
    }
  };

  const createAdminAccount = async (payload) => {
    try {
      const data = await apiRequest('/api/admin/admins', {
        method: 'POST',
        body: payload,
      });
      await loadAdminWorkspace();
      pushToast('Administrator Added', `${data.admin.name} can now sign in to the Admin Portal.`, 'success');
      return { ok: true, admin: data.admin };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const markNotificationRead = async (notifId) => {
    try {
      await apiRequest(`/api/notifications/${notifId}/read`, { method: 'PATCH' });
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n._id === notifId ? { ...n, isRead: true } : n)),
      }));
    } catch {
      // Ignore
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => ({ ...n, isRead: true })),
      }));
    } catch {
      // Ignore
    }
  };

  const resetDemoData = () => {
    refreshActiveWorkspace();
    pushToast('Workspace Synced', 'Refreshed latest live data from MongoDB.', 'info');
  };

  return (
    <LifeLinkContext.Provider
      value={{
        ...state,
        toasts,
        dismissToast,
        pushToast,
        login,
        quickDemoLogin,
        logout,
        registerAdmin,
        registerDonor,
        registerHospital,
        updateDonorProfile,
        toggleDonorAvailability,
        respondToEmergencyRequest,
        registerCampaignInterest,
        cancelCampaignRegistration,
        createBloodRequest,
        sendRequestsToDonors,
        cancelBloodRequest,
        confirmDonationCompletion,
        createOrUpdateCampaign,
        updateCampaignStatus,
        updateParticipantAttendance,
        reviewDonorVerification,
        reviewHospitalVerification,
        toggleAccountStatus,
        createAdminAccount,
        markNotificationRead,
        markAllNotificationsRead,
        resetDemoData,
      }}
    >
      {children}
    </LifeLinkContext.Provider>
  );
}

export function useLifeLink() {
  const ctx = useContext(LifeLinkContext);
  if (!ctx) throw new Error('useLifeLink must be used within LifeLinkProvider');
  return ctx;
}
