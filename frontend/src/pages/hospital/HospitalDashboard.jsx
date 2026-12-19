import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  LayoutDashboard,
  Lock,
  Plus,
  Send,
  Users,
} from 'lucide-react';
import { DashboardLayout } from '../../components/common/DashboardLayout';
import { BloodGroupBadge, StatusBadge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { useLifeLink } from '../../context/LifeLinkContext';
import { BLOOD_GROUPS } from '../../data/mockData';
import { formatDate, formatDateTime, formatTime12h, maskContactNumber } from '../../utils/helpers';

export function HospitalDashboard() {
  const {
    currentUser,
    currentHospital,
    users,
    donors,
    bloodRequests,
    requestResponses,
    campaigns,
    campaignParticipants,
    notifications,
    donationHistory,
    createBloodRequest,
    sendRequestsToDonors,
    cancelBloodRequest,
    confirmDonationCompletion,
    createOrUpdateCampaign,
    updateCampaignStatus,
    updateParticipantAttendance,
    markNotificationRead,
    markAllNotificationsRead,
    pushToast,
  } = useLifeLink();

  const [activeTab, setActiveTab] = useState('overview');
  const [selectedRequestForMatch, setSelectedRequestForMatch] = useState(null);
  const [selectedDonorIds, setSelectedDonorIds] = useState([]);
  const [matchCityFilter, setMatchCityFilter] = useState('');
  const [unitsByResponse, setUnitsByResponse] = useState({});

  // Modals
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [showCampModal, setShowCampModal] = useState(false);
  const [editingCampId, setEditingCampId] = useState(null);
  const [participantsModalCampId, setParticipantsModalCampId] = useState(null);

  const getOffsetDateInput = (days = 0) => {
    const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  };

  const [reqForm, setReqForm] = useState({
    patientReference: '',
    bloodGroup: 'O+',
    unitsRequired: 1,
    requiredDate: getOffsetDateInput(0),
    urgency: 'High',
    department: '',
    additionalNotes: '',
  });

  const emptyCampForm = {
    campaignName: '',
    campaignDate: getOffsetDateInput(7),
    startTime: '09:00',
    endTime: '16:00',
    venue: '',
    city: currentHospital?.city || '',
    district: currentHospital?.district || '',
    state: currentHospital?.state || '',
    lat: '',
    lng: '',
    description: '',
    contactPerson: '',
    contactNumber: currentHospital?.mobileNumber || '',
    registrationLimit: '',
    radiusKm: 25,
    publishNow: true,
  };
  const [campForm, setCampForm] = useState(emptyCampForm);

  const isVerified = currentHospital?.verificationStatus === 'Verified';

  const myRequests = useMemo(
    () => bloodRequests.filter((r) => r.hospitalId === currentHospital?._id),
    [bloodRequests, currentHospital]
  );

  const myRequestIds = useMemo(() => new Set(myRequests.map((r) => r._id)), [myRequests]);

  const myResponses = useMemo(
    () => requestResponses.filter((resp) => myRequestIds.has(resp.requestId)),
    [requestResponses, myRequestIds]
  );

  const myDonations = useMemo(
    () => donationHistory.filter((dh) => dh.hospitalId === currentHospital?._id),
    [donationHistory, currentHospital]
  );

  const myCampaigns = useMemo(
    () => campaigns.filter((c) => c.hospitalId === currentHospital?._id),
    [campaigns, currentHospital]
  );

  const myNotifications = useMemo(
    () => notifications.filter((n) => n.recipientId === currentUser?._id),
    [notifications, currentUser]
  );
  const unreadCount = myNotifications.filter((n) => !n.isRead).length;

  const isOpenRequest = (status) => ['Open', 'Partially Fulfilled'].includes(status);
  const pendingReqCount = myRequests.filter((r) => isOpenRequest(r.requestStatus)).length;
  const acceptedRespCount = myResponses.filter((r) => r.responseStatus === 'Accepted').length;
  const awaitingCompletionResponses = myResponses.filter(
    (r) => r.responseStatus === 'Accepted' && r.completionStatus !== 'Completed'
  );
  const upcomingCampsCount = myCampaigns.filter((c) => c.campaignStatus === 'Published').length;

  // Matching eligible verified donors for selected request
  const activeRequestForMatch = useMemo(
    () =>
      myRequests.find((r) => r._id === selectedRequestForMatch) ||
      myRequests.find((r) => ['Open', 'Partially Fulfilled'].includes(r.requestStatus)) ||
      null,
    [myRequests, selectedRequestForMatch]
  );

  const alreadySentDonorIds = useMemo(() => {
    if (!activeRequestForMatch) return new Set();
    return new Set(
      requestResponses
        .filter((r) => r.requestId === activeRequestForMatch._id)
        .map((r) => r.donorId)
    );
  }, [requestResponses, activeRequestForMatch]);

  const matchingDonors = useMemo(() => {
    if (!activeRequestForMatch) return [];
    const cityQ = matchCityFilter.trim().toLowerCase();
    return donors
      .map((d) => ({ ...d, user: users.find((u) => u._id === d.userId) }))
      .filter((d) => {
        if (d.user?.accountStatus?.toLowerCase() !== 'active') return false;
        if (d.verificationStatus !== 'Verified') return false;
        if (d.availability !== 'Available') return false;
        if (d.bloodGroup !== activeRequestForMatch.bloodGroup) return false;
        if (cityQ && !d.city.toLowerCase().includes(cityQ) && !d.district.toLowerCase().includes(cityQ)) {
          return false;
        }
        return true;
      });
  }, [donors, users, activeRequestForMatch, matchCityFilter]);

  if (!currentHospital) return null;

  const navItems = [
    { id: 'overview', label: 'Hospital Overview', icon: LayoutDashboard },
    { id: 'requests', label: 'Emergency Requests', icon: Activity, badge: pendingReqCount },
    {
      id: 'tracking',
      label: 'Request Tracking',
      icon: Clock,
      badge: awaitingCompletionResponses.length,
    },
    { id: 'campaigns', label: 'Donation Campaigns', icon: Calendar },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
  ];

  const handleCreateRequest = async (e) => {
    e.preventDefault();
    if (!isVerified) {
      pushToast('Verification Required', 'Administrator must verify your hospital first.', 'error');
      return;
    }
    const created = await createBloodRequest(currentHospital._id, reqForm);
    if (!created?._id) {
      return;
    }
    setSelectedRequestForMatch(created._id);
    setSelectedDonorIds([]);
    setShowRequestModal(false);
    setActiveTab('requests');
    setReqForm({
      patientReference: '',
      bloodGroup: 'O+',
      unitsRequired: 1,
      requiredDate: getOffsetDateInput(0),
      urgency: 'High',
      department: '',
      additionalNotes: '',
    });
  };

  const handleSendSelectedDonors = () => {
    if (!activeRequestForMatch || selectedDonorIds.length === 0) return;
    sendRequestsToDonors(activeRequestForMatch._id, selectedDonorIds);
    setSelectedDonorIds([]);
  };

  const openCreateCampModal = () => {
    if (!isVerified) {
      pushToast('Verification Required', 'Administrator verification is required to organize camps.', 'error');
      return;
    }
    setEditingCampId(null);
    setCampForm({
      ...emptyCampForm,
      city: currentHospital.city,
      district: currentHospital.district,
      state: currentHospital.state,
      contactNumber: currentHospital.mobileNumber,
    });
    setShowCampModal(true);
  };

  const openEditCampModal = (camp) => {
    const coords = camp.location?.coordinates || [];
    const isoDate = camp.campaignDate ? new Date(camp.campaignDate).toISOString().split('T')[0] : '';
    setEditingCampId(camp._id);
    setCampForm({
      campaignName: camp.campaignName,
      campaignDate: isoDate,
      startTime: camp.startTime,
      endTime: camp.endTime,
      venue: camp.venue,
      city: camp.city,
      district: camp.district,
      state: camp.state,
      lng: coords[0] !== undefined ? String(coords[0]) : '',
      lat: coords[1] !== undefined ? String(coords[1]) : '',
      description: camp.description,
      contactPerson: camp.contactPerson,
      contactNumber: camp.contactNumber,
      registrationLimit: camp.registrationLimit || '',
      radiusKm: camp.radiusKm || 25,
      publishNow: camp.campaignStatus === 'Published',
    });
    setShowCampModal(true);
  };

  const handleSaveCampaign = (e) => {
    e.preventDefault();
    const payload = {
      ...campForm,
      ...(campForm.lng !== '' && campForm.lat !== ''
        ? { location: { type: 'Point', coordinates: [Number(campForm.lng), Number(campForm.lat)] } }
        : {}),
    };
    createOrUpdateCampaign(currentHospital._id, payload, editingCampId);
    setShowCampModal(false);
    setActiveTab('campaigns');
  };

  const headerActions = (
    <div className="hidden sm:flex items-center gap-2">
      <button
        type="button"
        disabled={!isVerified}
        onClick={() => setShowRequestModal(true)}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2DFD7] bg-white hover:bg-[#FAF9F6] disabled:opacity-50 text-xs font-semibold text-[#15171A] transition-colors"
      >
        <Plus className="w-3.5 h-3.5 text-[#EE4B56]" />
        New Request
      </button>
      <button
        type="button"
        disabled={!isVerified}
        onClick={openCreateCampModal}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition-colors"
      >
        <Calendar className="w-3.5 h-3.5" />
        Organize Blood Donation Camp
      </button>
    </div>
  );

  const modalParticipants = participantsModalCampId
    ? campaignParticipants.filter((cp) => cp.campaignId === participantsModalCampId)
    : [];
  const modalCamp = campaigns.find((c) => c._id === participantsModalCampId);

  return (
    <DashboardLayout
      roleLabel={`${currentHospital.hospitalType} Hospital`}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onViewNotifications={() => setActiveTab('notifications')}
      headerExtra={headerActions}
    >
      {/* Verification Gate Banner */}
      {!isVerified && (
        <div className="mb-6 rounded-2xl p-4 bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold">
              Hospital Verification Status: {currentHospital.verificationStatus}
            </p>
            <p className="text-xs mt-0.5">
              {currentHospital.verificationStatus === 'Rejected'
                ? `Verification declined: ${currentHospital.verificationNotes || 'Please contact LifeLink support.'}`
                : 'Administrator verification of your registration document must be completed before publishing emergency blood requests or donation campaigns.'}
            </p>
          </div>
        </div>
      )}

      {/* TAB 1: HOSPITAL OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-[#E7E4DC] p-6 sm:p-7 flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-13 h-13 rounded-2xl bg-[#FFF1F2] text-[#EE4B56] flex items-center justify-center shrink-0">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-bold text-[#15171A]">
                    {currentHospital.hospitalName}
                  </h2>
                  <StatusBadge status={currentHospital.hospitalType} />
                  <StatusBadge status={currentHospital.verificationStatus} dot />
                </div>
                <p className="text-xs text-[#525866] mt-1">
                  Reg. No: <strong className="text-[#15171A]">{currentHospital.registrationNumber}</strong> ·{' '}
                  {currentHospital.address}, {currentHospital.city}, {currentHospital.district},{' '}
                  {currentHospital.state}
                </p>
                <p className="text-xs text-[#525866] mt-0.5">
                  Contact Person: <strong className="text-[#15171A]">{currentUser?.name}</strong> ·
                  Official Email: {currentHospital.officialEmail || currentUser?.email} · Phone:{' '}
                  {currentHospital.mobileNumber}
                </p>
                {currentHospital.verifiedAt && (
                  <p className="text-[11px] text-emerald-700 mt-0.5">
                    Verified on {formatDate(currentHospital.verifiedAt)}
                    {currentHospital.verifiedBy?.name ? ` by ${currentHospital.verifiedBy.name}` : ''}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!isVerified}
                onClick={() => setShowRequestModal(true)}
                className="px-4 py-2.5 rounded-xl border border-[#E2DFD7] hover:bg-[#FAF9F6] disabled:opacity-50 text-xs font-semibold"
              >
                + Emergency Request
              </button>
              <button
                type="button"
                disabled={!isVerified}
                onClick={openCreateCampModal}
                className="px-4 py-2.5 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] disabled:opacity-50 text-white text-xs font-semibold shadow-sm"
              >
                Organize Blood Donation Camp
              </button>
            </div>
          </div>

          {/* 6 Required KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {[
              { label: 'Total Blood Requests', value: myRequests.length, sub: 'All time created' },
              { label: 'Pending / Active Requests', value: pendingReqCount, sub: 'Awaiting fulfillment' },
              { label: 'Accepted Responses', value: acceptedRespCount, sub: 'Donors ready to donate' },
              { label: 'Completed Donations', value: myDonations.length, sub: 'Hospital-confirmed' },
              { label: 'Total Campaigns', value: myCampaigns.length, sub: 'Organized blood drives' },
              { label: 'Upcoming Campaigns', value: upcomingCampsCount, sub: 'Currently published' },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white rounded-2xl border border-[#E7E4DC] p-5">
                <p className="text-xs text-[#525866]">{kpi.label}</p>
                <p className="font-display text-3xl font-extrabold text-[#15171A] mt-1">
                  {kpi.value}
                </p>
                <p className="text-[11px] text-[#868C98] mt-1">{kpi.sub}</p>
              </div>
            ))}
          </div>

          {/* Accepted Donors Ready for Donation Completion */}
          {awaitingCompletionResponses.length > 0 && (
            <div className="bg-white rounded-3xl border border-emerald-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-emerald-100 bg-emerald-50/60 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-[#15171A]">
                    Accepted Donors — Confirm Completed Donations ({awaitingCompletionResponses.length})
                  </h3>
                  <p className="text-xs text-[#525866]">
                    Once a donor completes their blood donation at your hospital, mark it completed
                    to record it in official donation history and update the donor&apos;s page.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('tracking')}
                  className="text-xs font-semibold text-emerald-700 hover:underline"
                >
                  Open Request Tracking →
                </button>
              </div>
              <div className="divide-y divide-[#EFECE6]">
                {awaitingCompletionResponses.map((resp) => {
                  const req = myRequests.find((r) => r._id === resp.requestId);
                  const donor = donors.find((d) => d._id === resp.donorId);
                  const donorUser = users.find((u) => u._id === donor?.userId);
                  const units = unitsByResponse[resp._id] ?? req?.unitsRequired ?? 1;
                  return (
                    <div
                      key={resp._id}
                      className="px-6 py-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3">
                        <BloodGroupBadge group={donor?.bloodGroup || req?.bloodGroup} />
                        <div>
                          <p className="text-sm font-bold text-[#15171A]">{donorUser?.name}</p>
                          <p className="text-xs text-[#525866]">
                            {req?.department} · {donor?.mobileNumber}
                            {donorUser?.email ? ` · ${donorUser.email}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="text-[11px] text-[#525866] flex items-center gap-1.5">
                          Units:
                          <input
                            type="number"
                            min={1}
                            max={10}
                            value={units}
                            onChange={(e) =>
                              setUnitsByResponse({ ...unitsByResponse, [resp._id]: e.target.value })
                            }
                            className="w-14 px-2 py-1 rounded-lg border border-[#E2DFD7] text-xs font-semibold text-center"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => confirmDonationCompletion(resp._id, units)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Mark Completed
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: EMERGENCY REQUESTS & DONOR MATCHING */}
      {activeTab === 'requests' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Hospital Requests List */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#15171A]">
                Your Emergency Requests
              </h2>
              <button
                type="button"
                disabled={!isVerified}
                onClick={() => setShowRequestModal(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] disabled:opacity-50 text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Create
              </button>
            </div>

            {myRequests.length === 0 ? (
              <div className="bg-white rounded-3xl border border-[#E7E4DC] p-8 text-center text-xs text-[#525866]">
                No emergency requests created yet.
              </div>
            ) : (
              <div className="space-y-3">
                {myRequests.map((req) => {
                  const selected = activeRequestForMatch?._id === req._id;
                  const sentCount = requestResponses.filter((r) => r.requestId === req._id).length;
                  return (
                    <div
                      key={req._id}
                      onClick={() => {
                        setSelectedRequestForMatch(req._id);
                        setSelectedDonorIds([]);
                      }}
                      className={`bg-white rounded-2xl border p-4 cursor-pointer transition-all ${
                        selected
                          ? 'border-[#EE4B56] ring-2 ring-[#EE4B56]/15'
                          : 'border-[#E7E4DC] hover:border-[#D5D1C8]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <BloodGroupBadge group={req.bloodGroup} />
                          <div>
                            <p className="text-sm font-bold text-[#15171A]">{req.department}</p>
                            <p className="text-xs text-[#525866]">
                              {req.unitsRequired} unit(s) · Needed {formatDate(req.requiredDate)}
                            </p>
                          </div>
                        </div>
                        <StatusBadge
                          status={isOpenRequest(req.requestStatus) ? req.urgency : req.requestStatus}
                          dot
                        />
                      </div>
                      <div className="mt-3 pt-2.5 border-t border-[#F2EFE9] flex items-center justify-between text-[11px] text-[#525866]">
                        <span>{sentCount} donor(s) notified</span>
                        {isOpenRequest(req.requestStatus) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              cancelBloodRequest(req._id);
                            }}
                            className="text-rose-600 font-semibold hover:underline"
                          >
                            Cancel Request
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Donor Matching Discovery & Accepted Responses */}
          <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-3xl border border-[#E7E4DC] p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#EFECE6]">
              <div>
                <h3 className="font-display text-lg font-bold text-[#15171A]">
                  Discover Matching Verified Donors
                </h3>
                <p className="text-xs text-[#525866] mt-0.5">
                  Filters verified, available donors matching{' '}
                  <strong>{activeRequestForMatch?.bloodGroup || 'selected'}</strong> blood group.
                  Private contact details remain protected until donor acceptance.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={matchCityFilter}
                  onChange={(e) => setMatchCityFilter(e.target.value)}
                  placeholder="Filter by city/district..."
                  className="px-3 py-1.5 rounded-xl border border-[#E2DFD7] text-xs focus:outline-none focus:border-[#EE4B56]"
                />
              </div>
            </div>

            {!isVerified ? (
              <div className="p-8 text-center text-xs text-[#868C98]">
                Donor discovery and dispatch unlock once your hospital is verified.
              </div>
            ) : !activeRequestForMatch || !isOpenRequest(activeRequestForMatch.requestStatus) ? (
              <div className="p-8 text-center text-xs text-[#868C98]">
                Select an active emergency request on the left to match and notify donors.
              </div>
            ) : matchingDonors.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#868C98]">
                No verified, available donors currently match {activeRequestForMatch.bloodGroup}.
              </div>
            ) : (
              <>
                <div className="space-y-2.5">
                  {matchingDonors.map((d) => {
                    const alreadySent = alreadySentDonorIds.has(d._id);
                    const checked = selectedDonorIds.includes(d._id);
                    return (
                      <label
                        key={d._id}
                        className={`flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition-all ${
                          alreadySent
                            ? 'bg-[#FAF9F6] border-[#EFECE6] opacity-75'
                            : checked
                            ? 'bg-[#FFF8F8] border-[#EE4B56] cursor-pointer'
                            : 'bg-white border-[#E7E4DC] hover:border-[#D5D1C8] cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="checkbox"
                            disabled={alreadySent}
                            checked={alreadySent || checked}
                            onChange={() =>
                              setSelectedDonorIds((prev) =>
                                prev.includes(d._id)
                                  ? prev.filter((id) => id !== d._id)
                                  : [...prev, d._id]
                              )
                            }
                            className="w-4 h-4 accent-[#EE4B56] rounded"
                          />
                          <BloodGroupBadge group={d.bloodGroup} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-bold text-[#15171A] truncate">
                                {d.user?.name}
                              </p>
                              <StatusBadge status="Verified" />
                            </div>
                            <p className="text-xs text-[#525866] truncate">
                              {d.location}, {d.city}, {d.district}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#525866] bg-[#F4F2EC] px-2.5 py-1 rounded-lg">
                            <Lock className="w-3 h-3 text-[#868C98]" />
                            {maskContactNumber(d.mobileNumber)}
                          </span>
                          {alreadySent && (
                            <p className="text-[10px] font-semibold text-emerald-700 mt-1">
                              Request Sent
                            </p>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-[#EFECE6] flex items-center justify-between gap-3">
                  <p className="text-[11px] text-[#525866]">
                    Clinical compatibility &amp; cross-matching must be confirmed at the hospital
                    blood bank.
                  </p>
                  <button
                    type="button"
                    disabled={selectedDonorIds.length === 0}
                    onClick={handleSendSelectedDonors}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] disabled:opacity-50 text-white text-xs font-semibold shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send Individual Requests ({selectedDonorIds.length})
                  </button>
                </div>
              </>
            )}
          </div>

          {activeRequestForMatch && (
            <div className="bg-white rounded-3xl border border-[#E7E4DC] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-base font-bold text-[#15171A]">
                    Donor Responses for {activeRequestForMatch.department}
                  </h3>
                  <p className="text-xs text-[#525866]">
                    Confirm completed donations when an accepted donor finishes donating.
                  </p>
                </div>
              </div>
              {myResponses.filter((r) => r.requestId === activeRequestForMatch._id).length === 0 ? (
                <p className="text-xs text-[#868C98]">
                  No requests dispatched for this emergency yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {myResponses
                    .filter((r) => r.requestId === activeRequestForMatch._id)
                    .map((resp) => {
                      const donor = donors.find((d) => d._id === resp.donorId);
                      const donorUser = users.find((u) => u._id === donor?.userId);
                      const isAccepted = resp.responseStatus === 'Accepted';
                      const units =
                        unitsByResponse[resp._id] ?? activeRequestForMatch.unitsRequired ?? 1;
                      return (
                        <div
                          key={resp._id}
                          className="p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#EFECE6] flex flex-wrap items-center justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-bold text-[#15171A]">{donorUser?.name}</p>
                              <StatusBadge status={resp.responseStatus} dot />
                              {resp.completionStatus === 'Completed' && (
                                <StatusBadge status="Completed" />
                              )}
                            </div>
                            <p className="text-xs text-[#525866] mt-0.5">
                              {isAccepted
                                ? `${donor?.mobileNumber}${donorUser?.email ? ` · ${donorUser.email}` : ''}`
                                : 'Contact masked until donor accepts'}
                            </p>
                          </div>
                          {isAccepted && resp.completionStatus !== 'Completed' && (
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                min={1}
                                max={10}
                                value={units}
                                onChange={(e) =>
                                  setUnitsByResponse({
                                    ...unitsByResponse,
                                    [resp._id]: e.target.value,
                                  })
                                }
                                className="w-14 px-2 py-1 rounded-lg border border-[#E2DFD7] bg-white text-xs font-semibold text-center"
                                title="Units donated"
                              />
                              <button
                                type="button"
                                onClick={() => confirmDonationCompletion(resp._id, units)}
                                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Mark Completed
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}
          </div>
        </div>
      )}

      {/* TAB 3: REQUEST TRACKING */}
      {activeTab === 'tracking' && (
        <div className="bg-white rounded-3xl border border-[#E7E4DC] overflow-hidden">
          <div className="px-6 py-5 border-b border-[#EFECE6] bg-[#FAF9F6]">
            <h2 className="font-display text-lg font-bold text-[#15171A]">
              Request Tracking &amp; Donation Completion
            </h2>
            <p className="text-xs text-[#525866]">
              Track donor responses. Donor contact details unlock once accepted; confirm completed
              donations to update official LifeLink history.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFECE6] text-[11px] font-bold uppercase tracking-wider text-[#868C98] bg-[#FAF9F6]">
                  <th className="py-3.5 px-5">Donor</th>
                  <th className="py-3.5 px-5">Request</th>
                  <th className="py-3.5 px-5">Contact (Authorized)</th>
                  <th className="py-3.5 px-5">Response</th>
                  <th className="py-3.5 px-5">Donation Status</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6] text-xs">
                {myResponses.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[#868C98]">
                      No donor requests dispatched yet.
                    </td>
                  </tr>
                ) : (
                  myResponses.map((resp) => {
                    const req = myRequests.find((r) => r._id === resp.requestId);
                    const donor = donors.find((d) => d._id === resp.donorId);
                    const donorUser = users.find((u) => u._id === donor?.userId);
                    const isAccepted = resp.responseStatus === 'Accepted';

                    return (
                      <tr key={resp._id} className="hover:bg-[#FAF9F6]">
                        <td className="py-4 px-5">
                          <div className="flex items-center gap-2.5">
                            <BloodGroupBadge group={donor?.bloodGroup} size="sm" />
                            <div>
                              <p className="font-bold text-[#15171A]">{donorUser?.name}</p>
                              <p className="text-[#525866]">{donor?.city}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-5">
                          <p className="font-semibold text-[#15171A]">{req?.department}</p>
                          <p className="text-[#525866]">Created {formatDate(req?.createdAt)}</p>
                        </td>
                        <td className="py-4 px-5">
                          {isAccepted ? (
                            <div>
                              <p className="font-semibold text-emerald-700">{donor?.mobileNumber}</p>
                              <p className="text-[#525866]">{donorUser?.email}</p>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[#868C98]">
                              <Lock className="w-3 h-3" /> {maskContactNumber(donor?.mobileNumber)}
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-5">
                          <StatusBadge status={resp.responseStatus} dot />
                          {resp.respondedAt && (
                            <p className="text-[10px] text-[#868C98] mt-1">
                              {formatDateTime(resp.respondedAt)}
                            </p>
                          )}
                          {resp.message && (
                            <p className="text-[11px] text-[#525866] italic mt-0.5">
                              “{resp.message}”
                            </p>
                          )}
                        </td>
                        <td className="py-4 px-5">
                          <StatusBadge status={resp.completionStatus} />
                        </td>
                        <td className="py-4 px-5 text-right">
                          {isAccepted && resp.completionStatus !== 'Completed' ? (
                            <div className="inline-flex items-center gap-2">
                              <input
                                type="number"
                                min={1}
                                max={10}
                                value={unitsByResponse[resp._id] ?? req?.unitsRequired ?? 1}
                                onChange={(e) =>
                                  setUnitsByResponse({
                                    ...unitsByResponse,
                                    [resp._id]: e.target.value,
                                  })
                                }
                                className="w-14 px-2 py-1 rounded-lg border border-[#E2DFD7] text-xs font-semibold text-center"
                                title="Units donated"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  confirmDonationCompletion(
                                    resp._id,
                                    unitsByResponse[resp._id] ?? req?.unitsRequired ?? 1
                                  )
                                }
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Confirm Completed
                              </button>
                            </div>
                          ) : resp.completionStatus === 'Completed' ? (
                            <span className="text-emerald-700 font-semibold">Recorded</span>
                          ) : (
                            <span className="text-[#868C98]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: BLOOD DONATION CAMPAIGNS */}
      {activeTab === 'campaigns' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold text-[#15171A]">
                Blood Donation Campaigns
              </h2>
              <p className="text-xs text-[#525866]">
                Organize blood donation camps, notify nearby donors, and track participant attendance.
              </p>
            </div>
            <button
              type="button"
              disabled={!isVerified}
              onClick={openCreateCampModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] disabled:opacity-50 text-white text-xs font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Organize Blood Donation Camp
            </button>
          </div>

          {myCampaigns.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#E7E4DC] p-12 text-center text-sm text-[#525866]">
              No campaigns organized yet.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-5">
              {myCampaigns.map((camp) => {
                const participants = campaignParticipants.filter(
                  (cp) => cp.campaignId === camp._id && cp.participationStatus !== 'Cancelled'
                );
                return (
                  <div
                    key={camp._id}
                    className="bg-white rounded-3xl border border-[#E7E4DC] p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-lg font-bold text-[#15171A]">
                          {camp.campaignName}
                        </h3>
                        <StatusBadge status={camp.campaignStatus} dot />
                      </div>
                      <p className="text-xs text-[#525866] leading-relaxed">{camp.description}</p>
                      <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#EFECE6] text-xs">
                        <div>
                          <span className="text-[#868C98] block">Date &amp; Time</span>
                          <span className="font-semibold text-[#15171A]">
                            {formatDate(camp.campaignDate)} · {formatTime12h(camp.startTime)}–
                            {formatTime12h(camp.endTime)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#868C98] block">Venue</span>
                          <span className="font-semibold text-[#15171A]">
                            {camp.venue}, {camp.city}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#868C98] block">Contact</span>
                          <span className="font-semibold text-[#15171A]">
                            {camp.contactPerson} ({camp.contactNumber})
                          </span>
                        </div>
                        <div>
                          <span className="text-[#868C98] block">Participants</span>
                          <span className="font-semibold text-[#EE4B56]">
                            {participants.length}
                            {camp.registrationLimit ? ` / ${camp.registrationLimit}` : ''} registered
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#EFECE6] flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setParticipantsModalCampId(camp._id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F4F2EC] border border-[#E2DFD7] text-xs font-semibold"
                      >
                        <Users className="w-3.5 h-3.5 text-[#EE4B56]" />
                        Participants ({participants.length})
                      </button>

                      <div className="flex flex-wrap items-center gap-2">
                        {camp.campaignStatus !== 'Cancelled' && camp.campaignStatus !== 'Completed' && (
                          <button
                            type="button"
                            onClick={() => openEditCampModal(camp)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#E2DFD7] text-xs font-semibold hover:bg-[#FAF9F6]"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Edit
                          </button>
                        )}
                        {camp.campaignStatus === 'Draft' && (
                          <button
                            type="button"
                            onClick={() => updateCampaignStatus(camp._id, 'Published')}
                            className="px-3 py-1.5 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] text-white text-xs font-semibold"
                          >
                            Publish &amp; Notify
                          </button>
                        )}
                        {camp.campaignStatus === 'Published' && (
                          <>
                            <button
                              type="button"
                              onClick={() => updateCampaignStatus(camp._id, 'Completed')}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                            >
                              Mark Completed
                            </button>
                            <button
                              type="button"
                              onClick={() => updateCampaignStatus(camp._id, 'Cancelled')}
                              className="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <div className="bg-white rounded-3xl border border-[#E7E4DC] overflow-hidden">
          <div className="px-6 py-5 border-b border-[#EFECE6] flex items-center justify-between bg-[#FAF9F6]">
            <div>
              <h2 className="font-display text-lg font-bold text-[#15171A]">
                Hospital Notifications
              </h2>
              <p className="text-xs text-[#525866]">
                Donor acceptances, rejections, campaign registrations, cancellations &amp; completions.
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllNotificationsRead(currentUser._id)}
                className="px-3.5 py-2 rounded-xl bg-white border border-[#E2DFD7] text-xs font-semibold"
              >
                Mark all read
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
                  className={`px-6 py-4 flex items-start justify-between gap-4 cursor-pointer hover:bg-[#FAF9F6] ${
                    !n.isRead ? 'bg-[#FFF8F8]' : ''
                  }`}
                >
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#EE4B56]">
                      {n.notificationType}
                    </span>
                    <p className="text-sm font-bold text-[#15171A] mt-0.5">{n.title}</p>
                    <p className="text-xs text-[#525866] mt-0.5">{n.message}</p>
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

      {/* MODAL: Create Emergency Blood Request */}
      <Modal
        isOpen={showRequestModal}
        onClose={() => setShowRequestModal(false)}
        title="Create Emergency Blood Request"
        subtitle="Specify required blood group, clinical urgency, and department"
      >
        <form onSubmit={handleCreateRequest} className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Blood Group
              </label>
              <select
                value={reqForm.bloodGroup}
                onChange={(e) => setReqForm({ ...reqForm, bloodGroup: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm bg-white"
              >
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Number of Units
              </label>
              <input
                type="number"
                min={1}
                max={20}
                required
                value={reqForm.unitsRequired}
                onChange={(e) => setReqForm({ ...reqForm, unitsRequired: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Urgency Level
              </label>
              <select
                value={reqForm.urgency}
                onChange={(e) => setReqForm({ ...reqForm, urgency: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm bg-white"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Normal">Normal</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Required Date
              </label>
              <input
                type="date"
                min={getOffsetDateInput(0)}
                required
                value={reqForm.requiredDate}
                onChange={(e) => setReqForm({ ...reqForm, requiredDate: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Hospital Department
              </label>
              <input
                type="text"
                required
                value={reqForm.department}
                onChange={(e) => setReqForm({ ...reqForm, department: e.target.value })}
                placeholder="Trauma & Emergency ICU"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Patient Reference (Optional)
              </label>
              <input
                type="text"
                value={reqForm.patientReference}
                onChange={(e) => setReqForm({ ...reqForm, patientReference: e.target.value })}
                placeholder="ICU-TRM-014"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#525866] mb-1.5">
              Additional Notes
            </label>
            <textarea
              rows={3}
              value={reqForm.additionalNotes}
              onChange={(e) => setReqForm({ ...reqForm, additionalNotes: e.target.value })}
              placeholder="Component notes, blood bank wing location, screening hours..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowRequestModal(false)}
              className="px-4 py-2.5 rounded-xl border border-[#E2DFD7] text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] text-white text-xs font-semibold"
            >
              Create &amp; Match Donors
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Organize / Edit Blood Donation Camp */}
      <Modal
        isOpen={showCampModal}
        onClose={() => setShowCampModal(false)}
        title={editingCampId ? 'Edit Blood Donation Camp' : 'Organize Blood Donation Camp'}
        subtitle={`Organizing Hospital: ${currentHospital.hospitalName}`}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveCampaign} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#525866] mb-1.5">
              Campaign Name
            </label>
            <input
              type="text"
              required
              value={campForm.campaignName}
              onChange={(e) => setCampForm({ ...campForm, campaignName: e.target.value })}
              placeholder="Community Lifeline Blood Drive"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Campaign Date
              </label>
              <input
                type="date"
                required
                value={campForm.campaignDate}
                onChange={(e) => setCampForm({ ...campForm, campaignDate: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Start Time
              </label>
              <input
                type="time"
                required
                value={campForm.startTime}
                onChange={(e) => setCampForm({ ...campForm, startTime: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                End Time
              </label>
              <input
                type="time"
                required
                value={campForm.endTime}
                onChange={(e) => setCampForm({ ...campForm, endTime: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#525866] mb-1.5">Venue</label>
            <input
              type="text"
              required
              value={campForm.venue}
              onChange={(e) => setCampForm({ ...campForm, venue: e.target.value })}
              placeholder="Exact venue address / community hall"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">City</label>
              <input
                type="text"
                required
                value={campForm.city}
                onChange={(e) => setCampForm({ ...campForm, city: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">District</label>
              <input
                type="text"
                required
                value={campForm.district}
                onChange={(e) => setCampForm({ ...campForm, district: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">State</label>
              <input
                type="text"
                required
                value={campForm.state}
                onChange={(e) => setCampForm({ ...campForm, state: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Contact Person
              </label>
              <input
                type="text"
                required
                value={campForm.contactPerson}
                onChange={(e) => setCampForm({ ...campForm, contactPerson: e.target.value })}
                placeholder="Dr. Ramesh Rao"
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Contact Number
              </label>
              <input
                type="tel"
                required
                value={campForm.contactNumber}
                onChange={(e) => setCampForm({ ...campForm, contactNumber: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Registration Limit (Optional)
              </label>
              <input
                type="number"
                min={1}
                value={campForm.registrationLimit}
                onChange={(e) => setCampForm({ ...campForm, registrationLimit: e.target.value })}
                placeholder="e.g. 100"
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Notification Radius (km)
              </label>
              <input
                type="number"
                min={1}
                max={200}
                value={campForm.radiusKm}
                onChange={(e) => setCampForm({ ...campForm, radiusKm: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Latitude (Optional)
              </label>
              <input
                type="number"
                step="any"
                value={campForm.lat}
                onChange={(e) => setCampForm({ ...campForm, lat: e.target.value })}
                placeholder="12.9716"
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Longitude (Optional)
              </label>
              <input
                type="number"
                step="any"
                value={campForm.lng}
                onChange={(e) => setCampForm({ ...campForm, lng: e.target.value })}
                placeholder="77.6412"
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#525866] mb-1.5">Description</label>
            <textarea
              rows={3}
              required
              value={campForm.description}
              onChange={(e) => setCampForm({ ...campForm, description: e.target.value })}
              placeholder="Share screening protocols, refreshments, eligibility reminders..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm"
            />
          </div>

          {!editingCampId && (
            <label className="flex items-center gap-2.5 text-xs font-medium text-[#15171A] p-3 rounded-xl bg-[#FAF9F6] border border-[#EFECE6] cursor-pointer">
              <input
                type="checkbox"
                checked={campForm.publishNow}
                onChange={(e) => setCampForm({ ...campForm, publishNow: e.target.checked })}
                className="w-4 h-4 accent-[#EE4B56]"
              />
              Publish immediately and notify eligible nearby donors within {campForm.radiusKm} km
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowCampModal(false)}
              className="px-4 py-2.5 rounded-xl border border-[#E2DFD7] text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] text-white text-xs font-semibold"
            >
              {editingCampId ? 'Save Changes' : campForm.publishNow ? 'Publish & Notify Donors' : 'Save Draft'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: View Campaign Participants & Attendance */}
      <Modal
        isOpen={Boolean(participantsModalCampId)}
        onClose={() => setParticipantsModalCampId(null)}
        title={modalCamp?.campaignName || 'Campaign Participants'}
        subtitle="Track registered donors and record attendance"
        maxWidth="max-w-2xl"
      >
        {modalParticipants.length === 0 ? (
          <p className="text-sm text-[#525866] py-6 text-center">
            No donors have registered interest for this campaign yet.
          </p>
        ) : (
          <div className="divide-y divide-[#EFECE6]">
            {modalParticipants.map((cp) => {
              const donor = donors.find((d) => d._id === cp.donorId);
              const donorUser = users.find((u) => u._id === donor?.userId);
              return (
                <div key={cp._id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <BloodGroupBadge group={donor?.bloodGroup} size="sm" />
                    <div>
                      <p className="text-sm font-bold text-[#15171A]">{donorUser?.name}</p>
                      <p className="text-xs text-[#525866]">
                        {donor?.city} · Registered {formatDate(cp.registeredAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={cp.attendanceStatus} />
                    {cp.participationStatus !== 'Cancelled' && (
                      <>
                        <button
                          type="button"
                          onClick={() => updateParticipantAttendance(cp._id, 'Attended')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold"
                        >
                          Attended
                        </button>
                        <button
                          type="button"
                          onClick={() => updateParticipantAttendance(cp._id, 'Did Not Attend')}
                          className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold"
                        >
                          Did Not Attend
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
