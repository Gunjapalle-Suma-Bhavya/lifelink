import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Droplets, Lock } from 'lucide-react';
import { Logo } from '../components/common/Logo';
import { useLifeLink } from '../context/LifeLinkContext';

export function LoginPage() {
  const { login, quickDemoLogin } = useLifeLink();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const redirectForRole = (role) => {
    if (role === 'donor') navigate('/donor');
    else if (role === 'hospital') navigate('/hospital');
    else if (role === 'admin') navigate('/admin');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const res = await login(email, password);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    redirectForRole(res.user.role);
  };

  const demoAccounts = [
    {
      userId: 'usr_donor_1',
      label: 'Aarav Sharma',
      sub: 'Verified Donor · O+ · Bengaluru',
      role: 'Donor',
      icon: Droplets,
    },
    {
      userId: 'usr_donor_4',
      label: 'Sneha Kulkarni',
      sub: 'Pending Verification · B-',
      role: 'Donor',
      icon: Droplets,
    },
    {
      userId: 'usr_hosp_1',
      label: 'City General Hospital',
      sub: 'Verified Government Hospital',
      role: 'Hospital',
      icon: Building2,
    },
    {
      userId: 'usr_hosp_3',
      label: 'St. Jude Regional',
      sub: 'Pending Verification · Private',
      role: 'Hospital',
      icon: Building2,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F4F2EC] flex flex-col justify-between p-4 sm:p-8">
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between">
        <Logo to="/" />
        <Link to="/" className="text-xs sm:text-sm font-semibold text-[#525866] hover:text-[#15171A]">
          ← Back to Home
        </Link>
      </div>

      <div className="max-w-5xl w-full mx-auto my-8 grid lg:grid-cols-12 gap-6 items-stretch">
        {/* Login Card */}
        <div className="lg:col-span-6 bg-white rounded-3xl border border-[#E7E4DC] p-6 sm:p-9 shadow-sm flex flex-col justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF1F2] text-[#D93844] text-xs font-semibold">
              <Lock className="w-3.5 h-3.5" /> Role-Based JWT Access
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#15171A] mt-4">
              Sign in to LifeLink
            </h1>
            <p className="text-sm text-[#525866] mt-1">
              Access your Donor, Hospital, or Administrator coordination workspace.
            </p>

            {error && (
              <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.org"
                  className="w-full px-4 py-3 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#525866] mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 rounded-xl border border-[#E2DFD7] text-sm focus:outline-none focus:border-[#EE4B56]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-[#EE4B56] hover:bg-[#D93844] text-white text-sm font-semibold shadow-sm shadow-[#EE4B56]/20 transition-all flex items-center justify-center gap-2"
              >
                Sign In <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          <div className="mt-6 pt-5 border-t border-[#EFECE6] space-y-2 text-xs text-[#525866]">
            <p>
              New to LifeLink?{' '}
              <Link to="/register/donor" className="font-semibold text-[#EE4B56] hover:underline">
                Register as Donor
              </Link>{' '}
              or{' '}
              <Link to="/register/hospital" className="font-semibold text-[#EE4B56] hover:underline">
                Register as Hospital
              </Link>
            </p>
            <p className="text-[11px] text-[#868C98]">
              Administrator?{' '}
              <Link to="/admin/login" className="font-semibold text-[#15171A] hover:underline">
                Open Admin Login Portal →
              </Link>
            </p>
          </div>
        </div>

        {/* One-Click Demo Access Panel */}
        <div className="lg:col-span-6 bg-[#FAF9F6] rounded-3xl border border-[#E7E4DC] p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-[#15171A]">
              Instant Role Explorer (Demo Accounts)
            </h2>
            <p className="text-xs text-[#525866] mt-1">
              Test every SRS workflow immediately—verified donors, pending approvals, government &amp;
              private hospitals, or platform administration.
            </p>

            <div className="mt-5 space-y-2.5">
              {demoAccounts.map((acc) => {
                const Icon = acc.icon;
                return (
                  <button
                    key={acc.userId}
                    type="button"
                    onClick={async () => {
                      const res = await quickDemoLogin(acc.userId);
                      if (res.ok) redirectForRole(res.user.role);
                    }}
                    className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-white border border-[#E7E4DC] hover:border-[#EE4B56] hover:shadow-sm transition-all text-left group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#FFF1F2] text-[#EE4B56] flex items-center justify-center shrink-0">
                        <Icon className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#15171A] truncate">{acc.label}</p>
                        <p className="text-xs text-[#525866] truncate">{acc.sub}</p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-[#F4F2EC] group-hover:bg-[#EE4B56] group-hover:text-white text-[11px] font-semibold text-[#15171A] transition-colors shrink-0">
                      {acc.role} →
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 p-3.5 rounded-2xl bg-white border border-[#E7E4DC] text-[11px] text-[#525866]">
            Demo Passwords (if typing manually): <code className="font-semibold">donor123</code>,{' '}
            <code className="font-semibold">hospital123</code>
          </div>
        </div>
      </div>

      <div className="text-center text-xs text-[#868C98]">
        LifeLink Blood Donation &amp; Hospital Coordination Platform
      </div>
    </div>
  );
}
