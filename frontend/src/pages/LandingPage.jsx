import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Building2,
  Calendar,
  Droplets,
  HeartHandshake,
  Lock,
  MapPin,
  Menu,
  PhoneCall,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { Logo } from '../components/common/Logo';
import { BloodGroupBadge, StatusBadge } from '../components/common/Badge';
import { useLifeLink } from '../context/LifeLinkContext';
import { BLOOD_GROUPS } from '../data/mockData';
import { formatDate, formatTime12h } from '../utils/helpers';

export function LandingPage() {
  const { currentUser, campaigns, hospitals, donors, publicStats, pushToast } = useLifeLink();
  const navigate = useNavigate();
  const [mobileMenu, setMobileMenu] = useState(false);
  const [activeRoleTab, setActiveRoleTab] = useState('donor');
  const [contactForm, setContactForm] = useState({ name: '', email: '', subject: '', message: '' });

  const publishedCamps = campaigns.filter((c) => c.campaignStatus === 'Published').slice(0, 2);
  const verifiedDonorsCount =
    publicStats?.verifiedDonorsCount || donors.filter((d) => d.verificationStatus === 'Verified').length;
  const verifiedHospitalsCount =
    publicStats?.verifiedHospitalsCount || hospitals.filter((h) => h.verificationStatus === 'Verified').length;

  const dashboardRoute =
    currentUser?.role === 'donor'
      ? '/donor'
      : currentUser?.role === 'hospital'
      ? '/hospital'
      : currentUser?.role === 'admin'
      ? '/admin'
      : '/login';

  const handleContactSubmit = (e) => {
    e.preventDefault();
    pushToast(
      'Message Received',
      'Thank you for reaching out to LifeLink Coordination Support. We will respond shortly.',
      'success'
    );
    setContactForm({ name: '', email: '', subject: '', message: '' });
  };

  return (
    <div className="min-h-screen bg-white text-[#15171A]">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-[#EFECE6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4">
          <Logo to="/" />

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#525866]">
            <a href="#home" className="hover:text-[#15171A] transition-colors">
              Home
            </a>
            <a href="#about" className="hover:text-[#15171A] transition-colors">
              About Us
            </a>
            <a href="#how-it-works" className="hover:text-[#15171A] transition-colors">
              How It Works
            </a>
            <a href="#contact" className="hover:text-[#15171A] transition-colors">
              Contact Us
            </a>
          </nav>

          <div className="hidden lg:flex items-center gap-2.5">
            {currentUser ? (
              <button
                type="button"
                onClick={() => navigate(dashboardRoute)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] text-white text-sm font-semibold shadow-sm shadow-[#EE4B56]/20 transition-all"
              >
                Open {currentUser.role.charAt(0).toUpperCase() + currentUser.role.slice(1)} Dashboard
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <>
                <Link
                  to="/register/donor"
                  className="px-3.5 py-2 rounded-xl text-sm font-semibold text-[#15171A] hover:bg-[#F4F2EC] transition-colors"
                >
                  Register as Donor
                </Link>
                <Link
                  to="/register/hospital"
                  className="px-3.5 py-2 rounded-xl text-sm font-semibold text-[#15171A] border border-[#E2DFD7] hover:bg-[#FAF9F6] transition-colors"
                >
                  Register as Hospital
                </Link>
                <Link
                  to="/login"
                  className="px-5 py-2.5 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] text-white text-sm font-semibold shadow-sm shadow-[#EE4B56]/20 transition-all"
                >
                  Login
                </Link>
                <Link
                  to="/admin/login"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#15171A] hover:bg-[#2A2E34] text-white transition-colors"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#EE4B56]" />
                  Admin Portal
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenu((v) => !v)}
            className="lg:hidden p-2 rounded-xl border border-[#E7E4DC] text-[#15171A]"
            aria-label="Toggle menu"
          >
            {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Nav */}
        {mobileMenu && (
          <div className="lg:hidden border-t border-[#EFECE6] bg-white px-4 py-4 space-y-3">
            <div className="flex flex-col space-y-2 text-sm font-medium text-[#525866]">
              <a href="#home" onClick={() => setMobileMenu(false)} className="py-1.5">
                Home
              </a>
              <a href="#about" onClick={() => setMobileMenu(false)} className="py-1.5">
                About Us
              </a>
              <a href="#how-it-works" onClick={() => setMobileMenu(false)} className="py-1.5">
                How It Works
              </a>
              <a href="#contact" onClick={() => setMobileMenu(false)} className="py-1.5">
                Contact Us
              </a>
            </div>
            <div className="pt-2 border-t border-[#EFECE6] grid grid-cols-1 gap-2">
              <Link
                to="/register/donor"
                className="w-full text-center py-2.5 rounded-xl border border-[#E2DFD7] text-sm font-semibold"
              >
                Register as Donor
              </Link>
              <Link
                to="/register/hospital"
                className="w-full text-center py-2.5 rounded-xl border border-[#E2DFD7] text-sm font-semibold"
              >
                Register as Hospital
              </Link>
              <Link
                to="/login"
                className="w-full text-center py-2.5 rounded-xl bg-[#EE4B56] text-white text-sm font-semibold"
              >
                Login
              </Link>
              <Link
                to="/admin/login"
                className="w-full text-center py-2.5 rounded-xl bg-[#15171A] text-white text-sm font-semibold"
              >
                Admin Portal
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section (Inspired by clean healthcare editorial layout) */}
      <section id="home" className="relative overflow-hidden pt-10 pb-16 sm:pt-16 sm:pb-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFF1F2] border border-[#FECDD3] text-xs font-semibold text-[#D93844]">
              <Sparkles className="w-3.5 h-3.5" />
              Centralized Clinical Blood Coordination
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-[#15171A] leading-[1.08]">
              Every Drop Counts.{' '}
              <span className="text-[#EE4B56]">Every Donor Matters.</span>
            </h1>

            <p className="text-base sm:text-lg text-[#525866] leading-relaxed max-w-xl">
              Connecting blood donors and hospitals to make blood donation coordination easier,
              faster and more accessible.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/register/donor"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] text-white text-sm font-semibold shadow-md shadow-[#EE4B56]/20 transition-all"
              >
                Register as Donor
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/register/hospital"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white hover:bg-[#FAF9F6] text-[#15171A] border border-[#E2DFD7] text-sm font-semibold transition-all"
              >
                <Building2 className="w-4 h-4 text-[#EE4B56]" />
                Register as Hospital
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-4 py-3.5 text-sm font-semibold text-[#525866] hover:text-[#15171A]"
              >
                Sign In →
              </Link>
            </div>

            {/* Trust Stats Row */}
            <div className="pt-6 border-t border-[#EFECE6] grid grid-cols-3 gap-4 max-w-lg">
              <div>
                <p className="font-display text-2xl font-bold text-[#15171A]">
                  {verifiedDonorsCount}+
                </p>
                <p className="text-xs text-[#525866]">Verified Donors</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-[#15171A]">
                  {verifiedHospitalsCount}
                </p>
                <p className="text-xs text-[#525866]">Gov &amp; Private Hospitals</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-[#EE4B56]">8 Groups</p>
                <p className="text-xs text-[#525866]">Document-Verified</p>
              </div>
            </div>
          </div>

          {/* Right-hand Floating Interactive UI Showcase */}
          <div className="lg:col-span-6">
            <div className="relative rounded-[32px] bg-[#F4F2EC] border border-[#E7E4DC] p-5 sm:p-8">
              <div className="grid sm:grid-cols-2 gap-4">
                {/* Floating Card 1: Emergency Request */}
                <div className="bg-white rounded-2xl p-5 border border-[#E7E4DC] shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#EE4B56]">
                      Emergency Request
                    </span>
                    <StatusBadge status="Critical" dot />
                  </div>
                  <div className="flex items-center gap-3">
                    <BloodGroupBadge group="O+" size="lg" />
                    <div>
                      <p className="text-sm font-bold text-[#15171A]">City General Hospital</p>
                      <p className="text-xs text-[#525866]">Government · Trauma ICU</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#F2EFE9] text-xs">
                    <div>
                      <span className="text-[#868C98] block">Units</span>
                      <span className="font-semibold text-[#15171A]">2 Units Required</span>
                    </div>
                    <div>
                      <span className="text-[#868C98] block">Matched</span>
                      <span className="font-semibold text-emerald-700">Verified Donors</span>
                    </div>
                  </div>
                </div>

                {/* Floating Card 2: Verification Ring & Availability */}
                <div className="bg-white rounded-2xl p-5 border border-[#E7E4DC] shadow-sm flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#525866]">Donor Readiness</span>
                    <StatusBadge status="Verified" />
                  </div>
                  <div className="my-4 flex items-center gap-4">
                    <div className="relative w-16 h-16 rounded-full border-4 border-[#EE4B56] flex items-center justify-center shrink-0">
                      <span className="font-display text-sm font-extrabold text-[#15171A]">100%</span>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#15171A]">Lab Report Approved</p>
                      <p className="text-xs text-[#525866]">
                        Available for emergency coordination &amp; camps
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#525866] bg-[#FAF9F6] px-3 py-2 rounded-xl">
                    <span>Privacy Protected</span>
                    <Lock className="w-3.5 h-3.5 text-emerald-600" />
                  </div>
                </div>

                {/* Floating Card 3: Blood Donation Campaign */}
                <div className="sm:col-span-2 bg-white rounded-2xl p-5 border border-[#E7E4DC] shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-[#FFF1F2] text-[#EE4B56] flex items-center justify-center">
                        <Calendar className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-[#15171A]">
                            {publishedCamps[0]?.campaignName || 'Winter Lifeline Blood Drive'}
                          </p>
                          <StatusBadge status="Published" />
                        </div>
                        <p className="text-xs text-[#525866] flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3.5 h-3.5 text-[#EE4B56]" />
                          {publishedCamps[0]?.venue || 'Indiranagar Community Hall'} ·{' '}
                          {formatDate(publishedCamps[0]?.campaignDate || '2026-12-22')}
                        </p>
                      </div>
                    </div>
                    <Link
                      to="/login"
                      className="px-4 py-2 rounded-xl bg-[#15171A] hover:bg-[#2A2E34] text-white text-xs font-semibold transition-colors"
                    >
                      I&apos;m Interested
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Supported Blood Groups Bar */}
      <section className="border-y border-[#EFECE6] bg-[#FAF9F6] py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[#15171A]">
            <Droplets className="w-4.5 h-4.5 text-[#EE4B56]" />
            <span>Supported Verified Blood Groups:</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {BLOOD_GROUPS.map((bg) => (
              <BloodGroupBadge key={bg} group={bg} />
            ))}
          </div>
        </div>
      </section>

      {/* About Us Section */}
      <section id="about" className="py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto space-y-3 mb-14">
            <span className="text-xs font-bold uppercase tracking-widest text-[#EE4B56]">
              About Us
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#15171A]">
              Redefining Hospital &amp; Donor Coordination
            </h2>
            <p className="text-sm sm:text-base text-[#525866] leading-relaxed">
              LifeLink bridges verified blood donors with both government and private hospitals
              through two complementary pillars: urgent emergency dispatch and community blood
              donation camps.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <div className="rounded-3xl bg-[#F4F2EC] border border-[#E7E4DC] p-7 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-white border border-[#E7E4DC] flex items-center justify-center text-[#EE4B56]">
                <Activity className="w-6 h-6" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#15171A]">
                Emergency Blood Requests
              </h3>
              <p className="text-sm text-[#525866] leading-relaxed">
                Verified hospitals create urgent requests by blood group, units, and clinical
                urgency, discovering eligible document-verified donors without exposing private
                contact data prematurely.
              </p>
            </div>

            <div className="rounded-3xl bg-[#F4F2EC] border border-[#E7E4DC] p-7 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-white border border-[#E7E4DC] flex items-center justify-center text-[#EE4B56]">
                <HeartHandshake className="w-6 h-6" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#15171A]">
                Community Donation Camps
              </h3>
              <p className="text-sm text-[#525866] leading-relaxed">
                Hospitals organize local blood donation campaigns, notify nearby registered donors
                by radius, track interest and attendance, and record official completions.
              </p>
            </div>

            <div className="rounded-3xl bg-[#F4F2EC] border border-[#E7E4DC] p-7 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-white border border-[#E7E4DC] flex items-center justify-center text-[#EE4B56]">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#15171A]">
                Clinical Governance &amp; Privacy
              </h3>
              <p className="text-sm text-[#525866] leading-relaxed">
                Every blood group report and hospital license is verified by authorized
                administrators with audit logging. Admin accounts are provisioned strictly through
                secure governance—never public signup.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section (Bento Grid inspired by reference) */}
      <section id="how-it-works" className="py-16 sm:py-24 bg-[#F4F2EC] border-y border-[#E7E4DC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-xl space-y-2">
              <span className="text-xs font-bold uppercase tracking-widest text-[#EE4B56]">
                How It Works
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#15171A]">
                Purpose-Built Workflows For Every Role
              </h2>
            </div>

            <div className="inline-flex p-1.5 rounded-2xl bg-white border border-[#E7E4DC] self-start">
              {[
                { id: 'donor', label: 'For Donors' },
                { id: 'hospital', label: 'For Hospitals' },
                { id: 'admin', label: 'For Administrators' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveRoleTab(tab.id)}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                    activeRoleTab === tab.id
                      ? 'bg-[#EE4B56] text-white shadow-sm'
                      : 'text-[#525866] hover:text-[#15171A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {activeRoleTab === 'donor' && (
            <div className="grid md:grid-cols-3 gap-6">
              {[
                {
                  step: '01',
                  title: 'Register & Upload Proof',
                  desc: 'Create your donor profile, set your blood group and location, and upload a clinical lab report for admin verification.',
                },
                {
                  step: '02',
                  title: 'Manage Availability & Alerts',
                  desc: 'Toggle between Available and Temporarily Unavailable anytime. Receive real-time emergency requests and camp notices.',
                },
                {
                  step: '03',
                  title: 'Respond & Participate',
                  desc: 'Accept or reject individual hospital requests, register interest in nearby camps, and track official donation history.',
                },
              ].map((card) => (
                <div key={card.step} className="bg-white rounded-3xl p-7 border border-[#E7E4DC] space-y-3">
                  <span className="inline-flex px-3 py-1 rounded-full bg-[#FFF1F2] text-[#EE4B56] font-display text-xs font-bold">
                    Step {card.step}
                  </span>
                  <h3 className="font-display text-xl font-bold text-[#15171A]">{card.title}</h3>
                  <p className="text-sm text-[#525866] leading-relaxed">{card.desc}</p>
                </div>
              ))}
            </div>
          )}

          {activeRoleTab === 'hospital' && (
            <div className="grid md:grid-cols-3 gap-6">
              {[
                {
                  step: '01',
                  title: 'Verify Your Hospital',
                  desc: 'Government & Private hospitals register with official registration numbers and licensing documents for admin approval.',
                },
                {
                  step: '02',
                  title: 'Match & Dispatch Requests',
                  desc: 'Create emergency requests, discover verified available donors by blood group and proximity, and send individual requests.',
                },
                {
                  step: '03',
                  title: 'Organize Camps & Confirm',
                  desc: 'Publish blood donation camps to nearby donors, track participant attendance, and confirm official completed donations.',
                },
              ].map((card) => (
                <div key={card.step} className="bg-white rounded-3xl p-7 border border-[#E7E4DC] space-y-3">
                  <span className="inline-flex px-3 py-1 rounded-full bg-[#FFF1F2] text-[#EE4B56] font-display text-xs font-bold">
                    Step {card.step}
                  </span>
                  <h3 className="font-display text-xl font-bold text-[#15171A]">{card.title}</h3>
                  <p className="text-sm text-[#525866] leading-relaxed">{card.desc}</p>
                </div>
              ))}
            </div>
          )}

          {activeRoleTab === 'admin' && (
            <div className="grid md:grid-cols-3 gap-6">
              {[
                {
                  step: '01',
                  title: 'Document Verification',
                  desc: 'Inspect encrypted donor lab reports and hospital registration certificates before granting eligibility.',
                },
                {
                  step: '02',
                  title: 'Platform Monitoring',
                  desc: 'Oversee active emergency requests, donor responses, upcoming camps, and participant counts in real time.',
                },
                {
                  step: '03',
                  title: 'Official Ledger & Audit Logs',
                  desc: 'Review hospital-confirmed donation history and maintain immutable audit logs of all administrative actions.',
                },
              ].map((card) => (
                <div key={card.step} className="bg-white rounded-3xl p-7 border border-[#E7E4DC] space-y-3">
                  <span className="inline-flex px-3 py-1 rounded-full bg-[#FFF1F2] text-[#EE4B56] font-display text-xs font-bold">
                    Step {card.step}
                  </span>
                  <h3 className="font-display text-xl font-bold text-[#15171A]">{card.title}</h3>
                  <p className="text-sm text-[#525866] leading-relaxed">{card.desc}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Live Campaigns Preview */}
      <section className="py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#EE4B56]">
                Community Drives
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#15171A] mt-1">
                Upcoming Blood Donation Camps
              </h2>
            </div>
            <Link
              to="/register/donor"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#EE4B56] hover:text-[#D93844]"
            >
              Join as a donor to participate <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {publishedCamps.map((camp) => {
              const hosp = hospitals.find((h) => h._id === camp.hospitalId);
              return (
                <div
                  key={camp._id}
                  className="rounded-3xl bg-white border border-[#E7E4DC] p-6 sm:p-7 hover:border-[#D5D1C8] transition-all flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge status={hosp?.hospitalType || 'Hospital'} />
                      <StatusBadge status={camp.campaignStatus} dot />
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#15171A]">
                      {camp.campaignName}
                    </h3>
                    <p className="text-sm text-[#525866] leading-relaxed">{camp.description}</p>
                  </div>

                  <div className="pt-4 border-t border-[#EFECE6] flex flex-wrap items-center justify-between gap-3 text-xs text-[#525866]">
                    <div className="space-y-1">
                      <p className="font-semibold text-[#15171A]">{hosp?.hospitalName}</p>
                      <p className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#EE4B56]" />
                        {camp.venue}, {camp.city}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#EE4B56]" />
                        {formatDate(camp.campaignDate)} · {formatTime12h(camp.startTime)} –{' '}
                        {formatTime12h(camp.endTime)}
                      </p>
                    </div>
                    <Link
                      to="/login"
                      className="px-4 py-2.5 rounded-xl bg-[#FAF9F6] hover:bg-[#EE4B56] hover:text-white border border-[#E2DFD7] text-[#15171A] font-semibold transition-colors"
                    >
                      Register Interest
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Contact Us Section */}
      <section id="contact" className="py-16 sm:py-24 bg-[#F4F2EC] border-t border-[#E7E4DC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-5">
            <span className="text-xs font-bold uppercase tracking-widest text-[#EE4B56]">
              Contact Us
            </span>
            <h2 className="font-display text-3xl font-extrabold text-[#15171A]">
              Hospital Onboarding &amp; Coordination Desk
            </h2>
            <p className="text-sm text-[#525866] leading-relaxed">
              Need help verifying a government or private blood bank license, or coordinating
              regional campaigns? Reach out to our clinical onboarding team.
            </p>

            <div className="space-y-3 pt-2 text-sm">
              <div className="flex items-center gap-3 p-4 rounded-2xl bg-white border border-[#E7E4DC]">
                <PhoneCall className="w-5 h-5 text-[#EE4B56]" />
                <div>
                  <p className="font-semibold text-[#15171A]">24×7 Emergency Desk</p>
                  <p className="text-xs text-[#525866]">+91 800 555 0199 · support@lifelink.org</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-4 rounded-2xl bg-white border border-[#E7E4DC]">
                <Users className="w-5 h-5 text-[#EE4B56]" />
                <div>
                  <p className="font-semibold text-[#15171A]">Restricted Admin Provisioning</p>
                  <p className="text-xs text-[#525866]">
                    Administrator accounts are securely provisioned and audited—public admin signup
                    is disabled.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleContactSubmit}
            className="lg:col-span-7 bg-white rounded-3xl border border-[#E7E4DC] p-6 sm:p-8 space-y-4 shadow-sm"
          >
            <h3 className="font-display text-lg font-bold text-[#15171A]">Send an Inquiry</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                  Your Name
                </label>
                <input
                  type="text"
                  required
                  value={contactForm.name}
                  onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                  placeholder="Dr. Arjun Patel"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={contactForm.email}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  placeholder="contact@hospital.org"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">Subject</label>
              <input
                type="text"
                required
                value={contactForm.subject}
                onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                placeholder="Hospital Blood Bank Verification Inquiry"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">Message</label>
              <textarea
                rows={4}
                required
                value={contactForm.message}
                onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                placeholder="Tell us how we can help..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-3 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] text-white text-sm font-semibold shadow-sm transition-colors"
            >
              Send Message
            </button>
          </form>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#15171A] text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <Logo to="/" dark />
            <p className="text-xs text-[#A1A7B3] max-w-md">
              Every Drop Counts. Every Donor Matters. Secure MERN-architecture blood donation &amp;
              hospital coordination platform.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-[#A1A7B3]">
            <a href="#home" className="hover:text-white">
              Home
            </a>
            <a href="#about" className="hover:text-white">
              About Us
            </a>
            <a href="#how-it-works" className="hover:text-white">
              How It Works
            </a>
            <Link to="/register/donor" className="hover:text-white">
              Donor Signup
            </Link>
            <Link to="/register/hospital" className="hover:text-white">
              Hospital Signup
            </Link>
            <Link to="/login" className="hover:text-white">
              Login
            </Link>
            <Link to="/admin/login" className="hover:text-white font-semibold text-white">
              Admin Portal
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
