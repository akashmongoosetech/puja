import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Video, MapPin, Check, ArrowLeft, ShieldCheck } from 'lucide-react';
import { apiRequest, type Puja, type DevoteeProfile, type Booking } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { SeoHead } from '../components/SeoHead';
import { calculateBookingTotals, formatCurrency, getTodayKolkataDate } from '../utils/bookingLogic';

interface SlotItem {
  slot: string;
  remaining: number;
  available: boolean;
}

export function BookingPage() {
  const { pujaSlug } = useParams<{ pujaSlug: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, settings, currency, setAuthRedirectPath } = useAuth();

  const [puja, setPuja] = useState<Puja | null>(null);
  const [loading, setLoading] = useState(true);
  const [familyProfiles, setFamilyProfiles] = useState<DevoteeProfile[]>([]);

  const [mode, setMode] = useState<'online' | 'offline'>('online');
  const [packageId, setPackageId] = useState<string>(searchParams.get('package') || 'basic');
  const [date, setDate] = useState<string>(() => {
    const today = getTodayKolkataDate();
    const d = new Date(today + 'T00:00:00+05:30');
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [timeSlot, setTimeSlot] = useState<string>('');
  const [paymentOption, setPaymentOption] = useState<'full' | 'advance'>('full');

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountInr: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);

  const [devotee, setDevotee] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    mobile: user?.mobile || '',
    email: user?.email || '',
    gotra: '',
    nakshatra: '',
    rashi: '',
    dob: '',
    familyMembers: '',
    city: '',
    country: 'India',
    participants: 1,
    preferredLanguage: 'Hindi',
    specialInstructions: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Payment Checkout Dialog State
  const [pendingOrder, setPendingOrder] = useState<{
    booking: Booking;
    orderId: string;
    amountInr: number;
    previewSignatureToken?: string;
  } | null>(null);
  const [payMethod, setPayMethod] = useState('UPI');
  const [verifying, setVerifying] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);

  useEffect(() => {
    if (!user) {
      setAuthRedirectPath(`/booking/${pujaSlug}`);
      navigate('/login', { replace: true });
      return;
    }
    if (!pujaSlug) return;
    setLoading(true);
    Promise.all([
      apiRequest<{ puja: Puja }>(`/api/v1/pujas/${pujaSlug}`),
      user.role === 'USER' ? apiRequest<DevoteeProfile[]>('/api/v1/users/family') : Promise.resolve([]),
    ])
      .then(([res, fam]) => {
        setPuja(res.puja);
        setFamilyProfiles(fam);
        if (!res.puja.onlineAvailable && res.puja.offlineAvailable) setMode('offline');
        if (!res.puja.packages.some((p) => p.id === packageId) && res.puja.packages[0]) {
          setPackageId(res.puja.packages[0].id);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load puja.'))
      .finally(() => setLoading(false));
  }, [pujaSlug, user, navigate, setAuthRedirectPath, packageId]);

  useEffect(() => {
    if (!pujaSlug || !date) return;
    apiRequest<{ slots: SlotItem[] }>(`/api/v1/availability/${pujaSlug}?date=${date}&mode=${mode}`)
      .then((res) => {
        setSlots(res.slots);
        const firstOpen = res.slots.find((s) => s.available);
        setTimeSlot(firstOpen ? firstOpen.slot : '');
      })
      .catch(() => setSlots([]));
  }, [pujaSlug, date, mode]);

  if (!user || loading) {
    return (
      <div className="max-w-[1000px] mx-auto px-6 py-16">
        <div className="h-[420px] bg-[#F4EFE6] rounded-lg animate-pulse" />
      </div>
    );
  }

  if (!puja) {
    return (
      <div className="max-w-[700px] mx-auto px-6 py-24 text-center space-y-3">
        <h1 className="font-display text-3xl font-semibold">Puja unavailable</h1>
        <p className="text-sm text-[#5F564D]">{error}</p>
        <Link to="/pujas" className="text-sm text-[#C2560A] underline">Browse all pujas</Link>
      </div>
    );
  }

  const selectedPkg = puja.packages.find((p) => p.id === packageId) || puja.packages[0];
  const advancePct = settings?.advancePercent || 30;
  const totals = calculateBookingTotals(
    selectedPkg.priceInr,
    appliedCoupon?.discountInr || 0,
    paymentOption,
    advancePct
  );

  function applyFamilyProfile(fp: DevoteeProfile) {
    const [first, ...rest] = fp.fullName.split(' ');
    setDevotee((prev) => ({
      ...prev,
      firstName: first || prev.firstName,
      lastName: rest.join(' ') || prev.lastName,
      gotra: fp.gotra,
      nakshatra: fp.nakshatra || '',
      rashi: fp.rashi || '',
      dob: fp.dob || '',
      mobile: fp.phone || prev.mobile,
    }));
  }

  async function handleValidateCoupon() {
    setCouponMsg(null);
    if (!couponInput.trim()) return;
    try {
      const res = await apiRequest<{ code: string; discountInr: number }>('/api/v1/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({
          code: couponInput,
          pujaSlug: puja!.slug,
          packageId: selectedPkg.id,
          mode,
        }),
      });
      setAppliedCoupon({ code: res.code, discountInr: res.discountInr });
      setCouponMsg(`Applied ${res.code} (−₹${res.discountInr.toLocaleString('en-IN')}).`);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponMsg(err instanceof Error ? err.message : 'Coupon invalid.');
    }
  }

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!timeSlot) {
      setError('Please pick an available time slot.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{
        booking: Booking;
        order: { orderId: string; amountInr: number; previewSignatureToken?: string };
      }>('/api/v1/bookings/order', {
        method: 'POST',
        body: JSON.stringify({
          pujaSlug: puja!.slug,
          mode,
          packageId: selectedPkg.id,
          date,
          timeSlot,
          couponCode: appliedCoupon?.code,
          paymentOption,
          devotee: { ...devotee, participants: Number(devotee.participants) },
        }),
      });
      setPendingOrder({
        booking: res.booking,
        orderId: res.order.orderId,
        amountInr: res.order.amountInr,
        previewSignatureToken: res.order.previewSignatureToken,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create booking order.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmPayment() {
    if (!pendingOrder) return;
    setVerifying(true);
    setError(null);
    try {
      const res = await apiRequest<{ booking: Booking }>(`/api/v1/bookings/${pendingOrder.booking.id}/verify-payment`, {
        method: 'POST',
        body: JSON.stringify({
          orderId: pendingOrder.orderId,
          gatewayPaymentId: `pay_${pendingOrder.orderId}`,
          signature: pendingOrder.previewSignatureToken || '',
          method: payMethod,
        }),
      });
      setConfirmedBooking(res.booking);
      setPendingOrder(null);
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment verification failed.');
    } finally {
      setVerifying(false);
    }
  }

  if (confirmedBooking) {
    return (
      <div className="max-w-[680px] mx-auto px-6 py-16">
        <div className="bg-white border border-[#E4DCCD] rounded-lg p-8 text-center space-y-5">
          <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
            <Check className="w-6 h-6" />
          </div>
          <h1 className="font-display text-4xl font-semibold text-[#221F1D]">Booking Confirmed</h1>
          <p className="text-sm text-[#5F564D]">
            Your booking reference is{' '}
            <strong className="font-mono text-[#6E1D31] font-medium">{confirmedBooking.bookingRef}</strong>
          </p>
          <div className="text-left bg-[#FDFBF7] border border-[#E4DCCD] rounded-md p-5 text-sm space-y-2">
            <div className="flex justify-between"><span className="text-[#5F564D]">Puja</span><strong>{confirmedBooking.pujaName}</strong></div>
            <div className="flex justify-between"><span className="text-[#5F564D]">Mode</span><strong className="capitalize">{confirmedBooking.mode} Puja</strong></div>
            <div className="flex justify-between"><span className="text-[#5F564D]">Package</span><strong>{confirmedBooking.packageName}</strong></div>
            <div className="flex justify-between"><span className="text-[#5F564D]">Schedule (IST)</span><strong className="font-mono tabular-nums">{confirmedBooking.date} · {confirmedBooking.timeSlot}</strong></div>
            <div className="flex justify-between"><span className="text-[#5F564D]">Paid</span><strong className="font-mono tabular-nums">{formatCurrency(confirmedBooking.amountPaidInr, currency)}</strong></div>
            <div className="flex justify-between"><span className="text-[#5F564D]">Status</span><strong>{confirmedBooking.status}</strong></div>
          </div>
          <p className="text-xs text-[#5F564D]">
            Our admin desk will assign a Vedic pandit and update your meeting link or venue notes live in your dashboard.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link to="/user/dashboard" className="px-6 py-2.5 text-sm font-medium bg-[#C2560A] text-white rounded-md">
              Track in User Dashboard
            </Link>
            <Link to="/pujas" className="px-5 py-2.5 text-sm font-medium border border-[#E4DCCD] text-[#221F1D] rounded-md">
              Browse Pujas
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <SeoHead
        title={`Book ${puja.name} | Mahakal Seva`}
        description={`Reserve ${puja.name} in Ujjain with transparent IST slot availability and live booking tracking.`}
      />

      <div className="max-w-[1160px] mx-auto px-6 py-10 space-y-8">
        <div>
          <Link to={`/pujas/${puja.slug}`} className="inline-flex items-center gap-1.5 text-xs text-[#5F564D] hover:text-[#221F1D]">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to {puja.name}
          </Link>
          <h1 className="mt-3 font-display text-4xl font-semibold text-[#221F1D]">Book {puja.name}</h1>
          <p className="text-sm text-[#5F564D] mt-1">All dates and slots follow Indian Standard Time (Asia/Kolkata).</p>
        </div>

        {error && (
          <p className="text-sm text-rose-800 bg-rose-50 border border-rose-200 px-4 py-3 rounded-md">{error}</p>
        )}

        <form onSubmit={handleCreateOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-8 space-y-10">
            {/* Step 1: Booking Mode */}
            <section className="space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#221F1D]">1. Choose Participation Mode</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  disabled={!puja.onlineAvailable}
                  onClick={() => {
                    setMode('online');
                    setAppliedCoupon(null);
                  }}
                  className={`text-left p-5 rounded-lg border transition-colors ${
                    mode === 'online'
                      ? 'bg-white border-[#C2560A] ring-1 ring-[#C2560A]'
                      : 'bg-white border-[#E4DCCD] hover:border-[#C2560A]/50 disabled:opacity-40'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold text-sm text-[#221F1D]">
                    <Video className="w-4 h-4 text-[#C2560A]" />
                    Online Puja (Live Video)
                  </div>
                  <p className="text-xs text-[#5F564D] mt-2 leading-relaxed">
                    Join from anywhere worldwide via video call for Sankalp with completion photos.
                  </p>
                </button>

                <button
                  type="button"
                  disabled={!puja.offlineAvailable}
                  onClick={() => {
                    setMode('offline');
                    setAppliedCoupon(null);
                  }}
                  className={`text-left p-5 rounded-lg border transition-colors ${
                    mode === 'offline'
                      ? 'bg-white border-[#6E1D31] ring-1 ring-[#6E1D31]'
                      : 'bg-white border-[#E4DCCD] hover:border-[#6E1D31]/50 disabled:opacity-40'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold text-sm text-[#221F1D]">
                    <MapPin className="w-4 h-4 text-[#6E1D31]" />
                    Offline Puja (Visit Ujjain)
                  </div>
                  <p className="text-xs text-[#5F564D] mt-2 leading-relaxed">
                    Attend in person near Ram Ghat or our designated courtyard with samagri prepared.
                  </p>
                </button>
              </div>
            </section>

            {/* Step 2: Package Selection */}
            <section className="space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#221F1D]">2. Select Package</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {puja.packages.map((pkg) => (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => {
                      setPackageId(pkg.id);
                      setAppliedCoupon(null);
                    }}
                    className={`text-left p-4 rounded-lg border flex flex-col justify-between gap-3 transition-colors ${
                      packageId === pkg.id
                        ? 'bg-white border-[#C2560A] ring-1 ring-[#C2560A]'
                        : 'bg-white border-[#E4DCCD] hover:border-[#C2560A]/50'
                    }`}
                  >
                    <div>
                      <h3 className="font-display text-xl font-semibold text-[#221F1D]">{pkg.name}</h3>
                      <p className="text-[11px] text-[#5F564D]">{pkg.audience}</p>
                    </div>
                    <div className="font-mono text-lg font-medium text-[#6E1D31] tabular-nums">
                      {formatCurrency(pkg.priceInr, currency)}
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Step 3: Date & Slot */}
            <section className="space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#221F1D]">3. Select Date & Time Slot (IST)</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="bk-date" className="block text-xs font-medium text-[#5F564D] mb-1">Preferred date</label>
                  <input
                    id="bk-date"
                    type="date"
                    required
                    min={getTodayKolkataDate()}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#E4DCCD] rounded-md"
                  />
                </div>
                <div className="sm:col-span-2">
                  <span className="block text-xs font-medium text-[#5F564D] mb-1">Available slots</span>
                  <div className="flex flex-wrap gap-2">
                    {slots.map((s) => (
                      <button
                        key={s.slot}
                        type="button"
                        disabled={!s.available}
                        onClick={() => setTimeSlot(s.slot)}
                        className={`px-3.5 py-2 text-xs font-mono rounded-md border transition-colors ${
                          timeSlot === s.slot
                            ? 'bg-[#6E1D31] text-white border-[#6E1D31]'
                            : s.available
                              ? 'bg-white border-[#E4DCCD] text-[#221F1D] hover:border-[#C2560A]'
                              : 'bg-[#F4EFE6] border-[#E4DCCD] text-[#A2988B] line-through cursor-not-allowed'
                        }`}
                      >
                        {s.slot} ({s.remaining} left)
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Step 4: Devotee Info */}
            <section className="space-y-4 bg-white border border-[#E4DCCD] rounded-lg p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-semibold text-[#221F1D]">4. Devotee & Sankalp Details</h2>
                {familyProfiles.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-[#5F564D]">Auto-fill saved profile:</span>
                    {familyProfiles.map((fp) => (
                      <button
                        key={fp.id}
                        type="button"
                        onClick={() => applyFamilyProfile(fp)}
                        className="px-2.5 py-1 bg-[#F4EFE6] hover:bg-[#EAE1D3] border border-[#E4DCCD] rounded text-[#6E1D31] font-medium"
                      >
                        {fp.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="d-first" className="block text-xs font-medium text-[#5F564D] mb-1">First name *</label>
                  <input id="d-first" required value={devotee.firstName} onChange={(e) => setDevotee({ ...devotee, firstName: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
                </div>
                <div>
                  <label htmlFor="d-last" className="block text-xs font-medium text-[#5F564D] mb-1">Last name *</label>
                  <input id="d-last" required value={devotee.lastName} onChange={(e) => setDevotee({ ...devotee, lastName: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
                </div>
                <div>
                  <label htmlFor="d-mobile" className="block text-xs font-medium text-[#5F564D] mb-1">Mobile / WhatsApp *</label>
                  <input id="d-mobile" required value={devotee.mobile} onChange={(e) => setDevotee({ ...devotee, mobile: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
                </div>
                <div>
                  <label htmlFor="d-email" className="block text-xs font-medium text-[#5F564D] mb-1">Email *</label>
                  <input id="d-email" type="email" required value={devotee.email} onChange={(e) => setDevotee({ ...devotee, email: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
                </div>
                <div>
                  <label htmlFor="d-gotra" className="block text-xs font-medium text-[#5F564D] mb-1">Gotra *</label>
                  <input id="d-gotra" required value={devotee.gotra} onChange={(e) => setDevotee({ ...devotee, gotra: e.target.value })} placeholder="e.g. Kashyap, Bharadwaj" className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
                </div>
                <div>
                  <label htmlFor="d-lang" className="block text-xs font-medium text-[#5F564D] mb-1">Preferred pandit language</label>
                  <select id="d-lang" value={devotee.preferredLanguage} onChange={(e) => setDevotee({ ...devotee, preferredLanguage: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]">
                    <option>Hindi</option>
                    <option>English</option>
                    <option>Sanskrit</option>
                    <option>Marathi</option>
                    <option>Gujarati</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="d-nakshatra" className="block text-xs font-medium text-[#5F564D] mb-1">Nakshatra (optional)</label>
                  <input id="d-nakshatra" value={devotee.nakshatra} onChange={(e) => setDevotee({ ...devotee, nakshatra: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
                </div>
                <div>
                  <label htmlFor="d-rashi" className="block text-xs font-medium text-[#5F564D] mb-1">Rashi (optional)</label>
                  <input id="d-rashi" value={devotee.rashi} onChange={(e) => setDevotee({ ...devotee, rashi: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
                </div>
                <div>
                  <label htmlFor="d-city" className="block text-xs font-medium text-[#5F564D] mb-1">City *</label>
                  <input id="d-city" required value={devotee.city} onChange={(e) => setDevotee({ ...devotee, city: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
                </div>
                <div>
                  <label htmlFor="d-country" className="block text-xs font-medium text-[#5F564D] mb-1">Country *</label>
                  <input id="d-country" required value={devotee.country} onChange={(e) => setDevotee({ ...devotee, country: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="d-family" className="block text-xs font-medium text-[#5F564D] mb-1">Family member names for Sankalp (optional)</label>
                  <input id="d-family" value={devotee.familyMembers} onChange={(e) => setDevotee({ ...devotee, familyMembers: e.target.value })} placeholder="Comma-separated names" className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
                </div>
                <div>
                  <label htmlFor="d-part" className="block text-xs font-medium text-[#5F564D] mb-1">Participants</label>
                  <input id="d-part" type="number" min={1} max={selectedPkg.maxParticipants} value={devotee.participants} onChange={(e) => setDevotee({ ...devotee, participants: Number(e.target.value) })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
                </div>
                <div>
                  <label htmlFor="d-note" className="block text-xs font-medium text-[#5F564D] mb-1">Special instructions (optional)</label>
                  <input id="d-note" value={devotee.specialInstructions} onChange={(e) => setDevotee({ ...devotee, specialInstructions: e.target.value })} className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]" />
                </div>
              </div>
            </section>
          </div>

          {/* Sticky Summary Column */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-white border border-[#E4DCCD] rounded-lg p-6 space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#221F1D]">Booking Summary</h2>
            <div className="space-y-2 text-sm pb-4 border-b border-[#E4DCCD]">
              <div className="flex justify-between"><span className="text-[#5F564D]">Puja</span><strong className="text-right">{puja.name}</strong></div>
              <div className="flex justify-between"><span className="text-[#5F564D]">Mode</span><strong className="capitalize">{mode}</strong></div>
              <div className="flex justify-between"><span className="text-[#5F564D]">Package</span><strong>{selectedPkg.name}</strong></div>
              <div className="flex justify-between"><span className="text-[#5F564D]">Date</span><strong className="font-mono tabular-nums">{date}</strong></div>
              <div className="flex justify-between"><span className="text-[#5F564D]">Slot (IST)</span><strong className="font-mono tabular-nums">{timeSlot || '—'}</strong></div>
            </div>

            {/* Coupon */}
            <div className="space-y-2">
              <label htmlFor="bk-coupon" className="block text-xs font-medium text-[#5F564D]">Coupon code (try UJJAIN10 or ONLINE15)</label>
              <div className="flex gap-2">
                <input
                  id="bk-coupon"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Enter code"
                  className="flex-1 px-3 py-2 text-xs uppercase border border-[#E4DCCD] rounded-md bg-[#FDFBF7]"
                />
                <button
                  type="button"
                  onClick={handleValidateCoupon}
                  className="px-3 py-2 text-xs font-medium border border-[#6E1D31] text-[#6E1D31] hover:bg-[#6E1D31] hover:text-white rounded-md transition-colors"
                >
                  Apply
                </button>
              </div>
              {couponMsg && <p className="text-[11px] text-[#5F564D]">{couponMsg}</p>}
            </div>

            {/* Payment Option */}
            <div className="space-y-2 pt-2 border-t border-[#E4DCCD]">
              <span className="block text-xs font-medium text-[#5F564D]">Payment option</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentOption('full')}
                  className={`py-2 text-xs font-medium rounded-md border ${
                    paymentOption === 'full' ? 'bg-[#6E1D31] text-white border-[#6E1D31]' : 'bg-[#FDFBF7] border-[#E4DCCD]'
                  }`}
                >
                  Full Payment
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentOption('advance')}
                  className={`py-2 text-xs font-medium rounded-md border ${
                    paymentOption === 'advance' ? 'bg-[#6E1D31] text-white border-[#6E1D31]' : 'bg-[#FDFBF7] border-[#E4DCCD]'
                  }`}
                >
                  {advancePct}% Advance
                </button>
              </div>
            </div>

            <div className="space-y-1.5 text-sm pt-2 border-t border-[#E4DCCD]">
              <div className="flex justify-between text-[#5F564D]">
                <span>Package total</span>
                <span className="font-mono tabular-nums">{formatCurrency(totals.subtotal, currency)}</span>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount ({appliedCoupon?.code})</span>
                  <span className="font-mono tabular-nums">−{formatCurrency(totals.discount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold text-base text-[#221F1D] pt-2 border-t border-[#E4DCCD]">
                <span>Payable now</span>
                <span className="font-mono tabular-nums">{formatCurrency(totals.payNow, currency)}</span>
              </div>
              {totals.remaining > 0 && (
                <p className="text-[11px] text-[#5F564D]">
                  Remaining balance {formatCurrency(totals.remaining, currency)} due before ritual.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting || !timeSlot}
              className="w-full py-3 text-sm font-medium bg-[#C2560A] hover:bg-[#A64706] disabled:opacity-50 text-white rounded-md transition-colors"
            >
              {submitting ? 'Preparing order...' : 'Proceed to Secure Checkout'}
            </button>

            <p className="flex items-center gap-1.5 text-[11px] text-[#7A7065]">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              Server-verified pricing & signed payment confirmation.
            </p>
          </aside>
        </form>
      </div>

      {/* Verifiable Checkout Modal */}
      {pendingOrder && (
        <div role="dialog" aria-modal="true" aria-label="Complete Payment" className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-lg p-6 space-y-5 border border-[#E4DCCD]">
            <div>
              <p className="text-xs text-[#C2560A] font-medium">Sandbox Payment Verification</p>
              <h2 className="font-display text-2xl font-semibold text-[#221F1D] mt-0.5">
                Order {pendingOrder.booking.bookingRef}
              </h2>
              <p className="text-xs text-[#5F564D] mt-1">
                Razorpay live keys are not set in environment variables. Completing this step runs server-side HMAC signature verification in sandbox mode.
              </p>
            </div>

            <div className="p-4 bg-[#FDFBF7] border border-[#E4DCCD] rounded-md flex items-center justify-between">
              <span className="text-sm text-[#5F564D]">Amount to verify</span>
              <span className="font-mono text-xl font-medium text-[#221F1D] tabular-nums">
                {formatCurrency(pendingOrder.amountInr, currency)}
              </span>
            </div>

            <div className="space-y-2">
              <label htmlFor="pay-method" className="block text-xs font-medium text-[#5F564D]">Payment method</label>
              <select
                id="pay-method"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E4DCCD] rounded-md bg-[#FDFBF7]"
              >
                <option value="UPI">UPI (Google Pay / PhonePe)</option>
                <option value="Card">Debit / Credit Card</option>
                <option value="Net Banking">Net Banking</option>
                <option value="International Card">International Card</option>
              </select>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPendingOrder(null)}
                className="flex-1 py-2.5 text-sm font-medium border border-[#E4DCCD] text-[#5F564D] rounded-md"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={verifying}
                onClick={handleConfirmPayment}
                className="flex-1 py-2.5 text-sm font-medium bg-[#C2560A] hover:bg-[#A64706] disabled:opacity-50 text-white rounded-md"
              >
                {verifying ? 'Verifying...' : 'Verify & Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
