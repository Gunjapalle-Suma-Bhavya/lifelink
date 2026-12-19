import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Droplets } from 'lucide-react';
import { Logo } from '../components/common/Logo';
import { useLifeLink } from '../context/LifeLinkContext';
import { BLOOD_GROUPS } from '../data/mockData';

export function DonorRegisterPage() {
  const { registerDonor } = useLifeLink();
  const navigate = useNavigate();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const mobilePattern = /^(\+91|91)?[6-9]\d{9}$/;
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobileNumber: '',
    gender: '',
    dateOfBirth: '',
    bloodGroup: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const fullName = form.fullName.trim();
    const email = form.email.trim();
    const normalizedMobile = form.mobileNumber.replace(/[^\d+]/g, '');

    if (fullName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (fullName.length > 100) {
      setError('Full name must be 100 characters or fewer.');
      return;
    }
    if (!emailPattern.test(email)) {
      setError('Please enter a valid email address, such as name@example.com.');
      return;
    }
    if (email.length > 254) {
      setError('Email address must be 254 characters or fewer.');
      return;
    }
    if (!mobilePattern.test(normalizedMobile)) {
      setError('Please enter a valid Indian mobile number (10 digits, optionally starting with +91).');
      return;
    }
    if (!BLOOD_GROUPS.includes(form.bloodGroup)) {
      setError('Please select a valid blood group.');
      return;
    }
    if (form.password.length < 8 || form.password.length > 128) {
      setError('Password must be between 8 and 128 characters.');
      return;
    }
    if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      setError('Password must contain at least one letter and one number.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Confirm password does not match the password.');
      return;
    }
    const res = await registerDonor(form);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    navigate('/donor');
  };

  return (
    <div className="min-h-screen bg-[#F4F2EC] flex flex-col justify-between p-4 sm:p-8">
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between">
        <Logo to="/" />
        <Link to="/" className="text-xs sm:text-sm font-semibold text-[#525866] hover:text-[#15171A]">
          ← Back to Home
        </Link>
      </div>

      <div className="max-w-xl w-full mx-auto my-8 bg-white rounded-3xl border border-[#E7E4DC] p-6 sm:p-9 shadow-sm">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF1F2] text-[#D93844] text-xs font-semibold">
          <Droplets className="w-3.5 h-3.5" /> Donor Registration
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#15171A] mt-3">
          Become a Verified Donor
        </h1>
        <p className="text-sm text-[#525866] mt-1">
          Register your account, then complete your location &amp; blood group proof inside your
          dashboard.
        </p>

        {error && (
          <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#525866] mb-1.5">Full Name</label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              autoComplete="name"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="Aarav Sharma"
              className="w-full px-4 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">Email</label>
              <input
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="aarav@email.com"
                className="w-full px-4 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Mobile Number
              </label>
              <input
                type="tel"
                required
                inputMode="tel"
                maxLength={18}
                autoComplete="tel"
                value={form.mobileNumber}
                onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                placeholder="+91 98204 51209"
                className="w-full px-4 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">Gender</label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm bg-white focus:outline-none focus:border-[#EE4B56]"
              >
                <option value="">Select gender</option>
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
                value={form.dateOfBirth}
                onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Blood Group
              </label>
              <select
                required
                value={form.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2DFD7] text-sm bg-white focus:outline-none focus:border-[#EE4B56]"
              >
                <option value="">Select group</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">Password</label>
              <input
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Min. 8 characters"
                className="w-full px-4 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Confirm Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                placeholder="Re-enter password"
                className="w-full px-4 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] text-white text-sm font-semibold shadow-sm shadow-[#EE4B56]/20 transition-all flex items-center justify-center gap-2"
          >
            Create Donor Account <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#EFECE6] flex flex-wrap items-center justify-between gap-2 text-xs text-[#525866]">
          <span>
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-[#EE4B56] hover:underline">
              Login here
            </Link>
          </span>
          <Link to="/register/hospital" className="font-semibold text-[#15171A] hover:underline">
            Hospital Registration →
          </Link>
        </div>
      </div>

      <div className="text-center text-xs text-[#868C98]">
        Your contact information remains protected and is shared only upon authorized request acceptance.
      </div>
    </div>
  );
}
