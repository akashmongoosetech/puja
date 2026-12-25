export type BookingLifecycleStep =
  | 'Confirmed'
  | 'Pandit Assigned'
  | 'Scheduled'
  | 'In Progress'
  | 'Completed';

export const LIFECYCLE_STEPS: BookingLifecycleStep[] = [
  'Confirmed',
  'Pandit Assigned',
  'Scheduled',
  'In Progress',
  'Completed',
];

export function detectIdentifierType(input: string): 'email' | 'mobile' | 'username' {
  const trimmed = input.trim();
  if (trimmed.includes('@')) return 'email';
  const digits = trimmed.replace(/[\s+\-()]/g, '');
  if (/^\d{8,15}$/.test(digits)) return 'mobile';
  return 'username';
}

export function getLifecycleIndex(status: string): number {
  const idx = LIFECYCLE_STEPS.indexOf(status as BookingLifecycleStep);
  if (idx >= 0) return idx;
  if (status === 'Pending' || status === 'Awaiting Payment') return -1;
  return -2; // Cancelled / Rejected / Refunded terminal state
}

export function calculateBookingTotals(
  packagePriceInr: number,
  discountInr: number,
  paymentOption: 'full' | 'advance',
  advancePercent = 30
): { subtotal: number; discount: number; total: number; payNow: number; remaining: number } {
  const subtotal = Math.max(0, Math.round(packagePriceInr));
  const discount = Math.min(subtotal, Math.max(0, Math.round(discountInr)));
  const total = subtotal - discount;
  const clampedPct = Math.min(100, Math.max(10, advancePercent));
  const payNow = paymentOption === 'advance' ? Math.round((total * clampedPct) / 100) : total;
  const remaining = Math.max(0, total - payNow);
  return { subtotal, discount, total, payNow, remaining };
}

export function formatCurrency(amountInr: number, currency: 'INR' | 'USD' = 'INR'): string {
  if (currency === 'USD') {
    const usd = amountInr / 84;
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(usd);
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amountInr);
}

export function evaluatePasswordStrength(password: string): { score: number; label: string } {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^a-zA-Z0-9]/.test(password)) score += 1;
  if (score <= 1) return { score, label: 'Weak' };
  if (score === 2) return { score, label: 'Fair' };
  if (score === 3) return { score, label: 'Strong' };
  return { score, label: 'Very strong' };
}

export function getTodayKolkataDate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return parts;
}

export function getStatusTone(status: string): string {
  switch (status) {
    case 'Completed':
      return 'text-emerald-800 bg-emerald-50 border-emerald-200';
    case 'Confirmed':
    case 'Pandit Assigned':
    case 'Scheduled':
    case 'In Progress':
      return 'text-amber-900 bg-amber-50 border-amber-200';
    case 'Cancelled':
    case 'Rejected':
    case 'Refunded':
      return 'text-rose-900 bg-rose-50 border-rose-200';
    case 'Refund Requested':
    case 'Awaiting Payment':
    case 'Pending':
    default:
      return 'text-stone-700 bg-stone-100 border-stone-200';
  }
}

export function formatShortDate(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}/.test(dateStr)) return dateStr;
  const d = new Date(dateStr.slice(0, 10) + 'T00:00:00+05:30');
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(d);
}
