import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, User } from 'lucide-react';
import { apiRequest, type SafeUser } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { SeoHead } from '../components/SeoHead';
import { detectIdentifierType } from '../utils/bookingLogic';

interface DemoAccountCard {
  role: 'ADMIN' | 'USER';
  label: string;
  email: string;
  username: string;
  mobile?: string;
  password: string;
}

export function LoginPage() {
  const { loginSession, authRedirectPath, setAuthRedirectPath } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'user' | 'admin'>('user');

  // Devotee login
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Admin login / one-time setup
  const [adminStatus, setAdminStatus] = useState<{ configured: boolean; source: string } | null>(null);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirm, setAdminConfirm] = useState('');

  // Dev-only demo accounts fetched strictly from backend in non-production
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountCard[]>([]);
  const [demoLoadingRole, setDemoLoadingRole] = useState<'ADMIN' | 'USER' | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{ configured: boolean; source: string }>('/api/v1/auth/admin/status')
      .then(setAdminStatus)
      .catch(() => setAdminStatus(null));

    if (!import.meta.env.PROD) {
      apiRequest<{ enabled: boolean; accounts: DemoAccountCard[] }>('/api/v1/auth/demo-accounts')
        .then((res) => {
          if (res.enabled && Array.isArray(res.accounts)) {
            setDemoAccounts(res.accounts);
          }
        })
        .catch(() => setDemoAccounts([]));
    }
  }, []);

  const idKind = identifier.trim() ? detectIdentifierType(identifier) : null;

  async function authenticateUser(loginId: string, loginPass: string) {
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ token: string; user: SafeUser }>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: loginId, password: loginPass }),
      });
      loginSession(res.token, res.user);
      if (res.user.role === 'ADMIN') {
        setAuthRedirectPath(null);
        navigate('/admin/dashboard');
        return;
      }
      const target = authRedirectPath || '/user/dashboard';
      setAuthRedirectPath(null);
      navigate(target);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  async function authenticateAdmin(email: string, pass: string, allowSetup = false) {
    setError(null);
    setSubmitting(true);
    try {
      const isSetup = allowSetup && adminStatus && !adminStatus.configured;
      if (isSetup && pass !== adminConfirm) {
        setError('Passwords do not match.');
        setSubmitting(false);
        return;
      }
      const endpoint = isSetup ? '/api/v1/auth/admin/setup' : '/api/v1/auth/admin/login';
      const res = await apiRequest<{ token: string; user: SafeUser }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ email, password: pass }),
      });
      loginSession(res.token, res.user);
      setAuthRedirectPath(null);
      navigate('/admin/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUserLogin(e: React.FormEvent) {
    e.preventDefault();
    await authenticateUser(identifier, password);
  }

  async function handleAdminSubmit(e: React.FormEvent) {
    e.preventDefault();
    const isDemoAdminInput =
      !import.meta.env.PROD &&
      demoAccounts.some(
        (a) =>
          a.role === 'ADMIN' &&
          (a.email.toLowerCase() === adminEmail.trim().toLowerCase() ||
            a.username.toLowerCase() === adminEmail.trim().toLowerCase())
      );
    await authenticateAdmin(adminEmail, adminPassword, !isDemoAdminInput);
  }

  async function handleDemoLogin(account: DemoAccountCard) {
    setError(null);
    setDemoLoadingRole(account.role);
    try {
      if (account.role === 'ADMIN') {
        setTab('admin');
        setAdminEmail(account.email);
        setAdminPassword(account.password);
        await authenticateAdmin(account.email, account.password, false);
      } else {
        setTab('user');
        setIdentifier(account.email);
        setPassword(account.password);
        await authenticateUser(account.email, account.password);
      }
    } finally {
      setDemoLoadingRole(null);
    }
  }

  const showDemoCards = !import.meta.env.PROD && demoAccounts.length > 0;

  return (
    <>
      <SeoHead
        title="Sign In | Mahakal Seva"
        description="Sign in to your Mahakal Seva devotee portal or administrator dashboard."
      />
      <div className="max-w-[780px] mx-auto px-6 py-14 space-y-8">
        <div className="max-w-[460px] mx-auto bg-white border border-[#E4DCCD] rounded-lg p-8 space-y-6">
          <div className="text-center space-y-1">
            <h1 className="font-display text-3xl font-semibold text-[#221F1D]">Sign In</h1>
            <p className="text-xs text-[#5F564D]">
              Access your puja bookings, family profiles, and live tracking
            </p>
          </div>

          <div className="grid grid-cols-2 p-1 bg-[#F4EFE6] border border-[#E4DCCD] rounded-md" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'user'}
              onClick={() => {
                setTab('user');
                setError(null);
              }}
              className={`py-2 text-xs font-medium rounded transition-colors ${
                tab === 'user' ? 'bg-white text-[#221F1D] shadow-sm' : 'text-[#5F564D]'
              }`}
            >
              Devotee Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'admin'}
              onClick={() => {
                setTab('admin');
                setError(null);
              }}
              className={`py-2 text-xs font-medium rounded transition-colors ${
                tab === 'admin' ? 'bg-white text-[#221F1D] shadow-sm' : 'text-[#5F564D]'
              }`}
            >
              Admin Portal
            </button>
          </div>

          {error && (
            <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 px-3 py-2 rounded-md">
              {error}
            </p>
          )}

          {tab === 'user' ? (
            <form onSubmit={handleUserLogin} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="login-identifier" className="text-xs font-medium text-[#5F564D]">
                    Email, mobile, or username
                  </label>
                  {idKind && (
                    <span className="text-[11px] text-[#7A7065]">Detected: {idKind}</span>
                  )}
                </div>
                <input
                  id="login-identifier"
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="name@example.com or 98260..."
                  className="w-full px-3 py-2.5 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7] focus:outline-none focus:border-[#C2560A]"
                />
              </div>
              <div>
                <label htmlFor="login-password" className="block text-xs font-medium text-[#5F564D] mb-1">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7] focus:outline-none focus:border-[#C2560A]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 text-sm font-medium bg-[#C2560A] hover:bg-[#A64706] disabled:opacity-50 text-white rounded-md transition-colors"
              >
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
              <p className="text-center text-xs text-[#5F564D] pt-2">
                New devotee?{' '}
                <Link to="/register" className="text-[#6E1D31] font-medium hover:underline">
                  Create an account
                </Link>
              </p>
            </form>
          ) : (
            <form onSubmit={handleAdminSubmit} className="space-y-4">
              {adminStatus && !adminStatus.configured && (
                <div className="p-3 bg-[#F4EFE6] border border-[#DED5C5] rounded-md text-xs text-[#4A433B] leading-relaxed">
                  First-run setup: create the initial administrator password once. Public admin signup does not exist after setup locks.
                </div>
              )}
              <div>
                <label htmlFor="admin-email" className="block text-xs font-medium text-[#5F564D] mb-1">
                  Admin email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@mahakalseva.local"
                  className="w-full px-3 py-2.5 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7] focus:outline-none focus:border-[#C2560A]"
                />
              </div>
              <div>
                <label htmlFor="admin-password" className="block text-xs font-medium text-[#5F564D] mb-1">
                  {adminStatus && !adminStatus.configured ? 'Create password (min 8 chars)' : 'Admin password'}
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  minLength={8}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7] focus:outline-none focus:border-[#C2560A]"
                />
              </div>
              {adminStatus && !adminStatus.configured && (
                <div>
                  <label htmlFor="admin-confirm" className="block text-xs font-medium text-[#5F564D] mb-1">
                    Confirm password
                  </label>
                  <input
                    id="admin-confirm"
                    type="password"
                    required
                    minLength={8}
                    value={adminConfirm}
                    onChange={(e) => setAdminConfirm(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7] focus:outline-none focus:border-[#C2560A]"
                  />
                </div>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 text-sm font-medium bg-[#6E1D31] hover:bg-[#571626] disabled:opacity-50 text-white rounded-md transition-colors"
              >
                {submitting
                  ? 'Please wait...'
                  : adminStatus && !adminStatus.configured
                    ? 'Claim Admin Access'
                    : 'Sign In as Admin'}
              </button>
            </form>
          )}
        </div>

        {/* Strictly development-only Demo Login cards fetched from backend */}
        {showDemoCards && (
          <section aria-label="Demo Login Credentials" className="space-y-4">
            <div className="text-center space-y-1">
              <p className="text-xs font-medium text-[#C2560A] uppercase tracking-wide">
                Development Mode Only
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#221F1D]">
                Demo Login Accounts
              </h2>
              <p className="text-xs text-[#5F564D]">
                Disabled automatically in production builds. Buttons fill the form and sign in through the real authentication API.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {demoAccounts.map((acct) => {
                const isAdmin = acct.role === 'ADMIN';
                const Icon = isAdmin ? ShieldCheck : User;
                return (
                  <div
                    key={acct.role}
                    className="bg-white border border-[#E4DCCD] rounded-lg p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Icon className={`w-4 h-4 ${isAdmin ? 'text-[#6E1D31]' : 'text-[#C2560A]'}`} />
                          <h3 className="font-display text-xl font-semibold text-[#221F1D]">
                            {acct.label}
                          </h3>
                        </div>
                        <span className="text-[11px] font-medium text-[#5F564D] font-mono">
                          {acct.role}
                        </span>
                      </div>

                      <dl className="space-y-1.5 text-xs border-t border-[#F0EAE0] pt-3">
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-[#7A7065]">Email</dt>
                          <dd className="font-mono text-[#221F1D] tabular-nums">{acct.email}</dd>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-[#7A7065]">Username</dt>
                          <dd className="font-mono text-[#221F1D]">{acct.username}</dd>
                        </div>
                        {acct.mobile && (
                          <div className="flex items-center justify-between gap-3">
                            <dt className="text-[#7A7065]">Mobile</dt>
                            <dd className="font-mono text-[#221F1D] tabular-nums">{acct.mobile}</dd>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-[#7A7065]">Password</dt>
                          <dd className="font-mono text-[#221F1D]">{acct.password}</dd>
                        </div>
                      </dl>
                    </div>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDemoLogin(acct)}
                      className={`w-full py-2.5 text-xs font-medium text-white rounded-md transition-colors disabled:opacity-50 ${
                        isAdmin
                          ? 'bg-[#6E1D31] hover:bg-[#571626]'
                          : 'bg-[#C2560A] hover:bg-[#A64706]'
                      }`}
                    >
                      {demoLoadingRole === acct.role
                        ? 'Signing in...'
                        : isAdmin
                          ? 'Login as Admin'
                          : 'Login as User'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
