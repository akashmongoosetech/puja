import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  Flame,
  Users,
  Calendar,
  CreditCard,
  MessageSquare,
  Tag,
  Settings,
  LogOut,
  Download,
  Trash2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  apiRequest,
  apiDownloadCsv,
  type Booking,
  type Puja,
  type Pandit,
  type FestivalEvent,
  type PaymentRecord,
  type ContactInquiry,
  type Testimonial,
  type Coupon,
  type SafeUser,
  type AuditLog,
  type SiteSettings,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import { SeoHead } from '../components/SeoHead';
import { formatCurrency, formatShortDate, getStatusTone } from '../utils/bookingLogic';

type AdminTab =
  | 'overview'
  | 'bookings'
  | 'pujas'
  | 'pandits'
  | 'calendar'
  | 'payments'
  | 'users'
  | 'coupons'
  | 'inquiries'
  | 'settings';

interface AnalyticsPayload {
  kpis: Record<string, number>;
  monthly: { month: string; revenue: number; bookings: number }[];
  modeBreakdown: { name: string; value: number }[];
  popularPujas: { name: string; bookings: number; revenue: number }[];
  statusBreakdown: { name: string; value: number }[];
}

const CHART_COLORS = ['#C2560A', '#6E1D31', '#B89328', '#4A433B'];

