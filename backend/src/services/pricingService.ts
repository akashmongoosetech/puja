import type { BookingStatus } from '../types/index';
import { getDb } from '../config/database';
import { ENV } from '../config/env';

export const VALID_BOOKING_STATUSES: BookingStatus[] = [
  'Pending',
  'Awaiting Payment',
  'Confirmed',
  'Pandit Assigned',
  'Scheduled',
  'In Progress',
  'Completed',
  'Cancelled',
  'Rejected',
  'Refund Requested',
  'Refunded',
];

export function adminConfigStatus() {
  const db = getDb();
  if (ENV.ADMIN_PASSWORD && ENV.ADMIN_PASSWORD.length >= 8) {
    return { configured: true, source: 'env' as const };
  }
  if (db.adminConfig) {
    return { configured: true, source: 'setup' as const };
  }
  return { configured: false, source: 'none' as const };
}

export function computeCouponDiscount(
  code: string | undefined,
  subtotalInr: number,
  mode: 'online' | 'offline'
): { discountInr: number; appliedCode?: string; error?: string } {
  if (!code || !code.trim()) return { discountInr: 0 };
  const normalized = code.trim().toUpperCase();
  const db = getDb();
  const coupon = db.coupons.find((c) => c.code.toUpperCase() === normalized);
  if (!coupon || !coupon.active) {
    return { discountInr: 0, error: 'Coupon code is invalid or inactive.' };
  }
  const today = new Date().toISOString().slice(0, 10);
  if (coupon.expiresAt && coupon.expiresAt < today) {
    return { discountInr: 0, error: 'This coupon has expired.' };
  }
  if (coupon.usedCount >= coupon.usageLimit) {
    return { discountInr: 0, error: 'This coupon has reached its usage limit.' };
  }
  if (coupon.modeRestriction !== 'all' && coupon.modeRestriction !== mode) {
    return { discountInr: 0, error: `Coupon applies only to ${coupon.modeRestriction} puja bookings.` };
  }
  if (subtotalInr < coupon.minBookingInr) {
    return { discountInr: 0, error: `Minimum booking amount is ₹${coupon.minBookingInr.toLocaleString('en-IN')}.` };
  }
  let raw = coupon.type === 'percent' ? Math.round((subtotalInr * coupon.value) / 100) : coupon.value;
  raw = Math.min(raw, coupon.maxDiscountInr, subtotalInr);
  return { discountInr: Math.max(0, raw), appliedCode: coupon.code };
}
