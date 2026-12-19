import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Eye,
  LayoutDashboard,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { DashboardLayout } from '../../components/common/DashboardLayout';
import { BloodGroupBadge, StatusBadge } from '../../components/common/Badge';
import { DocumentPreviewModal } from '../../components/common/DocumentPreviewModal';
import { Modal } from '../../components/common/Modal';
import { useLifeLink } from '../../context/LifeLinkContext';
import { formatDate, formatDateTime, formatTime12h } from '../../utils/helpers';

export function AdminDashboard() {
  const {
    currentUser,
    users,
    donors,
    hospitals,
    bloodRequests,
    requestResponses,
    campaigns,
    campaignParticipants,
    notifications,
    donationHistory,
    auditLogs,
    admins,
    adminStats,
    reviewDonorVerification,
    reviewHospitalVerification,
    toggleAccountStatus,
    createAdminAccount,
    updateCampaignStatus,
    markNotificationRead,
    markAllNotificationsRead,
  } = useLifeLink();

  const [activeTab, setActiveTab] = useState('overview');
  const [docPreview, setDocPreview] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null); // { type: 'donor'|'hospital'|'campaign', id, name }
  const [rejectReason, setRejectReason] = useState('');
  const [campParticipantsId, setCampParticipantsId] = useState(null);
  const [showAddAdminModal, setShowAddAdminModal] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [newAdminForm, setNewAdminForm] = useState({
    fullName: '',
    email: '',
    mobileNumber: '',
    password: '',
    confirmPassword: '',
  });

  const pendingDonors = donors.filter((d) => d.verificationStatus === 'Pending');
  const verifiedDonors = donors.filter((d) => d.verificationStatus === 'Verified');
  const pendingHospitals = hospitals.filter((h) => h.verificationStatus === 'Pending');
  const verifiedHospitals = hospitals.filter((h) => h.verificationStatus === 'Verified');
  const acceptedResponses = requestResponses.filter((r) => r.responseStatus === 'Accepted');
  const upcomingCampaigns = campaigns.filter((c) => c.campaignStatus === 'Published');
  const activeCampRegistrations = campaignParticipants.filter(
    (cp) => cp.participationStatus !== 'Cancelled'
  );

  const myNotifications = useMemo(
    () => notifications.filter((n) => n.recipientId === currentUser?._id),
    [notifications, currentUser]
  );
  const unreadCount = myNotifications.filter((n) => !n.isRead).length;

  const navItems = [
    { id: 'overview', label: 'Platform Overview', icon: LayoutDashboard },
    { id: 'donors', label: 'Donor Management', icon: Users, badge: pendingDonors.length },
    { id: 'hospitals', label: 'Hospital Management', icon: Building2, badge: pendingHospitals.length },
    { id: 'requests', label: 'Emergency Requests', icon: Activity },
    { id: 'campaigns', label: 'Campaigns', icon: Calendar },
    { id: 'donations', label: 'Donation History', icon: Award },
    { id: 'admins', label: 'Admin Team', icon: ShieldCheck },
    { id: 'audit', label: 'Notifications & Audit', icon: ClipboardList, badge: unreadCount },
  ];

  const handleAddAdmin = async (e) => {
    e.preventDefault();
    setAdminError('');
    if (newAdminForm.password.length < 6) {
      setAdminError('Password must be at least 6 characters.');
      return;
    }
    if (newAdminForm.password !== newAdminForm.confirmPassword) {
      setAdminError('Passwords do not match.');
      return;
    }
    const res = await createAdminAccount(newAdminForm);
    if (!res.ok) {
      setAdminError(res.error);
      return;
    }
    setNewAdminForm({
      fullName: '',
      email: '',
      mobileNumber: '',
      password: '',
      confirmPassword: '',
    });
    setShowAddAdminModal(false);
    setActiveTab('admins');
  };

  const handleRejectConfirm = (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (rejectTarget.type === 'donor') {
      reviewDonorVerification(rejectTarget.id, 'Rejected', rejectReason);
    } else if (rejectTarget.type === 'hospital') {
      reviewHospitalVerification(rejectTarget.id, 'Rejected', rejectReason);
    } else if (rejectTarget.type === 'campaign') {
      updateCampaignStatus(rejectTarget.id, 'Cancelled', rejectReason);
    }
    setRejectTarget(null);
    setRejectReason('');
  };

  const kpis = [
    { label: 'Total Donors', value: adminStats?.totalDonors ?? donors.length },
    { label: 'Total Hospitals', value: adminStats?.totalHospitals ?? hospitals.length },
    { label: 'Verified Donors', value: adminStats?.verifiedDonors ?? verifiedDonors.length },
    {
      label: 'Pending Donor Verifications',
      value: adminStats?.pendingDonorVerifications ?? pendingDonors.length,
      highlight: (adminStats?.pendingDonorVerifications ?? pendingDonors.length) > 0,
    },
    { label: 'Verified Hospitals', value: adminStats?.verifiedHospitals ?? verifiedHospitals.length },
    {
      label: 'Pending Hospital Verifications',
      value: adminStats?.pendingHospitalVerifications ?? pendingHospitals.length,
      highlight: (adminStats?.pendingHospitalVerifications ?? pendingHospitals.length) > 0,
    },
    { label: 'Total Emergency Requests', value: adminStats?.totalEmergencyRequests ?? bloodRequests.length },
    { label: 'Accepted Requests', value: adminStats?.acceptedRequests ?? acceptedResponses.length },
    { label: 'Completed Donations', value: adminStats?.completedDonations ?? donationHistory.length },
    { label: 'Total Campaigns', value: adminStats?.totalCampaigns ?? campaigns.length },
    { label: 'Upcoming Campaigns', value: adminStats?.upcomingCampaigns ?? upcomingCampaigns.length },
    {
      label: 'Total Campaign Registrations',
      value: adminStats?.totalCampaignRegistrations ?? activeCampRegistrations.length,
    },
  ];

  const headerAddAdmin = (
    <button
      type="button"
      onClick={() => {
        setAdminError('');
        setShowAddAdminModal(true);
      }}
      className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] text-white text-xs font-semibold shadow-sm transition-colors"
    >
      <UserPlus className="w-3.5 h-3.5" />
      Add Administrator
    </button>
  );

  return (
    <DashboardLayout
      roleLabel="Administrator"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onViewNotifications={() => setActiveTab('audit')}
      headerExtra={headerAddAdmin}
    >
      {/* TAB 1: ADMIN OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {kpis.map((kpi) => (
              <div
                key={kpi.label}
                className={`rounded-2xl border p-4.5 bg-white ${
                  kpi.highlight ? 'border-amber-300 bg-amber-50/40' : 'border-[#E7E4DC]'
                }`}
              >
                <p className="text-xs text-[#525866]">{kpi.label}</p>
                <p
                  className={`font-display text-2xl font-extrabold mt-1 ${
                    kpi.highlight ? 'text-amber-700' : 'text-[#15171A]'
                  }`}
                >
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          {/* Pending Queues Quick View */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl border border-[#E7E4DC] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#15171A]">
                  Pending Donor Verifications ({pendingDonors.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('donors')}
                  className="text-xs font-semibold text-[#EE4B56] hover:underline"
                >
                  Manage all →
                </button>
              </div>
              {pendingDonors.length === 0 ? (
                <p className="text-xs text-[#868C98]">All donor blood group reports are reviewed.</p>
              ) : (
                pendingDonors.map((d) => {
                  const u = users.find((usr) => usr._id === d.userId);
                  return (
                    <div
                      key={d._id}
                      className="p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#EFECE6] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <BloodGroupBadge group={d.bloodGroup || '?'} />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#15171A] truncate">{u?.name}</p>
                          <p className="text-xs text-[#525866] truncate">
                            {d.city} · {d.verificationDocument?.fileName || 'No file'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('donors')}
                        className="px-3 py-1.5 rounded-xl bg-white border border-[#E2DFD7] text-xs font-semibold shrink-0"
                      >
                        Review
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="bg-white rounded-3xl border border-[#E7E4DC] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#15171A]">
                  Pending Hospital Verifications ({pendingHospitals.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('hospitals')}
                  className="text-xs font-semibold text-[#EE4B56] hover:underline"
                >
                  Manage all →
                </button>
              </div>
              {pendingHospitals.length === 0 ? (
                <p className="text-xs text-[#868C98]">All hospital registrations are reviewed.</p>
              ) : (
                pendingHospitals.map((h) => (
                  <div
                    key={h._id}
                    className="p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#EFECE6] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-[#15171A] truncate">{h.hospitalName}</p>
                        <StatusBadge status={h.hospitalType} />
                      </div>
                      <p className="text-xs text-[#525866] truncate">
                        Reg #{h.registrationNumber} · {h.city}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('hospitals')}
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#E2DFD7] text-xs font-semibold shrink-0"
                    >
                      Review
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DONOR MANAGEMENT */}
      {activeTab === 'donors' && (
        <div className="bg-white rounded-3xl border border-[#E7E4DC] overflow-hidden">
          <div className="px-6 py-5 border-b border-[#EFECE6] bg-[#FAF9F6]">
            <h2 className="font-display text-lg font-bold text-[#15171A]">
              Donor Management &amp; Blood Group Verification
            </h2>
            <p className="text-xs text-[#525866]">
              Inspect uploaded diagnostic blood reports, approve or reject verification, and manage
              donor accounts.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFECE6] text-[11px] font-bold uppercase tracking-wider text-[#868C98] bg-[#FAF9F6]">
                  <th className="py-3.5 px-5">Donor</th>
                  <th className="py-3.5 px-5">Location</th>
                  <th className="py-3.5 px-5">Availability</th>
                  <th className="py-3.5 px-5">Verification</th>
                  <th className="py-3.5 px-5">Account</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6] text-xs">
                {donors.map((d) => {
                  const u = users.find((usr) => usr._id === d.userId);
                  return (
                    <tr key={d._id} className="hover:bg-[#FAF9F6]">
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3">
                          <BloodGroupBadge group={d.bloodGroup || '?'} />
                          <div>
                            <p className="font-bold text-[#15171A]">{u?.name}</p>
                            <p className="text-[#525866]">
                              {u?.email} · {d.mobileNumber || u?.mobileNumber}
                            </p>
                            <p className="text-[11px] text-[#868C98]">
                              {d.gender || 'Gender unset'}
                              {d.dateOfBirth ? ` · DOB ${formatDate(d.dateOfBirth)}` : ''}
                              {d.lastDonationDate ? ` · Last donated ${formatDate(d.lastDonationDate)}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-5 text-[#525866]">
                        {d.city}, {d.district}
                      </td>
                      <td className="py-4 px-5">
                        <StatusBadge status={d.availability} />
                      </td>
                      <td className="py-4 px-5">
                        <StatusBadge status={d.verificationStatus} dot />
                      </td>
                      <td className="py-4 px-5">
                        <StatusBadge status={u?.accountStatus || 'active'} />
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {d.verificationDocument && (
                            <button
                              type="button"
                              onClick={() =>
                                setDocPreview({
                                  doc: d.verificationDocument,
                                  entityType: 'Donor',
                                  entityName: u?.name,
                                  extraMeta: {
                                    bloodGroup: d.bloodGroup,
                                    status: d.verificationStatus,
                                  },
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2DFD7] hover:bg-white font-semibold"
                            >
                              <Eye className="w-3.5 h-3.5" /> Report
                            </button>
                          )}
                          {d.verificationStatus !== 'Verified' && (
                            <button
                              type="button"
                              onClick={() => reviewDonorVerification(d._id, 'Verified')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                            </button>
                          )}
                          {d.verificationStatus !== 'Rejected' && (
                            <button
                              type="button"
                              onClick={() =>
                                setRejectTarget({ type: 'donor', id: d._id, name: u?.name })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Reject
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleAccountStatus(u._id)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#E2DFD7] text-[#525866] hover:text-[#15171A] font-semibold"
                          >
                            {u?.accountStatus?.toLowerCase() === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: HOSPITAL MANAGEMENT */}
      {activeTab === 'hospitals' && (
        <div className="bg-white rounded-3xl border border-[#E7E4DC] overflow-hidden">
          <div className="px-6 py-5 border-b border-[#EFECE6] bg-[#FAF9F6]">
            <h2 className="font-display text-lg font-bold text-[#15171A]">
              Hospital Management &amp; Registration Verification
            </h2>
            <p className="text-xs text-[#525866]">
              Review government and private hospital registration certificates before permitting
              emergency requests and camps.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFECE6] text-[11px] font-bold uppercase tracking-wider text-[#868C98] bg-[#FAF9F6]">
                  <th className="py-3.5 px-5">Hospital</th>
                  <th className="py-3.5 px-5">Type</th>
                  <th className="py-3.5 px-5">Reg. Number</th>
                  <th className="py-3.5 px-5">Verification</th>
                  <th className="py-3.5 px-5">Account</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6] text-xs">
                {hospitals.map((h) => {
                  const u = users.find((usr) => usr._id === h.userId);
                  return (
                    <tr key={h._id} className="hover:bg-[#FAF9F6]">
                      <td className="py-4 px-5">
                        <p className="font-bold text-[#15171A]">{h.hospitalName}</p>
                        <p className="text-[#525866]">
                          {h.city}, {h.state} · {h.officialEmail || u?.email}
                        </p>
                        <p className="text-[11px] text-[#868C98]">
                          Contact: {u?.name || '—'}
                          {h.verifiedBy?.name ? ` · Verified by ${h.verifiedBy.name}` : ''}
                        </p>
                      </td>
                      <td className="py-4 px-5">
                        <StatusBadge status={h.hospitalType} />
                      </td>
                      <td className="py-4 px-5 font-mono text-[#15171A]">
                        {h.registrationNumber}
                      </td>
                      <td className="py-4 px-5">
                        <StatusBadge status={h.verificationStatus} dot />
                      </td>
                      <td className="py-4 px-5">
                        <StatusBadge status={u?.accountStatus || 'active'} />
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {h.registrationDocument && (
                            <button
                              type="button"
                              onClick={() =>
                                setDocPreview({
                                  doc: h.registrationDocument,
                                  entityType: 'Hospital',
                                  entityName: h.hospitalName,
                                  extraMeta: {
                                    regNumber: h.registrationNumber,
                                    hospitalType: h.hospitalType,
                                    status: h.verificationStatus,
                                  },
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2DFD7] hover:bg-white font-semibold"
                            >
                              <Eye className="w-3.5 h-3.5" /> License
                            </button>
                          )}
                          {h.verificationStatus !== 'Verified' && (
                            <button
                              type="button"
                              onClick={() => reviewHospitalVerification(h._id, 'Verified')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                            </button>
                          )}
                          {h.verificationStatus !== 'Rejected' && (
                            <button
                              type="button"
                              onClick={() =>
                                setRejectTarget({
                                  type: 'hospital',
                                  id: h._id,
                                  name: h.hospitalName,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Reject
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleAccountStatus(u._id)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#E2DFD7] text-[#525866] hover:text-[#15171A] font-semibold"
                          >
                            {u?.accountStatus?.toLowerCase() === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: EMERGENCY REQUEST MONITORING */}
      {activeTab === 'requests' && (
        <div className="bg-white rounded-3xl border border-[#E7E4DC] overflow-hidden">
          <div className="px-6 py-5 border-b border-[#EFECE6] bg-[#FAF9F6]">
            <h2 className="font-display text-lg font-bold text-[#15171A]">
              Emergency Request Monitoring
            </h2>
            <p className="text-xs text-[#525866]">
              Monitor all emergency blood requests, donor responses, and fulfillment across hospitals.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFECE6] text-[11px] font-bold uppercase tracking-wider text-[#868C98] bg-[#FAF9F6]">
                  <th className="py-3.5 px-5">Blood Group</th>
                  <th className="py-3.5 px-5">Hospital</th>
                  <th className="py-3.5 px-5">Department &amp; Units</th>
                  <th className="py-3.5 px-5">Urgency</th>
                  <th className="py-3.5 px-5">Responses</th>
                  <th className="py-3.5 px-5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6] text-xs">
                {bloodRequests.map((req) => {
                  const hosp = hospitals.find((h) => h._id === req.hospitalId);
                  const resps = requestResponses.filter((r) => r.requestId === req._id);
                  const acc = resps.filter((r) => r.responseStatus === 'Accepted').length;
                  return (
                    <tr key={req._id} className="hover:bg-[#FAF9F6]">
                      <td className="py-4 px-5">
                        <BloodGroupBadge group={req.bloodGroup} />
                      </td>
                      <td className="py-4 px-5">
                        <p className="font-bold text-[#15171A]">{hosp?.hospitalName}</p>
                        <StatusBadge status={hosp?.hospitalType} className="mt-1" />
                      </td>
                      <td className="py-4 px-5">
                        <p className="font-semibold text-[#15171A]">{req.department}</p>
                        <p className="text-[#525866]">
                          {req.unitsRequired} unit(s) · Needed {formatDate(req.requiredDate)}
                        </p>
                      </td>
                      <td className="py-4 px-5">
                        <StatusBadge status={req.urgency} dot />
                      </td>
                      <td className="py-4 px-5 text-[#525866]">
                        <strong className="text-[#15171A]">{acc}</strong> accepted / {resps.length}{' '}
                        sent
                      </td>
                      <td className="py-4 px-5">
                        <StatusBadge status={req.requestStatus} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: CAMPAIGN MANAGEMENT */}
      {activeTab === 'campaigns' && (
        <div className="bg-white rounded-3xl border border-[#E7E4DC] overflow-hidden">
          <div className="px-6 py-5 border-b border-[#EFECE6] bg-[#FAF9F6]">
            <h2 className="font-display text-lg font-bold text-[#15171A]">
              Campaign Management &amp; Monitoring
            </h2>
            <p className="text-xs text-[#525866]">
              Verify organizing hospitals, inspect campaign participants, or cancel inappropriate
              campaigns.
            </p>
          </div>
          <div className="divide-y divide-[#EFECE6]">
            {campaigns.map((camp) => {
              const hosp = hospitals.find((h) => h._id === camp.hospitalId);
              const parts = campaignParticipants.filter(
                (cp) => cp.campaignId === camp._id && cp.participationStatus !== 'Cancelled'
              );
              return (
                <div
                  key={camp._id}
                  className="p-6 flex flex-wrap items-center justify-between gap-4 hover:bg-[#FAF9F6]"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold text-[#15171A]">
                        {camp.campaignName}
                      </h3>
                      <StatusBadge status={camp.campaignStatus} dot />
                      <StatusBadge status={hosp?.verificationStatus || 'Pending'} />
                    </div>
                    <p className="text-xs text-[#525866]">
                      Organized by <strong className="text-[#15171A]">{hosp?.hospitalName}</strong> (
                      {hosp?.hospitalType}) · {camp.venue}, {camp.city}
                    </p>
                    <p className="text-xs text-[#525866]">
                      {formatDate(camp.campaignDate)} · {formatTime12h(camp.startTime)} –{' '}
                      {formatTime12h(camp.endTime)} ·{' '}
                      <strong className="text-[#EE4B56]">{parts.length} participants</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCampParticipantsId(camp._id)}
                      className="px-3.5 py-2 rounded-xl border border-[#E2DFD7] bg-white text-xs font-semibold hover:border-[#EE4B56]"
                    >
                      View Participants ({parts.length})
                    </button>
                    {camp.campaignStatus === 'Published' && (
                      <button
                        type="button"
                        onClick={() =>
                          setRejectTarget({
                            type: 'campaign',
                            id: camp._id,
                            name: camp.campaignName,
                          })
                        }
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" /> Cancel Campaign
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 6: OFFICIAL DONATION HISTORY */}
      {activeTab === 'donations' && (
        <div className="bg-white rounded-3xl border border-[#E7E4DC] overflow-hidden">
          <div className="px-6 py-5 border-b border-[#EFECE6] bg-[#FAF9F6]">
            <h2 className="font-display text-lg font-bold text-[#15171A]">
              Official Donation History Ledger
            </h2>
            <p className="text-xs text-[#525866]">
              Only hospital-confirmed completed donations enter the official LifeLink donation
              history.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFECE6] text-[11px] font-bold uppercase tracking-wider text-[#868C98] bg-[#FAF9F6]">
                  <th className="py-3.5 px-5">Donor Name</th>
                  <th className="py-3.5 px-5">Blood Group</th>
                  <th className="py-3.5 px-5">Hospital Name</th>
                  <th className="py-3.5 px-5">Related Request</th>
                  <th className="py-3.5 px-5">Donation Date</th>
                  <th className="py-3.5 px-5">Units</th>
                  <th className="py-3.5 px-5">Confirmation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6] text-xs">
                {donationHistory.map((dh) => {
                  const donor = donors.find((d) => d._id === dh.donorId);
                  const donorUser = users.find((u) => u._id === donor?.userId);
                  const hosp = hospitals.find((h) => h._id === dh.hospitalId);
                  const req = bloodRequests.find((r) => r._id === dh.requestId);
                  return (
                    <tr key={dh._id} className="hover:bg-[#FAF9F6]">
                      <td className="py-4 px-5 font-bold text-[#15171A]">{donorUser?.name}</td>
                      <td className="py-4 px-5">
                        <BloodGroupBadge group={donor?.bloodGroup} size="sm" />
                      </td>
                      <td className="py-4 px-5 text-[#15171A]">{hosp?.hospitalName}</td>
                      <td className="py-4 px-5 text-[#525866]">
                        {req?.department || dh.requestId}
                      </td>
                      <td className="py-4 px-5 text-[#525866]">{formatDate(dh.donationDate)}</td>
                      <td className="py-4 px-5 font-bold text-[#15171A]">{dh.unitsDonated}</td>
                      <td className="py-4 px-5">
                        <StatusBadge status={dh.confirmationStatus} dot />
                        {dh.confirmedBy?.name && (
                          <p className="text-[10px] text-[#868C98] mt-1">
                            By {dh.confirmedBy.name}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6.5: ADMIN TEAM */}
      {activeTab === 'admins' && (
        <div className="bg-white rounded-3xl border border-[#E7E4DC] overflow-hidden">
          <div className="px-6 py-5 border-b border-[#EFECE6] bg-[#FAF9F6] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#15171A]">
                Administrator Team ({admins.length})
              </h2>
              <p className="text-xs text-[#525866]">
                Manage authorized platform administrators. Only existing signed-in administrators can
                add new admins.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setAdminError('');
                setShowAddAdminModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] text-white text-xs font-semibold shadow-sm"
            >
              <UserPlus className="w-3.5 h-3.5" /> Add Administrator
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EFECE6] text-[11px] font-bold uppercase tracking-wider text-[#868C98] bg-[#FAF9F6]">
                  <th className="py-3.5 px-5">Name</th>
                  <th className="py-3.5 px-5">Email</th>
                  <th className="py-3.5 px-5">Mobile Number</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5">Added On</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6] text-xs">
                {admins.map((adm) => (
                  <tr key={adm._id} className="hover:bg-[#FAF9F6]">
                    <td className="py-4 px-5 font-bold text-[#15171A]">
                      {adm.name}
                      {adm._id === currentUser?._id && (
                        <span className="ml-2 px-2 py-0.5 rounded-full bg-[#FFF1F2] text-[#EE4B56] text-[10px] font-semibold">
                          You
                        </span>
                      )}
                    </td>
                    <td className="py-4 px-5 text-[#525866]">{adm.email}</td>
                    <td className="py-4 px-5 text-[#525866]">{adm.mobileNumber}</td>
                    <td className="py-4 px-5">
                      <StatusBadge status={adm.accountStatus || 'active'} dot />
                    </td>
                    <td className="py-4 px-5 text-[#525866]">{formatDate(adm.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 7: NOTIFICATIONS & AUDIT LOGS */}
      {activeTab === 'audit' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 bg-white rounded-3xl border border-[#E7E4DC] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EFECE6] bg-[#FAF9F6] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#EE4B56]" />
                <h3 className="font-display text-base font-bold text-[#15171A]">
                  Admin Notifications
                </h3>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markAllNotificationsRead(currentUser._id)}
                  className="text-xs font-semibold text-[#EE4B56] hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>
            <div className="divide-y divide-[#EFECE6] max-h-[520px] overflow-y-auto">
              {myNotifications.map((n) => (
                <div
                  key={n._id}
                  onClick={() => markNotificationRead(n._id)}
                  className={`px-5 py-4 cursor-pointer hover:bg-[#FAF9F6] ${
                    !n.isRead ? 'bg-[#FFF8F8]' : ''
                  }`}
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#EE4B56]">
                    {n.notificationType}
                  </span>
                  <p className="text-xs font-bold text-[#15171A] mt-0.5">{n.title}</p>
                  <p className="text-xs text-[#525866] mt-0.5">{n.message}</p>
                  <p className="text-[10px] text-[#868C98] mt-1">{formatDateTime(n.createdAt)}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 bg-white rounded-3xl border border-[#E7E4DC] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EFECE6] bg-[#FAF9F6] flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-[#EE4B56]" />
              <h3 className="font-display text-base font-bold text-[#15171A]">
                Administrative Audit Logs
              </h3>
            </div>
            <div className="divide-y divide-[#EFECE6] max-h-[520px] overflow-y-auto">
              {auditLogs.map((log) => (
                <div key={log._id} className="px-5 py-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#15171A]">{log.action}</span>
                    <span className="text-[10px] text-[#868C98]">
                      {formatDateTime(log.timestamp)}
                    </span>
                  </div>
                  <p className="text-xs text-[#525866]">
                    Target: <strong className="text-[#15171A]">{log.targetName}</strong> (
                    {log.targetType})
                  </p>
                  <p className="text-[11px] text-[#868C98]">
                    {log.details} · By {log.adminName}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Document Inspection Modal */}
      <DocumentPreviewModal
        isOpen={Boolean(docPreview)}
        onClose={() => setDocPreview(null)}
        doc={docPreview?.doc}
        entityType={docPreview?.entityType}
        entityName={docPreview?.entityName}
        extraMeta={docPreview?.extraMeta}
      />

      {/* Reject / Cancel Reason Modal */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => {
          setRejectTarget(null);
          setRejectReason('');
        }}
        title={
          rejectTarget?.type === 'campaign'
            ? `Cancel Campaign: ${rejectTarget?.name}`
            : `Reject Verification: ${rejectTarget?.name}`
        }
        subtitle="Provide a clear reason for the audit log and user notification"
      >
        <form onSubmit={handleRejectConfirm} className="space-y-4">
          <textarea
            rows={3}
            required
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Enter reason (e.g. Blurry lab report / Incomplete registration seal / Policy violation)..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              className="px-4 py-2 rounded-xl border border-[#E2DFD7] text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
            >
              Confirm Action
            </button>
          </div>
        </form>
      </Modal>

      {/* Campaign Participants Modal */}
      <Modal
        isOpen={Boolean(campParticipantsId)}
        onClose={() => setCampParticipantsId(null)}
        title="Campaign Participants"
        subtitle="Verified participant roster"
      >
        <div className="divide-y divide-[#EFECE6]">
          {campaignParticipants
            .filter((cp) => cp.campaignId === campParticipantsId)
            .map((cp) => {
              const donor = donors.find((d) => d._id === cp.donorId);
              const u = users.find((usr) => usr._id === donor?.userId);
              return (
                <div key={cp._id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <BloodGroupBadge group={donor?.bloodGroup} size="sm" />
                    <div>
                      <p className="text-sm font-bold text-[#15171A]">{u?.name}</p>
                      <p className="text-xs text-[#525866]">{donor?.city}</p>
                    </div>
                  </div>
                  <StatusBadge status={cp.participationStatus} />
                </div>
              );
            })}
        </div>
      </Modal>
      {/* Add Administrator Modal */}
      <Modal
        isOpen={showAddAdminModal}
        onClose={() => setShowAddAdminModal(false)}
        title="Add New Administrator"
        subtitle="Provision a co-administrator who can sign in via the Admin Portal"
      >
        <form onSubmit={handleAddAdmin} className="space-y-4">
          {adminError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {adminError}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-[#525866] mb-1.5">Full Name</label>
            <input
              type="text"
              required
              value={newAdminForm.fullName}
              onChange={(e) => setNewAdminForm({ ...newAdminForm, fullName: e.target.value })}
              placeholder="Dr. Kavita Rao"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Official Email
              </label>
              <input
                type="email"
                required
                value={newAdminForm.email}
                onChange={(e) => setNewAdminForm({ ...newAdminForm, email: e.target.value })}
                placeholder="kavita.admin@lifelink.org"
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
                value={newAdminForm.mobileNumber}
                onChange={(e) =>
                  setNewAdminForm({ ...newAdminForm, mobileNumber: e.target.value })
                }
                placeholder="+91 98450 11223"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">Password</label>
              <input
                type="password"
                required
                value={newAdminForm.password}
                onChange={(e) => setNewAdminForm({ ...newAdminForm, password: e.target.value })}
                placeholder="Min. 6 characters"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Confirm Password
              </label>
              <input
                type="password"
                required
                value={newAdminForm.confirmPassword}
                onChange={(e) =>
                  setNewAdminForm({ ...newAdminForm, confirmPassword: e.target.value })
                }
                placeholder="Re-enter password"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddAdminModal(false)}
              className="px-4 py-2 rounded-xl border border-[#E2DFD7] text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] text-white text-xs font-semibold"
            >
              Create Administrator
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
