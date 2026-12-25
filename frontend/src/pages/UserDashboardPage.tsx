import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, Video, MapPin, LogOut, Bell, ExternalLink } from 'lucide-react';
import {
  apiRequest,
  getAuthToken,
  resolveApiUrl,
  type Booking,
  type PaymentRecord,
  type DevoteeProfile,
  type NotificationItem,
  type SupportTicket,
  type Puja,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import { SeoHead } from '../components/SeoHead';
import { BookingTimeline } from '../components/BookingTimeline';
import { formatCurrency, formatShortDate, getStatusTone } from '../utils/bookingLogic';

type DashTab = 'bookings' | 'family' | 'payments' | 'wishlist' | 'notifications' | 'support' | 'profile';

export function UserDashboardPage() {
  const { user, currency, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const signingOutRef = useRef(false);
  const [tab, setTab] = useState<DashTab>('bookings');

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [family, setFamily] = useState<DevoteeProfile[]>([]);
  const [wishlist, setWishlist] = useState<Puja[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Forms
  const [newFam, setNewFam] = useState({ label: '', fullName: '', relation: 'Parent', gotra: '', nakshatra: '', rashi: '' });
  const [newTicket, setNewTicket] = useState({ subject: '', bookingRef: '', category: 'Booking Help', message: '' });
  const [profileForm, setProfileForm] = useState({ firstName: user?.firstName || '', lastName: user?.lastName || '', mobile: user?.mobile || '' });
  const [passForm, setPassForm] = useState({ currentPassword: '', newPassword: '' });

  const loadAll = useCallback(async () => {
    try {
      const [bk, py, fm, wl, nt, tk] = await Promise.all([
        apiRequest<Booking[]>('/api/v1/bookings/mine'),
        apiRequest<PaymentRecord[]>('/api/v1/payments/mine'),
        apiRequest<DevoteeProfile[]>('/api/v1/users/family'),
        apiRequest<{ items: Puja[] }>('/api/v1/users/wishlist'),
        apiRequest<NotificationItem[]>('/api/v1/notifications'),
        apiRequest<SupportTicket[]>('/api/v1/support'),
      ]);
      setBookings(bk);
      setPayments(py);
      setFamily(fm);
      setWishlist(wl.items);
      setNotifications(nt);
      setTickets(tk);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      if (!signingOutRef.current) {
        navigate('/login', { replace: true });
      }
      return;
    }
    if (user.role === 'ADMIN') {
      navigate('/admin/dashboard', { replace: true });
      return;
    }
    loadAll();

    // Real-time SSE live tracking stream
    const token = getAuthToken();
    if (!token) return;
    const es = new EventSource(resolveApiUrl(`/api/v1/events?token=${encodeURIComponent(token)}`));
    es.addEventListener('booking_updated', () => {
      loadAll();
    });
    return () => es.close();
  }, [user, navigate, loadAll]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }

  async function handleCancelBooking(b: Booking) {
    try {
      await apiRequest(`/api/v1/bookings/${b.id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Cancelled from devotee portal' }),
      });
      notify(`Updated status for ${b.bookingRef}`);
      loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to cancel booking.');
    }
  }

  async function handleAddFamily(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiRequest('/api/v1/users/family', { method: 'POST', body: JSON.stringify(newFam) });
      setNewFam({ label: '', fullName: '', relation: 'Parent', gotra: '', nakshatra: '', rashi: '' });
      notify('Family devotee profile saved.');
      loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save profile.');
    }
  }

  async function handleDeleteFamily(id: string) {
    await apiRequest(`/api/v1/users/family/${id}`, { method: 'DELETE' });
    loadAll();
  }

  async function handleCreateTicket(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiRequest('/api/v1/support', { method: 'POST', body: JSON.stringify(newTicket) });
      setNewTicket({ subject: '', bookingRef: '', category: 'Booking Help', message: '' });
      notify('Support ticket submitted.');
      loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to submit ticket.');
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/v1/users/profile', { method: 'PUT', body: JSON.stringify(profileForm) });
    await refreshUser();
    notify('Profile updated.');
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiRequest('/api/v1/auth/change-password', { method: 'POST', body: JSON.stringify(passForm) });
      setPassForm({ currentPassword: '', newPassword: '' });
      notify('Password updated successfully.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update password.');
    }
  }

  async function handleMarkRead(id: string) {
    await apiRequest(`/api/v1/notifications/${id}/read`, { method: 'POST' });
    loadAll();
  }

  if (!user) return null;

  const totalPaid = payments.filter((p) => p.status === 'paid').reduce((s, p) => s + p.amountInr, 0);
  const unreadCount = notifications.filter((n) => !n.read).length;

  const tabs: { id: DashTab; label: string }[] = [
    { id: 'bookings', label: `Bookings (${bookings.length})` },
    { id: 'family', label: `Family Profiles (${family.length})` },
    { id: 'payments', label: 'Payments' },
    { id: 'wishlist', label: 'Saved Pujas' },
    { id: 'notifications', label: unreadCount ? `Alerts (${unreadCount})` : 'Notifications' },
    { id: 'support', label: 'Support' },
    { id: 'profile', label: 'Profile' },
  ];

  return (
    <>
      <SeoHead title="Devotee Portal | Mahakal Seva" description="Track your Ujjain puja bookings, family profiles, and receipts." />
      <div className="max-w-[1160px] mx-auto px-6 py-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E4DCCD] pb-6">
          <div>
            <p className="text-xs font-medium text-[#C2560A]">Devotee Portal</p>
            <h1 className="font-display text-4xl font-semibold text-[#221F1D]">
              Namaste, {user.firstName}
            </h1>
            <p className="text-xs text-[#5F564D] mt-1">{user.email} · {user.mobile}</p>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/pujas" className="px-4 py-2 text-xs font-medium bg-[#C2560A] text-white rounded-md whitespace-nowrap">
              Book New Puja
            </Link>
            <button
              type="button"
              onClick={() => {
                signingOutRef.current = true;
                navigate('/');
                setTimeout(() => logout(), 0);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#E4DCCD] text-[#5F564D] hover:text-[#221F1D] rounded-md whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>

        {toast && (
          <div className="px-4 py-2.5 text-xs bg-[#221F1D] text-white rounded-md">{toast}</div>
        )}

        {/* Overview KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Bookings', val: bookings.length },
            { label: 'Upcoming / Active', val: bookings.filter((b) => ['Confirmed', 'Pandit Assigned', 'Scheduled', 'In Progress'].includes(b.status)).length },
            { label: 'Completed Pujas', val: bookings.filter((b) => b.status === 'Completed').length },
            { label: 'Total Paid', val: formatCurrency(totalPaid, currency) },
          ].map((k) => (
            <div key={k.label} className="bg-white border border-[#E4DCCD] rounded-lg p-5">
              <div className="text-xs text-[#5F564D]">{k.label}</div>
              <div className="mt-1 font-mono text-2xl font-medium text-[#221F1D] tabular-nums">{k.val}</div>
            </div>
          ))}
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-[#E4DCCD]">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                tab === t.id ? 'bg-[#6E1D31] text-white' : 'text-[#5F564D] hover:bg-[#F4EFE6]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="h-48 bg-[#F4EFE6] rounded-lg animate-pulse" />
        ) : tab === 'bookings' ? (
          <div className="space-y-6">
            {bookings.length === 0 ? (
              <div className="py-16 text-center bg-white border border-[#E4DCCD] rounded-lg space-y-3">
                <h2 className="font-display text-2xl font-semibold">No puja bookings yet</h2>
                <p className="text-sm text-[#5F564D]">Browse authentic rituals in Ujjain to reserve your online or offline slot.</p>
                <Link to="/pujas" className="inline-block px-5 py-2.5 text-sm font-medium bg-[#C2560A] text-white rounded-md">
                  Explore Pujas
                </Link>
              </div>
            ) : (
              bookings.map((b) => (
                <article key={b.id} className="bg-white border border-[#E4DCCD] rounded-lg p-6 space-y-5">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-xs text-[#5F564D] flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-medium text-[#6E1D31] tabular-nums">{b.bookingRef}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 capitalize">
                          {b.mode === 'online' ? <Video className="w-3.5 h-3.5" /> : <MapPin className="w-3.5 h-3.5" />}
                          {b.mode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{formatShortDate(b.date)} · {b.timeSlot} IST</span>
                      </div>
                      <h2 className="font-display text-2xl font-semibold text-[#221F1D]">{b.pujaName}</h2>
                      <p className="text-xs text-[#5F564D]">
                        {b.packageName} · Gotra: {b.devotee.gotra}
                        {b.assignedPanditName ? ` · Assigned: ${b.assignedPanditName}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`text-xs font-medium px-2.5 py-1 rounded border ${getStatusTone(b.status)}`}>
                        {b.status}
                      </span>
                      <span className="font-mono text-sm font-medium tabular-nums">
                        {formatCurrency(b.amountPaidInr, currency)} / {formatCurrency(b.totalInr, currency)}
                      </span>
                    </div>
                  </div>

                  <BookingTimeline status={b.status} history={b.statusHistory} />

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#E4DCCD] text-xs">
                    <div className="space-y-1 text-[#4A433B]">
                      {b.mode === 'online' && b.meetingLink && (
                        <a href={b.meetingLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#C2560A] font-medium hover:underline">
                          Join Live Puja Video Call <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {b.mode === 'offline' && b.venueAddress && (
                        <p><strong>Venue:</strong> {b.venueAddress}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <button type="button" onClick={() => window.print()} className="text-[#5F564D] hover:text-[#221F1D] underline underline-offset-4">
                        Print Receipt
                      </button>
                      {!['Completed', 'Cancelled', 'Refunded', 'Refund Requested'].includes(b.status) && (
                        <button type="button" onClick={() => handleCancelBooking(b)} className="text-rose-700 hover:underline">
                          Request Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
        ) : tab === 'family' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-4">
              {family.length === 0 ? (
                <p className="text-sm text-[#5F564D] bg-white border border-[#E4DCCD] rounded-lg p-6">
                  No saved family devotee profiles yet. Save one to auto-fill future bookings in a single click.
                </p>
              ) : (
                family.map((f) => (
                  <div key={f.id} className="bg-white border border-[#E4DCCD] rounded-lg p-5 flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <h3 className="font-display text-xl font-semibold text-[#221F1D]">{f.fullName}</h3>
                      <p className="text-xs text-[#5F564D]">
                        {f.label} · {f.relation} · Gotra: {f.gotra}
                        {f.nakshatra ? ` · Nakshatra: ${f.nakshatra}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteFamily(f.id)}
                      aria-label={`Delete profile ${f.fullName}`}
                      className="p-2 text-rose-700 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleAddFamily} className="lg:col-span-5 bg-white border border-[#E4DCCD] rounded-lg p-6 space-y-3 h-fit">
              <h2 className="font-display text-2xl font-semibold text-[#221F1D]">Save Family Member</h2>
              <input required placeholder="Profile label (e.g. Father, Self)" value={newFam.label} onChange={(e) => setNewFam({ ...newFam, label: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              <input required placeholder="Full name *" value={newFam.fullName} onChange={(e) => setNewFam({ ...newFam, fullName: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              <input required placeholder="Gotra *" value={newFam.gotra} onChange={(e) => setNewFam({ ...newFam, gotra: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              <input placeholder="Relation (Self, Spouse, Parent)" value={newFam.relation} onChange={(e) => setNewFam({ ...newFam, relation: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              <input placeholder="Nakshatra (optional)" value={newFam.nakshatra} onChange={(e) => setNewFam({ ...newFam, nakshatra: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              <button type="submit" className="w-full py-2.5 text-sm font-medium bg-[#C2560A] text-white rounded-md">
                Save Profile
              </button>
            </form>
          </div>
        ) : tab === 'payments' ? (
          <div className="bg-white border border-[#E4DCCD] rounded-lg overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-[#E4DCCD] bg-[#FDFBF7] text-xs text-[#5F564D]">
                <tr>
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Booking</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4DCCD]">
                {payments.length === 0 ? (
                  <tr><td colSpan={5} className="py-10 text-center text-[#5F564D]">No payments recorded yet.</td></tr>
                ) : (
                  payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums">{p.paymentRef}</td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums">{p.bookingRef}</td>
                      <td className="py-3 px-4">{p.method}</td>
                      <td className="py-3 px-4 capitalize">{p.status}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{formatCurrency(p.amountInr, currency)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : tab === 'wishlist' ? (
          wishlist.length === 0 ? (
            <p className="text-sm text-[#5F564D] bg-white border border-[#E4DCCD] rounded-lg p-8 text-center">
              You haven’t saved any pujas yet. Tap the heart icon on any puja card to save it here.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {wishlist.map((p) => (
                <Link key={p.id} to={`/pujas/${p.slug}`} className="bg-white border border-[#E4DCCD] rounded-lg p-5 hover:border-[#C2560A]">
                  <h3 className="font-display text-xl font-semibold">{p.name}</h3>
                  <p className="text-xs text-[#5F564D] mt-1">{p.duration} · {formatCurrency(p.startingPriceInr, currency)}</p>
                </Link>
              ))}
            </div>
          )
        ) : tab === 'notifications' ? (
          <div className="space-y-3">
            {notifications.length === 0 ? (
              <p className="text-sm text-[#5F564D] bg-white border border-[#E4DCCD] rounded-lg p-8 text-center">No notifications yet.</p>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className={`p-4 border rounded-lg flex items-start justify-between gap-4 ${n.read ? 'bg-white border-[#E4DCCD]' : 'bg-[#FFF7ED] border-[#E8C5A0]'}`}>
                  <div className="flex items-start gap-3">
                    <Bell className="w-4 h-4 text-[#C2560A] shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-sm font-semibold text-[#221F1D]">{n.title}</h3>
                      <p className="text-xs text-[#5F564D] mt-0.5">{n.body}</p>
                    </div>
                  </div>
                  {!n.read && (
                    <button type="button" onClick={() => handleMarkRead(n.id)} className="text-xs text-[#6E1D31] underline shrink-0">
                      Mark read
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        ) : tab === 'support' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-4">
              {tickets.length === 0 ? (
                <p className="text-sm text-[#5F564D] bg-white border border-[#E4DCCD] rounded-lg p-6">No support tickets opened.</p>
              ) : (
                tickets.map((t) => (
                  <div key={t.id} className="bg-white border border-[#E4DCCD] rounded-lg p-5 space-y-2">
                    <div className="flex justify-between text-xs text-[#5F564D]">
                      <span className="font-mono">{t.ticketRef}</span>
                      <span>{t.status}</span>
                    </div>
                    <h3 className="font-semibold text-[#221F1D]">{t.subject}</h3>
                    <div className="space-y-2 pt-2 border-t border-[#E4DCCD]">
                      {t.messages.map((m) => (
                        <p key={m.id} className="text-xs text-[#4A433B]">
                          <strong>{m.senderName}:</strong> {m.text}
                        </p>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleCreateTicket} className="lg:col-span-5 bg-white border border-[#E4DCCD] rounded-lg p-6 space-y-3 h-fit">
              <h2 className="font-display text-2xl font-semibold">Open Support Ticket</h2>
              <input required placeholder="Subject" value={newTicket.subject} onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              <input placeholder="Booking Ref (optional)" value={newTicket.bookingRef} onChange={(e) => setNewTicket({ ...newTicket, bookingRef: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              <textarea required rows={3} placeholder="Describe your question" value={newTicket.message} onChange={(e) => setNewTicket({ ...newTicket, message: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              <button type="submit" className="w-full py-2.5 text-sm font-medium bg-[#C2560A] text-white rounded-md">
                Submit Ticket
              </button>
            </form>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <form onSubmit={handleSaveProfile} className="bg-white border border-[#E4DCCD] rounded-lg p-6 space-y-4">
              <h2 className="font-display text-2xl font-semibold">Personal Details</h2>
              <input required placeholder="First name" value={profileForm.firstName} onChange={(e) => setProfileForm({ ...profileForm, firstName: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              <input required placeholder="Last name" value={profileForm.lastName} onChange={(e) => setProfileForm({ ...profileForm, lastName: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              <input required placeholder="Mobile" value={profileForm.mobile} onChange={(e) => setProfileForm({ ...profileForm, mobile: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              <button type="submit" className="px-5 py-2 text-sm font-medium bg-[#C2560A] text-white rounded-md">Save Changes</button>
            </form>
            <form onSubmit={handleChangePassword} className="bg-white border border-[#E4DCCD] rounded-lg p-6 space-y-4">
              <h2 className="font-display text-2xl font-semibold">Change Password</h2>
              <input required type="password" placeholder="Current password" value={passForm.currentPassword} onChange={(e) => setPassForm({ ...passForm, currentPassword: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              <input required type="password" minLength={8} placeholder="New password (min 8 chars)" value={passForm.newPassword} onChange={(e) => setPassForm({ ...passForm, newPassword: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
              <button type="submit" className="px-5 py-2 text-sm font-medium bg-[#6E1D31] text-white rounded-md">Update Password</button>
            </form>
          </div>
        )}
      </div>
    </>
  );
}
