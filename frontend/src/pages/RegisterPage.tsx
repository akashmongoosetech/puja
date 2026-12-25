import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest, type SafeUser } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { SeoHead } from '../components/SeoHead';
import { evaluatePasswordStrength } from '../utils/bookingLogic';

export function RegisterPage() {
  const { loginSession, authRedirectPath, setAuthRedirectPath } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    mobile: '',
    username: '',
    password: '',
    confirmPassword: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength = evaluatePasswordStrength(form.password);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ token: string; user: SafeUser }>('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          firstName: form.firstName,
          lastName: form.lastName,
          email: form.email,
          mobile: form.mobile,
          username: form.username,
          password: form.password,
        }),
      });
      loginSession(res.token, res.user);
      const target = authRedirectPath || '/user/dashboard';
      setAuthRedirectPath(null);
      navigate(target);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <SeoHead
        title="Create Devotee Account | Mahakal Seva"
        description="Sign up to book online and offline Hindu pujas in Ujjain, save family Gotra profiles, and track live status."
      />
      <div className="max-w-[520px] mx-auto px-6 py-14">
        <div className="bg-white border border-[#E4DCCD] rounded-lg p-8 space-y-6">
          <div className="text-center space-y-1">
            <h1 className="font-display text-3xl font-semibold text-[#221F1D]">Create Devotee Account</h1>
            <p className="text-xs text-[#5F564D]">Save family profiles once and track all your Ujjain pujas</p>
          </div>

          {error && (
            <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 px-3 py-2 rounded-md">
              {error}
            </p>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="r-first" className="block text-xs font-medium text-[#5F564D] mb-1">First name *</label>
                <input id="r-first" required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              </div>
              <div>
                <label htmlFor="r-last" className="block text-xs font-medium text-[#5F564D] mb-1">Last name *</label>
                <input id="r-last" required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              </div>
            </div>
            <div>
              <label htmlFor="r-email" className="block text-xs font-medium text-[#5F564D] mb-1">Email *</label>
              <input id="r-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="r-mobile" className="block text-xs font-medium text-[#5F564D] mb-1">Mobile number *</label>
                <input id="r-mobile" required value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} placeholder="9826012345" className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              </div>
              <div>
                <label htmlFor="r-user" className="block text-xs font-medium text-[#5F564D] mb-1">Username *</label>
                <input id="r-user" required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} placeholder="devotee_name" className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="r-pass" className="block text-xs font-medium text-[#5F564D] mb-1">Password *</label>
                <input id="r-pass" type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
                {form.password && (
                  <p className="text-[11px] text-[#5F564D] mt-1">Strength: {strength.label}</p>
                )}
              </div>
              <div>
                <label htmlFor="r-confirm" className="block text-xs font-medium text-[#5F564D] mb-1">Confirm password *</label>
                <input id="r-confirm" type="password" required minLength={8} value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 text-sm font-medium bg-[#C2560A] hover:bg-[#A64706] disabled:opacity-50 text-white rounded-md transition-colors"
            >
              {submitting ? 'Creating account...' : 'Create Account'}
            </button>
            <p className="text-center text-xs text-[#5F564D] pt-2">
              Already registered?{' '}
              <Link to="/login" className="text-[#6E1D31] font-medium hover:underline">
                Sign in
              </Link>
            </p>
          </form>
        </div>
      </div>
    </>
  );
}
