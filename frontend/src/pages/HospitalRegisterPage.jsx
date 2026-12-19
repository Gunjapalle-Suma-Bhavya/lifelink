import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, FileCheck2, MapPin, Upload } from 'lucide-react';
import { Logo } from '../components/common/Logo';
import { useLifeLink } from '../context/LifeLinkContext';
import { validateDocumentFile } from '../utils/helpers';

export function HospitalRegisterPage() {
  const { registerHospital, pushToast } = useLifeLink();
  const navigate = useNavigate();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const mobilePattern = /^(\+91|91)?[6-9]\d{9}$/;
  const [form, setForm] = useState({
    hospitalName: '',
    contactPersonName: '',
    hospitalType: 'Government',
    email: '',
    mobileNumber: '',
    address: '',
    city: '',
    district: '',
    stateName: '',
    lat: '',
    lng: '',
    registrationNumber: '',
    password: '',
    confirmPassword: '',
  });
  const [docMeta, setDocMeta] = useState(null);
  const [docFile, setDocFile] = useState(null);
  const [error, setError] = useState('');

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      pushToast('GPS Unavailable', 'Browser geolocation is not supported.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          lat: pos.coords.latitude.toFixed(4),
          lng: pos.coords.longitude.toFixed(4),
        }));
        pushToast('Location Captured', 'Hospital GPS coordinates populated.', 'success');
      },
      () => pushToast('Location Denied', 'Enter coordinates manually or continue with default.', 'info')
    );
  };

  const handleFileChange = (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const validation = validateDocumentFile(file);
    if (!validation.valid) {
      setError(validation.error);
      setDocMeta(null);
      setDocFile(null);
      return;
    }
    setDocFile(file);
    setDocMeta({
      ...validation.meta,
      issuingAuthority:
        form.hospitalType === 'Government'
          ? 'State Health & Family Welfare Dept'
          : 'Clinical Establishments Regulatory Authority',
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const hospitalName = form.hospitalName.trim();
    const contactPersonName = form.contactPersonName.trim();
    const email = form.email.trim();
    const normalizedMobile = form.mobileNumber.replace(/[^\d+]/g, '');
    const registrationNumber = form.registrationNumber.trim();

    if (hospitalName.length < 2 || hospitalName.length > 150) {
      setError('Hospital name must be between 2 and 150 characters.');
      return;
    }
    if (contactPersonName.length < 2 || contactPersonName.length > 100) {
      setError('Contact person name must be between 2 and 100 characters.');
      return;
    }
    if (!emailPattern.test(email) || email.length > 254) {
      setError('Please enter a valid official email address.');
      return;
    }
    if (!mobilePattern.test(normalizedMobile)) {
      setError('Please enter a valid Indian mobile number (10 digits, optionally starting with +91).');
      return;
    }
    if (
      !form.address.trim() ||
      !form.city.trim() ||
      !form.district.trim() ||
      !form.stateName.trim()
    ) {
      setError('Address, city, district, and state are required.');
      return;
    }
    if (registrationNumber.length < 3 || registrationNumber.length > 80) {
      setError('Hospital registration number must be between 3 and 80 characters.');
      return;
    }
    if (form.lat !== '' || form.lng !== '') {
      const lat = Number(form.lat);
      const lng = Number(form.lng);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        setError('Please enter valid GPS coordinates (latitude -90 to 90, longitude -180 to 180).');
        return;
      }
    }
    if (!docFile || !docMeta) {
      setError('Please upload a supporting hospital registration document (PDF, JPG, PNG, or WEBP).');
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
      setError('Passwords do not match.');
      return;
    }
    const res = await registerHospital({ ...form, registrationDocument: docMeta, file: docFile });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    navigate('/hospital');
  };

  return (
    <div className="min-h-screen bg-[#F4F2EC] flex flex-col justify-between p-4 sm:p-8">
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between">
        <Logo to="/" />
        <Link to="/" className="text-xs sm:text-sm font-semibold text-[#525866] hover:text-[#15171A]">
          ← Back to Home
        </Link>
      </div>

      <div className="max-w-2xl w-full mx-auto my-8 bg-white rounded-3xl border border-[#E7E4DC] p-6 sm:p-9 shadow-sm">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF1F2] text-[#D93844] text-xs font-semibold">
          <Building2 className="w-3.5 h-3.5" /> Hospital Registration
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#15171A] mt-3">
          Register Your Hospital or Blood Bank
        </h1>
        <p className="text-sm text-[#525866] mt-1">
          Both Government and Private hospitals are supported. Administrator verification is required
          before publishing emergency requests or campaigns.
        </p>

        {error && (
          <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Hospital Name
              </label>
              <input
                type="text"
                required
                value={form.hospitalName}
                onChange={(e) => setForm({ ...form, hospitalName: e.target.value })}
                placeholder="City General Hospital"
                className="w-full px-4 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Hospital Type
              </label>
              <select
                value={form.hospitalType}
                onChange={(e) => setForm({ ...form, hospitalType: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm bg-white focus:outline-none focus:border-[#EE4B56]"
              >
                <option value="Government">Government</option>
                <option value="Private">Private</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Contact Person Name
              </label>
              <input
                type="text"
                required
                value={form.contactPersonName}
                onChange={(e) => setForm({ ...form, contactPersonName: e.target.value })}
                placeholder="Dr. Ramesh Rao"
                className="w-full px-4 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Official Email
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="bloodbank@hospital.org"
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
                value={form.mobileNumber}
                onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                placeholder="+91 98450 22974"
                className="w-full px-4 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#525866] mb-1.5">Address</label>
            <input
              type="text"
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Victoria Hospital Campus, Fort Road"
              className="w-full px-4 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">City</label>
              <input
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="Bengaluru"
                className="w-full px-4 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">District</label>
              <input
                type="text"
                required
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                placeholder="Bengaluru Urban"
                className="w-full px-4 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">State</label>
              <input
                type="text"
                required
                value={form.stateName}
                onChange={(e) => setForm({ ...form, stateName: e.target.value })}
                placeholder="Karnataka"
                className="w-full px-4 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Latitude (Optional)
              </label>
              <input
                type="number"
                step="any"
                value={form.lat}
                onChange={(e) => setForm({ ...form, lat: e.target.value })}
                placeholder="12.9716"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Longitude (Optional)
              </label>
              <input
                type="number"
                step="any"
                value={form.lng}
                onChange={(e) => setForm({ ...form, lng: e.target.value })}
                placeholder="77.5946"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
            <button
              type="button"
              onClick={handleCaptureGps}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#E2DFD7] bg-[#FAF9F6] hover:border-[#EE4B56] text-xs font-semibold text-[#15171A]"
            >
              <MapPin className="w-3.5 h-3.5 text-[#EE4B56]" /> Use Hospital GPS
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Hospital Registration Number
              </label>
              <input
                type="text"
                required
                value={form.registrationNumber}
                onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                placeholder="GOV-KA-BLR-0194"
                className="w-full px-4 py-2.5 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                Supporting Registration Document
              </label>
              <label className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl border border-dashed border-[#D5D1C8] bg-[#FAF9F6] hover:border-[#EE4B56] cursor-pointer text-xs">
                <span className="flex items-center gap-2 truncate text-[#525866]">
                  {docMeta ? (
                    <>
                      <FileCheck2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="truncate font-semibold text-[#15171A]">{docMeta.fileName}</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 text-[#EE4B56] shrink-0" />
                      <span>Upload PDF / JPG / PNG (max 5MB)</span>
                    </>
                  )}
                </span>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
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
            Submit Hospital Registration <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#EFECE6] flex flex-wrap items-center justify-between gap-2 text-xs text-[#525866]">
          <span>
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-[#EE4B56] hover:underline">
              Login here
            </Link>
          </span>
          <Link to="/register/donor" className="font-semibold text-[#15171A] hover:underline">
            Donor Registration →
          </Link>
        </div>
      </div>

      <div className="text-center text-xs text-[#868C98]">
        Submitted registration certificates are stored securely for administrator verification.
      </div>
    </div>
  );
}
