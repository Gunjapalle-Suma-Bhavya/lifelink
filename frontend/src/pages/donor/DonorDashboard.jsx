import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Droplets,
  FileCheck2,
  History,
  LayoutDashboard,
  MapPin,
  Search,
  ShieldCheck,
  Upload,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { DashboardLayout } from '../../components/common/DashboardLayout';
import { BloodGroupBadge, StatusBadge } from '../../components/common/Badge';
import { useLifeLink } from '../../context/LifeLinkContext';
import { BLOOD_GROUPS } from '../../data/mockData';
import {
  calculateDistanceKm,
  formatDate,
  formatDateTime,
  formatTime12h,
  validateDocumentFile,
} from '../../utils/helpers';

function toDateInputValue(val) {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
}

export function DonorDashboard() {
  const {
    currentUser,
    currentDonor,
    hospitals,
    bloodRequests,
    requestResponses,
    campaigns,
    campaignParticipants,
    notifications,
    donationHistory,
    updateDonorProfile,
    toggleDonorAvailability,
    respondToEmergencyRequest,
    registerCampaignInterest,
    cancelCampaignRegistration,
    markNotificationRead,
    markAllNotificationsRead,
    pushToast,
  } = useLifeLink();

  const [activeTab, setActiveTab] = useState('overview');
  const [campSearch, setCampSearch] = useState('');
  const [historyFilter, setHistoryFilter] = useState('all');
  const [responseMessages, setResponseMessages] = useState({});

  const [profileDraft, setProfileDraft] = useState(null);
  const [pendingDoc, setPendingDoc] = useState(null);
  const [pendingFile, setPendingFile] = useState(null);

  const baseProfile = useMemo(() => {
    const coords = currentDonor?.geoLocation?.coordinates || [77.5946, 12.9716];
    return {
      name: currentUser?.name || '',
      mobileNumber: currentDonor?.mobileNumber || currentUser?.mobileNumber || '',
      gender: currentDonor?.gender || '',
      dateOfBirth: toDateInputValue(currentDonor?.dateOfBirth),
      lastDonationDate: toDateInputValue(currentDonor?.lastDonationDate),
      location: currentDonor?.location || currentDonor?.address || '',
      city: currentDonor?.city || '',
      district: currentDonor?.district || '',
      state: currentDonor?.state || '',
      lng: coords[0] !== undefined ? String(coords[0]) : '',
      lat: coords[1] !== undefined ? String(coords[1]) : '',
      bloodGroup: currentDonor?.bloodGroup || '',
      labName: currentDonor?.verificationDocument?.labName || '',
      reportId: currentDonor?.verificationDocument?.reportId || '',
      emergencyNotificationsEnabled: currentDonor?.emergencyNotificationsEnabled ?? true,
      campaignNotificationsEnabled: currentDonor?.campaignNotificationsEnabled ?? true,
    };
  }, [currentDonor, currentUser]);

  const profileForm = profileDraft ?? baseProfile;
  const setProfileForm = (next) =>
    setProfileDraft((prev) => (typeof next === 'function' ? next(prev ?? baseProfile) : next));

  const myResponses = useMemo(
    () => requestResponses.filter((r) => r.donorId === currentDonor?._id),
    [requestResponses, currentDonor]
  );

  const pendingRequests = myResponses.filter((r) => {
    const req = bloodRequests.find((br) => br._id === r.requestId);
    return (
      r.responseStatus === 'Pending' &&
      ['Open', 'Partially Fulfilled'].includes(req?.requestStatus)
    );
  });

  const myNotifications = useMemo(
    () => notifications.filter((n) => n.recipientId === currentUser?._id),
    [notifications, currentUser]
  );

  const unreadCount = myNotifications.filter((n) => !n.isRead).length;

  const myDonations = useMemo(
    () => donationHistory.filter((dh) => dh.donorId === currentDonor?._id),
    [donationHistory, currentDonor]
  );

  const myCampaignEntries = useMemo(
    () => campaignParticipants.filter((cp) => cp.donorId === currentDonor?._id),
    [campaignParticipants, currentDonor]
  );

  const publishedCamps = useMemo(() => {
    const q = campSearch.trim().toLowerCase();
    return campaigns
      .filter((c) => c.campaignStatus === 'Published')
      .map((c) => ({
        ...c,
        distanceKm:
          c.distanceKm ??
          calculateDistanceKm(currentDonor?.geoLocation, c.location),
        hospital: hospitals.find((h) => h._id === c.hospitalId),
        interestedCount:
          c.interestedCount ??
          campaignParticipants.filter(
            (cp) => cp.campaignId === c._id && cp.participationStatus === 'Interested'
          ).length,
        myParticipation:
          c.myParticipation ?? myCampaignEntries.find((cp) => cp.campaignId === c._id),
      }))
      .filter(
        (c) =>
          !q ||
          c.campaignName.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q) ||
          c.district.toLowerCase().includes(q) ||
          c.venue.toLowerCase().includes(q)
      )
      .sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
  }, [campaigns, campSearch, currentDonor, hospitals, campaignParticipants, myCampaignEntries]);

  if (!currentDonor) return null;

  const navItems = [
    { id: 'overview', label: 'Profile Overview', icon: LayoutDashboard },
    { id: 'requests', label: 'Emergency Requests', icon: Activity, badge: pendingRequests.length },
    { id: 'camps', label: 'Nearby Blood Camps', icon: Calendar },
    { id: 'donations', label: 'Completed Donations', icon: Award, badge: myDonations.length },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { id: 'history', label: 'All History', icon: History },
  ];

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      pushToast('GPS Unavailable', 'Browser geolocation is not supported.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setProfileForm((prev) => ({
          ...prev,
          lat: pos.coords.latitude.toFixed(4),
          lng: pos.coords.longitude.toFixed(4),
        }));
        pushToast('Coordinates Updated', 'Save profile to update GeoJSON location.', 'success');
      },
      () => pushToast('Location Denied', 'You can enter latitude/longitude manually.', 'info')
    );
  };

  const handleDocUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validation = validateDocumentFile(file);
    if (!validation.valid) {
      pushToast('Invalid Document', validation.error, 'error');
      return;
    }
    setPendingFile(file);
    setPendingDoc({
      ...validation.meta,
      labName: profileForm.labName || 'Certified Diagnostic Center',
      reportId: profileForm.reportId || `LAB-${Math.floor(10000 + Math.random() * 90000)}`,
    });
    pushToast('Document Ready', `${file.name} validated. Save profile to submit for verification.`, 'info');
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (!profileForm.bloodGroup) {
      pushToast('Blood Group Required', 'Please select your blood group before saving.', 'error');
      return;
    }
    await updateDonorProfile(
      currentDonor._id,
      {
        mobileNumber: profileForm.mobileNumber,
        gender: profileForm.gender,
        dateOfBirth: profileForm.dateOfBirth,
        lastDonationDate: profileForm.lastDonationDate,
        location: profileForm.location,
        city: profileForm.city,
        district: profileForm.district,
        state: profileForm.state,
        lat: profileForm.lat,
        lng: profileForm.lng,
        bloodGroup: profileForm.bloodGroup,
        emergencyNotificationsEnabled: profileForm.emergencyNotificationsEnabled,
        campaignNotificationsEnabled: profileForm.campaignNotificationsEnabled,
        ...(pendingDoc ? { verificationDocument: pendingDoc } : {}),
        ...(pendingFile ? { file: pendingFile } : {}),
      },
      profileForm.name
    );
    setPendingDoc(null);
    setPendingFile(null);
    setProfileDraft(null);
  };

  const headerAvailabilityToggle = (
    <button
      type="button"
      onClick={() =>
        toggleDonorAvailability(
          currentDonor._id,
          currentDonor.availability === 'Available' ? 'Temporarily Unavailable' : 'Available'
        )
      }
      className={`hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
        currentDonor.availability === 'Available'
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
          : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
      }`}
    >
      <span
        className={`w-2 h-2 rounded-full ${
          currentDonor.availability === 'Available' ? 'bg-emerald-500' : 'bg-amber-500'
        }`}
      />
      {currentDonor.availability}
    </button>
  );

  return (
    <DashboardLayout
      roleLabel="Donor Portal"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onViewNotifications={() => setActiveTab('notifications')}
      headerExtra={headerAvailabilityToggle}
    >
      {currentDonor.verificationStatus !== 'Verified' && (
        <div
          className={`mb-6 rounded-2xl p-4 border flex flex-wrap items-center justify-between gap-3 ${
            currentDonor.verificationStatus === 'Rejected'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold">
                Blood Group Verification Status: {currentDonor.verificationStatus}
              </p>
              <p className="text-xs opacity-90 mt-0.5">
                {currentDonor.verificationStatus === 'Rejected'
                  ? `Reason: ${currentDonor.verificationNotes || 'Please upload a clearer lab report.'}`
                  : 'Only verified donors are included in eligible hospital emergency searches. Upload your blood test report below.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="px-3.5 py-1.5 rounded-xl bg-white border border-current/20 text-xs font-semibold"
          >
            Update Proof
          </button>
        </div>
      )}

      {/* TAB 1: PROFILE OVERVIEW & VERIFICATION */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-[#E7E4DC] p-5 flex items-center justify-between">
              <div>
                <p className="text-xs text-[#525866]">Blood Group</p>
                <p className="font-display text-2xl font-extrabold text-[#EE4B56] mt-1">
                  {currentDonor.bloodGroup || 'Unset'}
                </p>
              </div>
              <BloodGroupBadge group={currentDonor.bloodGroup || '?'} size="lg" />
            </div>

            <div className="bg-white rounded-2xl border border-[#E7E4DC] p-5">
              <p className="text-xs text-[#525866]">Verification Status</p>
              <div className="mt-2">
                <StatusBadge status={currentDonor.verificationStatus} dot />
              </div>
              <p className="text-[11px] text-[#868C98] mt-2 truncate">
                {currentDonor.verificationDocument
                  ? currentDonor.verificationDocument.fileName
                  : 'No document uploaded'}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-[#E7E4DC] p-5">
              <p className="text-xs text-[#525866]">Pending Requests</p>
              <p className="font-display text-2xl font-extrabold text-[#15171A] mt-1">
                {pendingRequests.length}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('requests')}
                className="text-[11px] font-semibold text-[#EE4B56] mt-1 hover:underline"
              >
                View emergency requests →
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-[#E7E4DC] p-5">
              <p className="text-xs text-[#525866]">Completed Donations</p>
              <p className="font-display text-2xl font-extrabold text-[#15171A] mt-1">
                {myDonations.length}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('donations')}
                className="text-[11px] font-semibold text-emerald-700 mt-1 hover:underline"
              >
                {currentDonor.lastDonationDate
                  ? `Last: ${formatDate(currentDonor.lastDonationDate)} · View all →`
                  : 'View completed donations →'}
              </button>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleProfileSave}
              className="lg:col-span-8 bg-white rounded-3xl border border-[#E7E4DC] p-6 sm:p-7 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EFECE6]">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#15171A]">
                    Donor Profile &amp; Blood Group Verification
                  </h2>
                  <p className="text-xs text-[#525866]">
                    Keep your personal info, blood group, GPS location, and lab report up to date.
                  </p>
                </div>
                <StatusBadge status={currentDonor.verificationStatus} dot />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                    Donor Name
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.name}
                    onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={profileForm.mobileNumber}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, mobileNumber: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                    Blood Group
                  </label>
                  <select
                    value={profileForm.bloodGroup}
                    onChange={(e) => setProfileForm({ ...profileForm, bloodGroup: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm bg-white focus:outline-none focus:border-[#EE4B56]"
                  >
                    <option value="">Select</option>
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                    Gender
                  </label>
                  <select
                    value={profileForm.gender}
                    onChange={(e) => setProfileForm({ ...profileForm, gender: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm bg-white focus:outline-none focus:border-[#EE4B56]"
                  >
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={profileForm.dateOfBirth}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, dateOfBirth: e.target.value })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                    Last Donation Date
                  </label>
                  <input
                    type="date"
                    value={profileForm.lastDonationDate}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, lastDonationDate: e.target.value })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                  Current Street / Area Address
                </label>
                <input
                  type="text"
                  required
                  value={profileForm.location}
                  onChange={(e) => setProfileForm({ ...profileForm, location: e.target.value })}
                  placeholder="Indiranagar, 100 Feet Road"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
                />
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#525866] mb-1.5">City</label>
                  <input
                    type="text"
                    required
                    value={profileForm.city}
                    onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                    District
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.district}
                    onChange={(e) => setProfileForm({ ...profileForm, district: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#525866] mb-1.5">State</label>
                  <input
                    type="text"
                    required
                    value={profileForm.state}
                    onChange={(e) => setProfileForm({ ...profileForm, state: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                    Latitude (GeoJSON)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={profileForm.lat}
                    onChange={(e) => setProfileForm({ ...profileForm, lat: e.target.value })}
                    placeholder="12.9784"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                    Longitude (GeoJSON)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={profileForm.lng}
                    onChange={(e) => setProfileForm({ ...profileForm, lng: e.target.value })}
                    placeholder="77.6408"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleCaptureGps}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] bg-[#FAF9F6] hover:border-[#EE4B56] text-xs font-semibold text-[#15171A]"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#EE4B56]" /> Use Current GPS
                </button>
              </div>

              {/* Blood Group Proof Upload */}
              <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#E7E4DC] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#15171A] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#EE4B56]" />
                    Blood Group Verification Document
                  </span>
                  <span className="text-[11px] text-[#868C98]">Admin-only encrypted access</span>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={profileForm.labName}
                    onChange={(e) => setProfileForm({ ...profileForm, labName: e.target.value })}
                    placeholder="Diagnostic Lab Name (optional)"
                    className="px-3 py-2 rounded-xl border border-[#E2DFD7] bg-white text-xs focus:outline-none focus:border-[#EE4B56]"
                  />
                  <input
                    type="text"
                    value={profileForm.reportId}
                    onChange={(e) => setProfileForm({ ...profileForm, reportId: e.target.value })}
                    placeholder="Report Reference ID (optional)"
                    className="px-3 py-2 rounded-xl border border-[#E2DFD7] bg-white text-xs focus:outline-none focus:border-[#EE4B56]"
                  />
                </div>

                <label className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-dashed border-[#D5D1C8] bg-white hover:border-[#EE4B56] cursor-pointer text-xs">
                  <span className="flex items-center gap-2 truncate text-[#525866]">
                    {pendingDoc || currentDonor.verificationDocument?.fileName ? (
                      <>
                        <FileCheck2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="font-semibold text-[#15171A] truncate">
                          {(pendingDoc || currentDonor.verificationDocument).fileName}
                        </span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 text-[#EE4B56] shrink-0" />
                        <span>Upload blood test report (PDF, JPG, PNG · max 5MB)</span>
                      </>
                    )}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#F4F2EC] text-[#15171A] font-semibold shrink-0">
                    Choose File
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp"
                    onChange={handleDocUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] text-white text-sm font-semibold shadow-sm transition-colors"
                >
                  Save Profile &amp; Preferences
                </button>
              </div>
            </form>

            {/* Availability & Notification Preferences */}
            <div className="lg:col-span-4 space-y-6">
              <div className="bg-white rounded-3xl border border-[#E7E4DC] p-6 space-y-4">
                <h3 className="font-display text-base font-bold text-[#15171A]">
                  Availability Management
                </h3>
                <p className="text-xs text-[#525866]">
                  Control whether verified hospitals can discover you for emergency blood requests.
                </p>

                <div className="space-y-2.5">
                  {['Available', 'Temporarily Unavailable'].map((status) => {
                    const selected = currentDonor.availability === status;
                    return (
                      <button
                        key={status}
                        type="button"
                        onClick={() => toggleDonorAvailability(currentDonor._id, status)}
                        className={`w-full flex items-center justify-between p-3.5 rounded-2xl border text-left transition-all ${
                          selected
                            ? 'border-[#EE4B56] bg-[#FFF8F8]'
                            : 'border-[#E7E4DC] hover:bg-[#FAF9F6]'
                        }`}
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#15171A]">{status}</p>
                          <p className="text-[11px] text-[#525866]">
                            {status === 'Available'
                              ? 'Included in verified donor matching'
                              : 'Paused from emergency request discovery'}
                          </p>
                        </div>
                        <span
                          className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                            selected ? 'border-[#EE4B56]' : 'border-[#D5D1C8]'
                          }`}
                        >
                          {selected && <span className="w-2 h-2 rounded-full bg-[#EE4B56]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-[#E7E4DC] p-6 space-y-3">
                <h3 className="font-display text-base font-bold text-[#15171A]">
                  Notification Preferences
                </h3>
                <label className="flex items-center justify-between py-2 text-xs font-medium text-[#15171A] cursor-pointer">
                  <span>Emergency blood requests</span>
                  <input
                    type="checkbox"
                    checked={Boolean(profileForm.emergencyNotificationsEnabled)}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        emergencyNotificationsEnabled: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-[#EE4B56] rounded"
                  />
                </label>
                <label className="flex items-center justify-between py-2 text-xs font-medium text-[#15171A] cursor-pointer">
                  <span>Campaign announcements &amp; updates</span>
                  <input
                    type="checkbox"
                    checked={Boolean(profileForm.campaignNotificationsEnabled)}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        campaignNotificationsEnabled: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-[#EE4B56] rounded"
                  />
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: EMERGENCY REQUESTS */}
      {activeTab === 'requests' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[#15171A]">
                Emergency Blood Requests
              </h2>
              <p className="text-xs text-[#525866]">
                Individual blood donation requests sent to you by verified hospitals.
              </p>
            </div>
          </div>

          {myResponses.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#E7E4DC] p-12 text-center">
              <Droplets className="w-10 h-10 text-[#EE4B56] mx-auto mb-3 opacity-80" />
              <p className="font-display font-bold text-[#15171A]">No emergency requests yet</p>
              <p className="text-xs text-[#525866] mt-1">
                Ensure your verification status is Verified and availability is set to Available.
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {myResponses.map((resp) => {
                const req = bloodRequests.find((r) => r._id === resp.requestId);
                const hosp = hospitals.find((h) => h._id === req?.hospitalId);
                if (!req || !hosp) return null;
                const isCancelled = req.requestStatus === 'Cancelled';
                const canRespond = resp.responseStatus === 'Pending' && !isCancelled;
                const canWithdraw =
                  resp.responseStatus === 'Accepted' &&
                  resp.completionStatus !== 'Completed' &&
                  !isCancelled;

                return (
                  <div
                    key={resp._id}
                    className="bg-white rounded-3xl border border-[#E7E4DC] p-6 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <BloodGroupBadge group={req.bloodGroup} size="lg" />
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-base font-bold text-[#15171A]">
                                {hosp.hospitalName}
                              </h3>
                              <StatusBadge status={hosp.hospitalType} />
                            </div>
                            <p className="text-xs text-[#525866] flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3.5 h-3.5 text-[#EE4B56]" />
                              {hosp.address}, {hosp.city}
                            </p>
                          </div>
                        </div>
                        <StatusBadge status={isCancelled ? 'Cancelled' : req.urgency} dot />
                      </div>

                      <div className="grid grid-cols-3 gap-3 p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#EFECE6] text-xs">
                        <div>
                          <span className="text-[#868C98] block">Units</span>
                          <span className="font-bold text-[#15171A]">{req.unitsRequired} Unit(s)</span>
                        </div>
                        <div>
                          <span className="text-[#868C98] block">Required Date</span>
                          <span className="font-bold text-[#15171A]">
                            {formatDate(req.requiredDate)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#868C98] block">Department</span>
                          <span className="font-bold text-[#15171A] truncate block">
                            {req.department}
                          </span>
                        </div>
                      </div>

                      {req.patientReference && (
                        <p className="text-[11px] font-medium text-[#525866]">
                          Ref: <span className="font-mono text-[#15171A]">{req.patientReference}</span>
                        </p>
                      )}

                      {(req.notes || req.additionalNotes) && (
                        <p className="text-xs text-[#525866] leading-relaxed">
                          {req.notes || req.additionalNotes}
                        </p>
                      )}

                      {canRespond && (
                        <input
                          type="text"
                          value={responseMessages[resp._id] || ''}
                          onChange={(e) =>
                            setResponseMessages({ ...responseMessages, [resp._id]: e.target.value })
                          }
                          placeholder="Optional message to hospital (e.g. Can arrive in 45 mins)"
                          className="w-full px-3.5 py-2 rounded-xl border border-[#E2DFD7] text-xs focus:outline-none focus:border-[#EE4B56]"
                        />
                      )}
                      {resp.message && !canRespond && (
                        <p className="text-xs text-[#525866] italic">Your note: “{resp.message}”</p>
                      )}
                    </div>

                    <div className="pt-4 border-t border-[#EFECE6] flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-[#868C98]">Response:</span>
                        <StatusBadge status={resp.responseStatus} />
                        {resp.completionStatus === 'Completed' && (
                          <StatusBadge status="Completed" />
                        )}
                      </div>

                      {canRespond && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              respondToEmergencyRequest(
                                resp._id,
                                'Rejected',
                                responseMessages[resp._id] || ''
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2DFD7] hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-xs font-semibold transition-colors"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              respondToEmergencyRequest(
                                resp._id,
                                'Accepted',
                                responseMessages[resp._id] || ''
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] text-white text-xs font-semibold shadow-sm transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Accept Request
                          </button>
                        </div>
                      )}

                      {canWithdraw && (
                        <button
                          type="button"
                          onClick={() => respondToEmergencyRequest(resp._id, 'Withdrawn')}
                          className="px-3.5 py-1.5 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
                        >
                          Withdraw Acceptance
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: NEARBY BLOOD DONATION CAMPS */}
      {activeTab === 'camps' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold text-[#15171A]">
                Nearby Blood Donation Camps
              </h2>
              <p className="text-xs text-[#525866]">
                Discover upcoming camps near {currentDonor.city}. Note: Registering interest does not
                guarantee medical eligibility or actual donation.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#868C98] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={campSearch}
                onChange={(e) => setCampSearch(e.target.value)}
                placeholder="Search city, district, or venue..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E2DFD7] text-xs focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
          </div>

          {publishedCamps.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#E7E4DC] p-12 text-center text-sm text-[#525866]">
              No upcoming campaigns match your search criteria.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-5">
              {publishedCamps.map((camp) => {
                const isInterested = camp.myParticipation?.participationStatus === 'Interested';
                const isFull =
                  camp.registrationLimit && camp.interestedCount >= camp.registrationLimit;

                return (
                  <div
                    key={camp._id}
                    className="bg-white rounded-3xl border border-[#E7E4DC] p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge status={camp.hospital?.hospitalType || 'Hospital'} />
                            {camp.distanceKm !== null && (
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F4F2EC] text-[#15171A]">
                                {camp.distanceKm} km away
                              </span>
                            )}
                          </div>
                          <h3 className="font-display text-lg font-bold text-[#15171A] mt-2">
                            {camp.campaignName}
                          </h3>
                          <p className="text-xs font-semibold text-[#EE4B56]">
                            Organized by {camp.hospital?.hospitalName}
                          </p>
                        </div>
                        {isInterested && <StatusBadge status="Interested" dot />}
                      </div>

                      <p className="text-xs text-[#525866] leading-relaxed">{camp.description}</p>

                      <div className="grid grid-cols-2 gap-2.5 p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#EFECE6] text-xs">
                        <div className="flex items-start gap-2">
                          <Calendar className="w-3.5 h-3.5 text-[#EE4B56] mt-0.5 shrink-0" />
                          <div>
                            <span className="font-semibold text-[#15171A] block">
                              {formatDate(camp.campaignDate)}
                            </span>
                            <span className="text-[#525866]">
                              {formatTime12h(camp.startTime)} – {formatTime12h(camp.endTime)}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-start gap-2">
                          <MapPin className="w-3.5 h-3.5 text-[#EE4B56] mt-0.5 shrink-0" />
                          <div>
                            <span className="font-semibold text-[#15171A] block">{camp.venue}</span>
                            <span className="text-[#525866]">
                              {camp.city}, {camp.district}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#EFECE6] flex items-center justify-between gap-3">
                      <span className="text-xs text-[#525866]">
                        <strong className="text-[#15171A]">{camp.interestedCount}</strong>
                        {camp.registrationLimit ? ` / ${camp.registrationLimit}` : ''} interested
                      </span>

                      {isInterested ? (
                        <button
                          type="button"
                          onClick={() => cancelCampaignRegistration(camp._id, currentDonor._id)}
                          className="px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors"
                        >
                          Cancel Registration
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isFull}
                          onClick={() => registerCampaignInterest(camp._id, currentDonor._id)}
                          className="px-4 py-2 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition-colors"
                        >
                          {isFull ? 'Registration Full' : "I'm Interested"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3.5: COMPLETED DONATIONS */}
      {activeTab === 'donations' && (
        <div className="bg-white rounded-3xl border border-[#E7E4DC] overflow-hidden">
          <div className="px-6 py-5 border-b border-[#EFECE6] bg-[#FAF9F6] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#15171A]">
                Completed Donations ({myDonations.length})
              </h2>
              <p className="text-xs text-[#525866]">
                Donations confirmed as completed by hospitals appear here automatically.
              </p>
            </div>
            <StatusBadge status="Confirmed" dot />
          </div>

          {myDonations.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <Award className="w-10 h-10 text-emerald-600 mx-auto opacity-75" />
              <p className="font-display font-bold text-[#15171A]">No completed donations yet</p>
              <p className="text-xs text-[#525866]">
                Once you accept a hospital request and the hospital confirms completion, your
                official donation record will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EFECE6]">
              {myDonations.map((dh) => {
                const hosp = hospitals.find((h) => h._id === dh.hospitalId);
                const req = bloodRequests.find((r) => r._id === dh.requestId);
                return (
                  <div
                    key={dh._id}
                    className="px-6 py-5 flex flex-wrap items-center justify-between gap-4 hover:bg-[#FAF9F6]"
                  >
                    <div className="flex items-center gap-3.5">
                      <BloodGroupBadge group={req?.bloodGroup || currentDonor.bloodGroup} size="lg" />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-[#15171A]">
                            {hosp?.hospitalName || 'Verified Hospital'}
                          </p>
                          {hosp?.hospitalType && <StatusBadge status={hosp.hospitalType} />}
                        </div>
                        <p className="text-xs text-[#525866] mt-0.5">
                          {req?.department ? `${req.department} · ` : ''}
                          Donated <strong className="text-[#15171A]">{dh.unitsDonated} unit(s)</strong>{' '}
                          on {formatDate(dh.donationDate)}
                        </p>
                        {dh.confirmedBy?.name && (
                          <p className="text-[11px] text-[#868C98] mt-0.5">
                            Confirmed by {dh.confirmedBy.name} · {formatDateTime(dh.confirmedAt)}
                          </p>
                        )}
                      </div>
                    </div>
                    <StatusBadge status={dh.confirmationStatus} dot />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <div className="bg-white rounded-3xl border border-[#E7E4DC] overflow-hidden">
          <div className="px-6 py-5 border-b border-[#EFECE6] flex items-center justify-between bg-[#FAF9F6]">
            <div>
              <h2 className="font-display text-lg font-bold text-[#15171A]">Notifications</h2>
              <p className="text-xs text-[#525866]">
                Emergency requests, camp announcements, updates, cancellations &amp; confirmations.
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllNotificationsRead(currentUser._id)}
                className="px-3.5 py-2 rounded-xl bg-white border border-[#E2DFD7] text-xs font-semibold text-[#15171A] hover:border-[#EE4B56]"
              >
                Mark all as read
              </button>
            )}
          </div>

          <div className="divide-y divide-[#EFECE6]">
            {myNotifications.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#868C98]">No notifications yet.</div>
            ) : (
              myNotifications.map((n) => (
                <div
                  key={n._id}
                  onClick={() => markNotificationRead(n._id)}
                  className={`px-6 py-4 flex items-start justify-between gap-4 cursor-pointer hover:bg-[#FAF9F6] transition-colors ${
                    !n.isRead ? 'bg-[#FFF8F8]' : ''
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#EE4B56]">
                        {n.notificationType}
                      </span>
                      {!n.isRead && <span className="w-2 h-2 rounded-full bg-[#EE4B56]" />}
                    </div>
                    <p className="text-sm font-bold text-[#15171A]">{n.title}</p>
                    <p className="text-xs text-[#525866]">{n.message}</p>
                  </div>
                  <span className="text-[11px] text-[#868C98] shrink-0">
                    {formatDateTime(n.createdAt)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: HISTORY */}
      {activeTab === 'history' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[#15171A]">
                Requests, Donations &amp; Campaign History
              </h2>
              <p className="text-xs text-[#525866]">
                Complete audit trail of requests received, completed donations, and camp registrations.
              </p>
            </div>
            <div className="inline-flex p-1 rounded-xl bg-white border border-[#E7E4DC]">
              {[
                { id: 'all', label: 'All' },
                { id: 'Accepted', label: 'Accepted' },
                { id: 'Rejected', label: 'Rejected' },
                { id: 'donations', label: 'Completed Donations' },
                { id: 'camps', label: 'Camps' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setHistoryFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    historyFilter === f.id
                      ? 'bg-[#EE4B56] text-white'
                      : 'text-[#525866] hover:text-[#15171A]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {(historyFilter === 'all' || historyFilter === 'donations') && (
            <div className="bg-white rounded-3xl border border-[#E7E4DC] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#EFECE6] bg-[#FAF9F6] flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-emerald-600" />
                <h3 className="font-display text-sm font-bold text-[#15171A]">
                  Official Hospital-Confirmed Donations ({myDonations.length})
                </h3>
              </div>
              {myDonations.length === 0 ? (
                <p className="p-6 text-xs text-[#868C98]">No completed donations recorded yet.</p>
              ) : (
                <div className="divide-y divide-[#EFECE6]">
                  {myDonations.map((dh) => {
                    const hosp = hospitals.find((h) => h._id === dh.hospitalId);
                    const req = bloodRequests.find((r) => r._id === dh.requestId);
                    return (
                      <div key={dh._id} className="px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <BloodGroupBadge group={req?.bloodGroup || currentDonor.bloodGroup} />
                          <div>
                            <p className="text-sm font-bold text-[#15171A]">{hosp?.hospitalName}</p>
                            <p className="text-xs text-[#525866]">
                              {req?.department ? `${req.department} · ` : ''}
                              Donated {dh.unitsDonated} unit(s) on {formatDate(dh.donationDate)}
                            </p>
                          </div>
                        </div>
                        <StatusBadge status={dh.confirmationStatus} dot />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {(historyFilter === 'all' || historyFilter === 'Accepted' || historyFilter === 'Rejected') && (
            <div className="bg-white rounded-3xl border border-[#E7E4DC] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#EFECE6] bg-[#FAF9F6] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#EE4B56]" />
                <h3 className="font-display text-sm font-bold text-[#15171A]">
                  Emergency Request History
                </h3>
              </div>
              <div className="divide-y divide-[#EFECE6]">
                {myResponses
                  .filter((r) => historyFilter === 'all' || r.responseStatus === historyFilter)
                  .map((resp) => {
                    const req = bloodRequests.find((r) => r._id === resp.requestId);
                    const hosp = hospitals.find((h) => h._id === req?.hospitalId);
                    return (
                      <div key={resp._id} className="px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <BloodGroupBadge group={req?.bloodGroup} />
                          <div>
                            <p className="text-sm font-bold text-[#15171A]">{hosp?.hospitalName}</p>
                            <p className="text-xs text-[#525866]">
                              {req?.department} · Required {formatDate(req?.requiredDate)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={resp.responseStatus} />
                          {resp.completionStatus === 'Completed' && <StatusBadge status="Completed" />}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {(historyFilter === 'all' || historyFilter === 'camps') && (
            <div className="bg-white rounded-3xl border border-[#E7E4DC] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#EFECE6] bg-[#FAF9F6] flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#EE4B56]" />
                <h3 className="font-display text-sm font-bold text-[#15171A]">
                  Campaigns Registered For ({myCampaignEntries.length})
                </h3>
              </div>
              {myCampaignEntries.length === 0 ? (
                <p className="p-6 text-xs text-[#868C98]">No campaign registrations yet.</p>
              ) : (
                <div className="divide-y divide-[#EFECE6]">
                  {myCampaignEntries.map((cp) => {
                    const camp = campaigns.find((c) => c._id === cp.campaignId);
                    const hosp = hospitals.find((h) => h._id === camp?.hospitalId);
                    return (
                      <div key={cp._id} className="px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-[#15171A]">{camp?.campaignName}</p>
                          <p className="text-xs text-[#525866]">
                            {hosp?.hospitalName} · {camp?.venue} · {formatDate(camp?.campaignDate)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={cp.participationStatus} dot />
                          {cp.attendanceStatus && cp.attendanceStatus !== 'Not Marked' && (
                            <StatusBadge status={cp.attendanceStatus} />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