export function AdminDashboardPage() {
  const { user, logout, refreshSettings } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [toast, setToast] = useState<string | null>(null);

  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [pujas, setPujas] = useState<Puja[]>([]);
  const [pandits, setPandits] = useState<Pandit[]>([]);
  const [festivals, setFestivals] = useState<FestivalEvent[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [users, setUsers] = useState<SafeUser[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [contacts, setContacts] = useState<ContactInquiry[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [cms, setCms] = useState<SiteSettings | null>(null);

  const [bookingSearch, setBookingSearch] = useState('');
  const [meetingDraft, setMeetingDraft] = useState<Record<string, string>>({});

  // Create forms
  const [newPuja, setNewPuja] = useState({ name: '', slug: '', categorySlug: 'special-pujas', startingPriceInr: 2500, duration: '2 hours', shortIntro: '' });
  const [newPandit, setNewPandit] = useState({ fullName: '', title: 'Vedic Scholar', experienceYears: 10, specializations: '', languages: 'Hindi, Sanskrit', mobile: '' });
  const [newEvent, setNewEvent] = useState({ title: '', date: '2027-03-15', tithi: '', muhuratWindow: '06:30 AM – 10:30 AM IST', category: 'Festival', description: '', recommendedPujaSlugs: 'rudrabhishek' });
  const [newCoupon, setNewCoupon] = useState({ code: '', type: 'percent', value: 10, minBookingInr: 2000, maxDiscountInr: 1500, modeRestriction: 'all' });

  const loadAll = useCallback(async () => {
    const [an, bk, pj, pn, fe, py, us, cp, ct, ts, au, st] = await Promise.all([
      apiRequest<AnalyticsPayload>('/api/v1/admin/analytics'),
      apiRequest<Booking[]>('/api/v1/admin/bookings'),
      apiRequest<Puja[]>('/api/v1/admin/pujas'),
      apiRequest<Pandit[]>('/api/v1/admin/pandits'),
      apiRequest<FestivalEvent[]>('/api/v1/calendar'),
      apiRequest<PaymentRecord[]>('/api/v1/admin/payments'),
      apiRequest<SafeUser[]>('/api/v1/admin/users'),
      apiRequest<Coupon[]>('/api/v1/admin/coupons'),
      apiRequest<ContactInquiry[]>('/api/v1/admin/contacts'),
      apiRequest<Testimonial[]>('/api/v1/admin/testimonials'),
      apiRequest<AuditLog[]>('/api/v1/admin/audit-logs'),
      apiRequest<SiteSettings>('/api/v1/settings'),
    ]);
    setAnalytics(an);
    setBookings(bk);
    setPujas(pj);
    setPandits(pn);
    setFestivals(fe);
    setPayments(py);
    setUsers(us);
    setCoupons(cp);
    setContacts(ct);
    setTestimonials(ts);
    setAuditLogs(au);
    setCms(st);
  }, []);

  useEffect(() => {
    if (!user || user.role !== 'ADMIN') {
      navigate('/login', { replace: true });
      return;
    }
    loadAll().catch(() => {});
  }, [user, navigate, loadAll]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  if (!user || user.role !== 'ADMIN') return null;

  const filteredBookings = bookings.filter((b) => {
    const q = bookingSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      b.bookingRef.toLowerCase().includes(q) ||
      b.pujaName.toLowerCase().includes(q) ||
      `${b.devotee.firstName} ${b.devotee.lastName}`.toLowerCase().includes(q)
    );
  });

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'bookings', label: 'Bookings', icon: ClipboardList },
    { id: 'pujas', label: 'Pujas', icon: Flame },
    { id: 'pandits', label: 'Pandits', icon: Users },
    { id: 'calendar', label: 'Calendar', icon: Calendar },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'coupons', label: 'Coupons', icon: Tag },
    { id: 'inquiries', label: 'Inquiries & Reviews', icon: MessageSquare },
    { id: 'settings', label: 'CMS & Settings', icon: Settings },
  ];

  async function handleStatusChange(id: string, status: string) {
    await apiRequest(`/api/v1/admin/bookings/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    notify(`Booking updated to ${status}.`);
    loadAll();
  }

  async function handleAssignPandit(id: string, panditId: string) {
    if (!panditId) return;
    await apiRequest(`/api/v1/admin/bookings/${id}/assign-pandit`, {
      method: 'PATCH',
      body: JSON.stringify({ panditId }),
    });
    notify('Pandit assigned and devotee notified.');
    loadAll();
  }

  async function handleSaveMeetingLink(id: string) {
    const link = meetingDraft[id];
    if (!link) return;
    await apiRequest(`/api/v1/admin/bookings/${id}/meeting`, {
      method: 'PATCH',
      body: JSON.stringify({ meetingLink: link }),
    });
    notify('Live video link saved.');
    loadAll();
  }

  async function handleAddPuja(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiRequest('/api/v1/admin/pujas', { method: 'POST', body: JSON.stringify(newPuja) });
      setNewPuja({ name: '', slug: '', categorySlug: 'special-pujas', startingPriceInr: 2500, duration: '2 hours', shortIntro: '' });
      notify('New puja published.');
      loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to create puja.');
    }
  }

  async function handleTogglePujaPublished(p: Puja) {
    await apiRequest(`/api/v1/admin/pujas/${p.id}`, {
      method: 'PUT',
      body: JSON.stringify({ published: !p.published }),
    });
    loadAll();
  }

  async function handleDeletePuja(id: string) {
    await apiRequest(`/api/v1/admin/pujas/${id}`, { method: 'DELETE' });
    loadAll();
  }

  async function handleAddPandit(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/v1/admin/pandits', { method: 'POST', body: JSON.stringify(newPandit) });
    setNewPandit({ fullName: '', title: 'Vedic Scholar', experienceYears: 10, specializations: '', languages: 'Hindi, Sanskrit', mobile: '' });
    notify('Pandit added.');
    loadAll();
  }

  async function handleAddEvent(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/v1/admin/calendar', { method: 'POST', body: JSON.stringify(newEvent) });
    setNewEvent({ title: '', date: '2027-03-15', tithi: '', muhuratWindow: '06:30 AM – 10:30 AM IST', category: 'Festival', description: '', recommendedPujaSlugs: 'rudrabhishek' });
    notify('Calendar event added.');
    loadAll();
  }

  async function handleAddCoupon(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/v1/admin/coupons', { method: 'POST', body: JSON.stringify(newCoupon) });
    setNewCoupon({ code: '', type: 'percent', value: 10, minBookingInr: 2000, maxDiscountInr: 1500, modeRestriction: 'all' });
    notify('Coupon created.');
    loadAll();
  }

  async function handleSaveCms(e: React.FormEvent) {
    e.preventDefault();
    if (!cms) return;
    await apiRequest('/api/v1/admin/settings', { method: 'PUT', body: JSON.stringify(cms) });
    await refreshSettings();
    notify('CMS & booking settings saved.');
    loadAll();
  }

  return (
    <>
      <SeoHead title="Admin Dashboard | Mahakal Seva" description="Manage bookings, pandits, pujas, festivals, and analytics." />
      <div className="min-h-screen flex bg-[#F8F7F4] text-[#1F1D1B]">
        {/* SaaS Sidebar */}
        <aside className="hidden lg:flex w-60 shrink-0 flex-col bg-white border-r border-[#E4E1DA] sticky top-0 h-screen">
          <div className="h-16 px-6 flex items-center border-b border-[#E4E1DA] shrink-0">
            <Link to="/" className="font-display text-xl font-semibold text-[#6E1D31]">Mahakal Seva</Link>
          </div>
          <nav className="flex-1 overflow-y-auto p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-md transition-colors ${
                    tab === item.id
                      ? 'bg-[#6E1D31] text-white font-medium'
                      : 'text-[#524B44] hover:bg-[#F4F1EA]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
          <div className="p-4 border-t border-[#E4E1DA] space-y-2">
            <p className="text-xs text-[#6B6258] truncate">{user.email}</p>
            <button
              type="button"
              onClick={() => {
                navigate('/');
                setTimeout(() => logout(), 0);
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium border border-[#DCD7CD] rounded-md hover:bg-[#F4F1EA]"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 min-w-0 flex flex-col">
          <header className="h-16 px-6 bg-white border-b border-[#E4E1DA] flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-xs text-[#7A7065]">Admin</span>
              <span className="text-xs text-[#C5BEB2]">/</span>
              <h1 className="text-sm font-semibold capitalize truncate">{tab}</h1>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => apiDownloadCsv('/api/v1/admin/bookings/export', 'mahakal-seva-bookings.csv')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#DCD7CD] rounded-md hover:bg-[#F4F1EA] whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <Link to="/" className="text-xs font-medium text-[#6E1D31] hover:underline whitespace-nowrap">
                View Site
              </Link>
            </div>
          </header>

          {/* Mobile Tab Strip */}
          <div className="lg:hidden flex gap-1.5 overflow-x-auto px-4 py-2 bg-white border-b border-[#E4E1DA]">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 text-xs rounded whitespace-nowrap ${
                  tab === item.id ? 'bg-[#6E1D31] text-white' : 'bg-[#F4F1EA] text-[#524B44]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <main className="p-6 space-y-6 max-w-[1320px] w-full">
            {toast && <div className="px-4 py-2.5 text-xs bg-[#1F1D1B] text-white rounded-md">{toast}</div>}

            {tab === 'overview' && analytics && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: 'Total Revenue', val: formatCurrency(analytics.kpis.totalRevenue) },
                    { label: 'Total Bookings', val: analytics.kpis.totalBookings },
                    { label: 'Online / Offline', val: `${analytics.kpis.onlineBookings} / ${analytics.kpis.offlineBookings}` },
                    { label: 'Active Pujas', val: analytics.kpis.activePujas },
                    { label: 'Confirmed / Active', val: analytics.kpis.confirmedBookings },
                    { label: 'Completed', val: analytics.kpis.completedBookings },
                    { label: 'Registered Users', val: analytics.kpis.totalUsers },
                    { label: 'Open Inquiries', val: analytics.kpis.openInquiries },
                  ].map((k) => (
                    <div key={k.label} className="bg-white border border-[#E4E1DA] rounded-md p-4">
                      <p className="text-xs text-[#6B6258]">{k.label}</p>
                      <p className="mt-1 font-mono text-2xl font-medium text-[#1F1D1B] tabular-nums">{k.val}</p>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 bg-white border border-[#E4E1DA] rounded-md p-5">
                    <h2 className="text-sm font-semibold mb-4">Monthly Revenue (INR)</h2>
                    <div className="h-[260px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={analytics.monthly}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#EFECE5" />
                          <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                          <YAxis tick={{ fontSize: 12 }} />
                          <Tooltip />
                          <Bar dataKey="revenue" fill="#C2560A" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div className="bg-white border border-[#E4E1DA] rounded-md p-5 flex flex-col">
                    <h2 className="text-sm font-semibold mb-4">Online vs Offline Mode</h2>
                    <div className="h-[210px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={analytics.modeBreakdown}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={52}
                            outerRadius={82}
                            paddingAngle={2}
                            isAnimationActive={false}
                          >
                            {analytics.modeBreakdown.map((_, idx) => (
                              <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[#524B44]">
                      {analytics.modeBreakdown.map((entry, idx) => (
                        <span key={entry.name} className="inline-flex items-center gap-2 font-medium">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                          />
                          <span>{entry.name}</span>
                          <span className="font-mono tabular-nums text-[#1F1D1B]">{entry.value}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-[#E4E1DA] rounded-md overflow-x-auto">
                  <div className="px-5 py-3 border-b border-[#E4E1DA]">
                    <h2 className="text-sm font-semibold">Most Booked Pujas</h2>
                  </div>
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#FAF9F6] border-b border-[#E4E1DA] text-xs text-[#6B6258]">
                      <tr>
                        <th className="py-2.5 px-4">Puja</th>
                        <th className="py-2.5 px-4 text-right">Bookings</th>
                        <th className="py-2.5 px-4 text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE5]">
                      {analytics.popularPujas.map((p) => (
                        <tr key={p.name}>
                          <td className="py-2.5 px-4 font-medium">{p.name}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">{p.bookings}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatCurrency(p.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'bookings' && (
              <div className="space-y-4">
                <input
                  type="search"
                  value={bookingSearch}
                  onChange={(e) => setBookingSearch(e.target.value)}
                  placeholder="Search by ref (MKS-...), puja, or devotee..."
                  className="w-full max-w-sm px-3 py-2 text-sm bg-white border border-[#DCD7CD] rounded-md"
                />
                <div className="space-y-4">
                  {filteredBookings.map((b) => (
                    <div key={b.id} className="bg-white border border-[#E4E1DA] rounded-md p-5 space-y-4">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div>
                          <div className="text-xs text-[#6B6258] flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-medium text-[#6E1D31]">{b.bookingRef}</span>
                            <span>·</span>
                            <span className="capitalize">{b.mode}</span>
                            <span>·</span>
                            <span className="font-mono tabular-nums">{formatShortDate(b.date)} · {b.timeSlot}</span>
                          </div>
                          <h3 className="text-base font-semibold mt-0.5">
                            {b.pujaName} — {b.devotee.firstName} {b.devotee.lastName}
                          </h3>
                          <p className="text-xs text-[#6B6258]">
                            Gotra: {b.devotee.gotra} · {b.devotee.city}, {b.devotee.country} · Paid {formatCurrency(b.amountPaidInr)} / {formatCurrency(b.totalInr)}
                          </p>
                        </div>
                        <span className={`text-xs font-medium px-2.5 py-1 rounded border w-fit ${getStatusTone(b.status)}`}>
                          {b.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-[#EFECE5] text-xs">
                        <div>
                          <label className="block text-[#6B6258] mb-1">Assign Pandit</label>
                          <select
                            aria-label={`Assign pandit for ${b.bookingRef}`}
                            value={b.assignedPanditId || ''}
                            onChange={(e) => handleAssignPandit(b.id, e.target.value)}
                            className="w-full px-2.5 py-2 border border-[#DCD7CD] rounded bg-[#FAF9F6]"
                          >
                            <option value="">Select pandit...</option>
                            {pandits.map((p) => (
                              <option key={p.id} value={p.id}>{p.fullName}</option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[#6B6258] mb-1">Update Booking Status</label>
                          <select
                            aria-label={`Update status for ${b.bookingRef}`}
                            value={b.status}
                            onChange={(e) => handleStatusChange(b.id, e.target.value)}
                            className="w-full px-2.5 py-2 border border-[#DCD7CD] rounded bg-[#FAF9F6]"
                          >
                            {['Confirmed', 'Pandit Assigned', 'Scheduled', 'In Progress', 'Completed', 'Cancelled', 'Refund Requested', 'Refunded'].map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[#6B6258] mb-1">Live Video Link (online mode)</label>
                          <div className="flex gap-2">
                            <input
                              placeholder="https://meet..."
                              value={meetingDraft[b.id] ?? b.meetingLink ?? ''}
                              onChange={(e) => setMeetingDraft({ ...meetingDraft, [b.id]: e.target.value })}
                              className="flex-1 px-2.5 py-2 border border-[#DCD7CD] rounded bg-[#FAF9F6]"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveMeetingLink(b.id)}
                              className="px-3 py-2 bg-[#6E1D31] text-white rounded"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'pujas' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 bg-white border border-[#E4E1DA] rounded-md overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#FAF9F6] border-b border-[#E4E1DA] text-xs text-[#6B6258]">
                      <tr>
                        <th className="py-2.5 px-4">Puja</th>
                        <th className="py-2.5 px-4">Category</th>
                        <th className="py-2.5 px-4 text-right">Start Price</th>
                        <th className="py-2.5 px-4">Status</th>
                        <th className="py-2.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE5]">
                      {pujas.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2.5 px-4 font-medium">{p.name}</td>
                          <td className="py-2.5 px-4 text-xs text-[#6B6258]">{p.categorySlug}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatCurrency(p.startingPriceInr)}</td>
                          <td className="py-2.5 px-4 text-xs">{p.published ? 'Published' : 'Hidden'}</td>
                          <td className="py-2.5 px-4 text-right space-x-2">
                            <button type="button" onClick={() => handleTogglePujaPublished(p)} className="text-xs text-[#6E1D31] underline">
                              {p.published ? 'Hide' : 'Publish'}
                            </button>
                            <button type="button" onClick={() => handleDeletePuja(p.id)} aria-label={`Delete ${p.name}`} className="text-rose-700">
                              <Trash2 className="w-3.5 h-3.5 inline" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <form onSubmit={handleAddPuja} className="lg:col-span-4 bg-white border border-[#E4E1DA] rounded-md p-5 space-y-3 h-fit">
                  <h2 className="text-sm font-semibold">Add New Puja</h2>
                  <input required placeholder="Puja Name" value={newPuja.name} onChange={(e) => setNewPuja({ ...newPuja, name: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded" />
                  <input required placeholder="URL Slug (e.g. chandra-shanti)" value={newPuja.slug} onChange={(e) => setNewPuja({ ...newPuja, slug: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded" />
                  <select value={newPuja.categorySlug} onChange={(e) => setNewPuja({ ...newPuja, categorySlug: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded">
                    <option value="dosh-nivaran">Dosh Nivaran</option>
                    <option value="marriage-relationships">Marriage & Harmony</option>
                    <option value="grah-shanti">Grah Shanti</option>
                    <option value="special-pujas">Special Pujas</option>
                    <option value="pitru-rituals">Pitru & Ancestors</option>
                    <option value="ujjain-special">Ujjain Heritage</option>
                  </select>
                  <input required type="number" placeholder="Starting Price INR" value={newPuja.startingPriceInr} onChange={(e) => setNewPuja({ ...newPuja, startingPriceInr: Number(e.target.value) })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded" />
                  <input placeholder="Duration" value={newPuja.duration} onChange={(e) => setNewPuja({ ...newPuja, duration: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded" />
                  <textarea rows={2} placeholder="Short introduction" value={newPuja.shortIntro} onChange={(e) => setNewPuja({ ...newPuja, shortIntro: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded" />
                  <button type="submit" className="w-full py-2 text-xs font-medium bg-[#C2560A] text-white rounded">Add Puja</button>
                </form>
              </div>
            )}

            {tab === 'pandits' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 space-y-3">
                  {pandits.map((p) => (
                    <div key={p.id} className="bg-white border border-[#E4E1DA] rounded-md p-4 flex items-center justify-between gap-4">
                      <div>
                        <h3 className="text-sm font-semibold">{p.fullName}</h3>
                        <p className="text-xs text-[#6B6258]">{p.title} · {p.experienceYears} yrs · {p.languages.join(', ')}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/v1/admin/pandits/${p.id}`, { method: 'DELETE' });
                          loadAll();
                        }}
                        aria-label={`Remove ${p.fullName}`}
                        className="text-rose-700 p-1.5"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleAddPandit} className="lg:col-span-4 bg-white border border-[#E4E1DA] rounded-md p-5 space-y-3 h-fit">
                  <h2 className="text-sm font-semibold">Add Pandit Record</h2>
                  <input required placeholder="Full name" value={newPandit.fullName} onChange={(e) => setNewPandit({ ...newPandit, fullName: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded" />
                  <input placeholder="Title" value={newPandit.title} onChange={(e) => setNewPandit({ ...newPandit, title: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded" />
                  <input type="number" placeholder="Years experience" value={newPandit.experienceYears} onChange={(e) => setNewPandit({ ...newPandit, experienceYears: Number(e.target.value) })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded" />
                  <input placeholder="Specializations (comma separated)" value={newPandit.specializations} onChange={(e) => setNewPandit({ ...newPandit, specializations: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded" />
                  <input placeholder="Languages (comma separated)" value={newPandit.languages} onChange={(e) => setNewPandit({ ...newPandit, languages: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded" />
                  <input placeholder="Mobile" value={newPandit.mobile} onChange={(e) => setNewPandit({ ...newPandit, mobile: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded" />
                  <button type="submit" className="w-full py-2 text-xs font-medium bg-[#C2560A] text-white rounded">Save Pandit</button>
                </form>
              </div>
            )}

            {tab === 'calendar' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 space-y-3">
                  {festivals.map((f) => (
                    <div key={f.id} className="bg-white border border-[#E4E1DA] rounded-md p-4 flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-mono text-[#6E1D31]">{formatShortDate(f.date)} · {f.category} · {f.muhuratWindow}</p>
                        <h3 className="text-sm font-semibold mt-0.5">{f.title}</h3>
                        <p className="text-xs text-[#6B6258]">{f.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/v1/admin/calendar/${f.id}`, { method: 'DELETE' });
                          loadAll();
                        }}
                        aria-label={`Delete ${f.title}`}
                        className="text-rose-700 p-1.5"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleAddEvent} className="lg:col-span-4 bg-white border border-[#E4E1DA] rounded-md p-5 space-y-3 h-fit">
                  <h2 className="text-sm font-semibold">Add Festival / Muhurat</h2>
                  <input required placeholder="Title" value={newEvent.title} onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded" />
                  <input required type="date" value={newEvent.date} onChange={(e) => setNewEvent({ ...newEvent, date: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded" />
                  <input placeholder="Tithi" value={newEvent.tithi} onChange={(e) => setNewEvent({ ...newEvent, tithi: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded" />
                  <input placeholder="Muhurat window" value={newEvent.muhuratWindow} onChange={(e) => setNewEvent({ ...newEvent, muhuratWindow: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded" />
                  <select value={newEvent.category} onChange={(e) => setNewEvent({ ...newEvent, category: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded">
                    <option>Festival</option><option>Muhurat</option><option>Ekadashi</option><option>Amavasya</option><option>Purnima</option>
                  </select>
                  <input placeholder="Recommended puja slugs" value={newEvent.recommendedPujaSlugs} onChange={(e) => setNewEvent({ ...newEvent, recommendedPujaSlugs: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded" />
                  <textarea rows={2} placeholder="Description" value={newEvent.description} onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded" />
                  <button type="submit" className="w-full py-2 text-xs font-medium bg-[#C2560A] text-white rounded">Add Event</button>
                </form>
              </div>
            )}

            {tab === 'payments' && (
              <div className="bg-white border border-[#E4E1DA] rounded-md overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#FAF9F6] border-b border-[#E4E1DA] text-xs text-[#6B6258]">
                    <tr>
                      <th className="py-2.5 px-4">Payment Ref</th>
                      <th className="py-2.5 px-4">Booking</th>
                      <th className="py-2.5 px-4">Method</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Amount</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE5]">
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 px-4 font-mono text-xs">{p.paymentRef}</td>
                        <td className="py-2.5 px-4 font-mono text-xs">{p.bookingRef}</td>
                        <td className="py-2.5 px-4 text-xs">{p.method}</td>
                        <td className="py-2.5 px-4 text-xs capitalize">{p.status}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatCurrency(p.amountInr)}</td>
                        <td className="py-2.5 px-4 text-right">
                          {p.status === 'paid' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await apiRequest(`/api/v1/admin/payments/${p.id}/refund`, {
                                  method: 'POST',
                                  body: JSON.stringify({ reason: 'Refunded by admin' }),
                                });
                                notify('Refund recorded.');
                                loadAll();
                              }}
                              className="text-xs text-rose-700 underline"
                            >
                              Issue Refund
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'users' && (
              <div className="bg-white border border-[#E4E1DA] rounded-md overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#FAF9F6] border-b border-[#E4E1DA] text-xs text-[#6B6258]">
                    <tr>
                      <th className="py-2.5 px-4">Name</th>
                      <th className="py-2.5 px-4">Email</th>
                      <th className="py-2.5 px-4">Mobile</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Toggle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE5]">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 px-4 font-medium">{u.firstName} {u.lastName}</td>
                        <td className="py-2.5 px-4 text-xs">{u.email}</td>
                        <td className="py-2.5 px-4 text-xs font-mono">{u.mobile}</td>
                        <td className="py-2.5 px-4 text-xs">{u.active ? 'Active' : 'Suspended'}</td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/api/v1/admin/users/${u.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ active: !u.active }),
                              });
                              loadAll();
                            }}
                            className="text-xs text-[#6E1D31] underline"
                          >
                            {u.active ? 'Deactivate' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === 'coupons' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 space-y-3">
                  {coupons.map((c) => (
                    <div key={c.id} className="bg-white border border-[#E4E1DA] rounded-md p-4 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-mono text-sm font-semibold text-[#6E1D31]">{c.code}</p>
                        <p className="text-xs text-[#6B6258]">
                          {c.type === 'percent' ? `${c.value}% off` : `₹${c.value} off`} · Min ₹{c.minBookingInr} · Mode: {c.modeRestriction} · Used {c.usedCount}/{c.usageLimit}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/v1/admin/coupons/${c.id}`, { method: 'DELETE' });
                          loadAll();
                        }}
                        aria-label={`Delete coupon ${c.code}`}
                        className="text-rose-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleAddCoupon} className="lg:col-span-4 bg-white border border-[#E4E1DA] rounded-md p-5 space-y-3 h-fit">
                  <h2 className="text-sm font-semibold">Create Coupon</h2>
                  <input required placeholder="CODE" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value })} className="w-full px-3 py-2 text-xs uppercase border border-[#DCD7CD] rounded" />
                  <select value={newCoupon.type} onChange={(e) => setNewCoupon({ ...newCoupon, type: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded">
                    <option value="percent">Percentage (%)</option>
                    <option value="fixed">Fixed INR</option>
                  </select>
                  <input type="number" placeholder="Value" value={newCoupon.value} onChange={(e) => setNewCoupon({ ...newCoupon, value: Number(e.target.value) })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded" />
                  <input type="number" placeholder="Min booking INR" value={newCoupon.minBookingInr} onChange={(e) => setNewCoupon({ ...newCoupon, minBookingInr: Number(e.target.value) })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded" />
                  <select value={newCoupon.modeRestriction} onChange={(e) => setNewCoupon({ ...newCoupon, modeRestriction: e.target.value })} className="w-full px-3 py-2 text-xs border border-[#DCD7CD] rounded">
                    <option value="all">All modes</option><option value="online">Online only</option><option value="offline">Offline only</option>
                  </select>
                  <button type="submit" className="w-full py-2 text-xs font-medium bg-[#C2560A] text-white rounded">Create Coupon</button>
                </form>
              </div>
            )}

            {tab === 'inquiries' && (
              <div className="space-y-8">
                <section className="space-y-3">
                  <h2 className="text-sm font-semibold">Contact Inquiries ({contacts.length})</h2>
                  {contacts.length === 0 ? (
                    <p className="text-xs text-[#6B6258] bg-white border border-[#E4E1DA] rounded p-4">No inquiries submitted yet.</p>
                  ) : (
                    contacts.map((c) => (
                      <div key={c.id} className="bg-white border border-[#E4E1DA] rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-xs space-y-1">
                          <p className="font-semibold text-sm">{c.subject} — {c.name}</p>
                          <p className="text-[#6B6258]">{c.email} · {c.mobile} · Preferred: {c.preferredContact}</p>
                          <p>{c.message}</p>
                        </div>
                        <select
                          value={c.status}
                          onChange={async (e) => {
                            await apiRequest(`/api/v1/admin/contacts/${c.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: e.target.value }),
                            });
                            loadAll();
                          }}
                          className="text-xs px-2.5 py-1.5 border border-[#DCD7CD] rounded"
                        >
                          {['New', 'In Progress', 'Contacted', 'Converted', 'Closed', 'Spam'].map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                    ))
                  )}
                </section>

                <section className="space-y-3">
                  <h2 className="text-sm font-semibold">Testimonial Moderation ({testimonials.length})</h2>
                  {testimonials.map((t) => (
                    <div key={t.id} className="bg-white border border-[#E4E1DA] rounded-md p-4 flex items-center justify-between gap-4">
                      <div className="text-xs space-y-1">
                        <p className="font-semibold">{t.name} ({t.city}) — {t.pujaName}</p>
                        <p className="text-[#524B44]">{t.comment}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/v1/admin/testimonials/${t.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ approved: !t.approved }),
                          });
                          loadAll();
                        }}
                        className={`text-xs px-3 py-1.5 rounded border shrink-0 ${
                          t.approved ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-[#DCD7CD] bg-[#FAF9F6]'
                        }`}
                      >
                        {t.approved ? 'Approved' : 'Approve'}
                      </button>
                    </div>
                  ))}
                </section>
              </div>
            )}

            {tab === 'settings' && cms && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form onSubmit={handleSaveCms} className="lg:col-span-7 bg-white border border-[#E4E1DA] rounded-md p-6 space-y-4">
                  <h2 className="text-sm font-semibold">Website CMS & Booking Rules</h2>
                  <div>
                    <label className="block text-xs text-[#6B6258] mb-1">Hero Title</label>
                    <input value={cms.heroTitle} onChange={(e) => setCms({ ...cms, heroTitle: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#DCD7CD] rounded" />
                  </div>
                  <div>
                    <label className="block text-xs text-[#6B6258] mb-1">Hero Subtitle</label>
                    <textarea rows={2} value={cms.heroSubtitle} onChange={(e) => setCms({ ...cms, heroSubtitle: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#DCD7CD] rounded" />
                  </div>
                  <div>
                    <label className="block text-xs text-[#6B6258] mb-1">Mission Statement</label>
                    <textarea rows={2} value={cms.aboutMission} onChange={(e) => setCms({ ...cms, aboutMission: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#DCD7CD] rounded" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-[#6B6258] mb-1">Phone</label>
                      <input value={cms.phone} onChange={(e) => setCms({ ...cms, phone: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#DCD7CD] rounded" />
                    </div>
                    <div>
                      <label className="block text-xs text-[#6B6258] mb-1">Advance %</label>
                      <input type="number" min={10} max={100} value={cms.advancePercent} onChange={(e) => setCms({ ...cms, advancePercent: Number(e.target.value) })} className="w-full px-3 py-2 text-sm border border-[#DCD7CD] rounded" />
                    </div>
                  </div>
                  <button type="submit" className="px-5 py-2 text-sm font-medium bg-[#C2560A] text-white rounded">
                    Save Settings
                  </button>
                </form>

                <div className="lg:col-span-5 bg-white border border-[#E4E1DA] rounded-md p-6 space-y-3 h-fit">
                  <h2 className="text-sm font-semibold">Recent Activity Logs</h2>
                  <div className="space-y-2 max-h-[380px] overflow-y-auto text-xs">
                    {auditLogs.slice(0, 20).map((log) => (
                      <div key={log.id} className="pb-2 border-b border-[#EFECE5]">
                        <p className="font-medium text-[#1F1D1B]">{log.action} · {log.target}</p>
                        <p className="text-[#6B6258]">{log.detail} — {log.actor}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </>
  );
}
