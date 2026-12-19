import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { Logo } from '../components/common/Logo';
import { useLifeLink } from '../context/LifeLinkContext';

export function AdminAuthPage() {
  const { login, logout } = useLifeLink();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    const res = await login(loginForm.email, loginForm.password);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    if (res.user.role !== 'admin') {
      logout();
      setError('This portal is restricted to Administrator accounts. Please use the standard Login page.');
      return;
    }
    navigate('/admin');
  };

  return (
    <div className="min-h-screen bg-[#F4F2EC] flex flex-col justify-between p-4 sm:p-8">
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between">
        <Logo to="/" />
        <div className="flex items-center gap-4 text-xs sm:text-sm font-semibold text-[#525866]">
          <Link to="/login" className="hover:text-[#15171A]">
            Donor / Hospital Login
          </Link>
          <Link to="/" className="hover:text-[#15171A]">
            ← Back to Home
          </Link>
        </div>
      </div>

      <div className="max-w-md w-full mx-auto my-8 bg-white rounded-3xl border border-[#E7E4DC] p-6 sm:p-9 shadow-sm">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#15171A] text-white text-xs font-semibold">
          <ShieldCheck className="w-3.5 h-3.5 text-[#EE4B56]" /> Administrator Portal
        </span>

        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#15171A] mt-4">
          Administrator Sign In
        </h1>
        <p className="text-xs sm:text-sm text-[#525866] mt-1">
          Access donor verification, hospital licensing, campaign monitoring, audit logs, and
          administrator team management.
        </p>

        {error && (
          <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#525866] mb-1.5">
              Administrator Email
            </label>
            <input
              type="email"
              required
              value={loginForm.email}
              onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
              placeholder="sumabhavya@lifelink.org"
              className="w-full px-4 py-3 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#525866] mb-1.5">Password</label>
            <input
              type="password"
              required
              value={loginForm.password}
              onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
              placeholder="••••••••"
              className="w-full px-4 py-3 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
            />
          </div>
          <button
            type="submit"
            className="w-full py-3.5 rounded-xl bg-[#15171A] hover:bg-[#2A2E34] text-white text-sm font-semibold transition-all flex items-center justify-center gap-2"
          >
            <Lock className="w-4 h-4 text-[#EE4B56]" />
            Sign In to Admin Dashboard
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#EFECE6] text-xs text-[#525866]">
          Additional administrators can be added inside the <strong>Admin Team</strong> tab after
          signing in.
        </div>
      </div>

      <div className="text-center text-xs text-[#868C98]">
        LifeLink Governance · Restricted Administrator Access
      </div>
    </div>
  );
}
