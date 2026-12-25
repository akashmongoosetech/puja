import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectIdentifierType,
  calculateBookingTotals,
  getLifecycleIndex,
  evaluatePasswordStrength,
  formatCurrency,
} from './bookingLogic';

test('detectIdentifierType distinguishes email, mobile, and username', () => {
  assert.equal(detectIdentifierType('devotee@example.com'), 'email');
  assert.equal(detectIdentifierType('+91 98260 12345'), 'mobile');
  assert.equal(detectIdentifierType('9826012345'), 'mobile');
  assert.equal(detectIdentifierType('raghav_ujjain'), 'username');
});

test('calculateBookingTotals handles full and advance payments with clamped discounts', () => {
  const full = calculateBookingTotals(5100, 510, 'full', 30);
  assert.deepEqual(full, { subtotal: 5100, discount: 510, total: 4590, payNow: 4590, remaining: 0 });

  const advance = calculateBookingTotals(4000, 500, 'advance', 30);
  assert.deepEqual(advance, { subtotal: 4000, discount: 500, total: 3500, payNow: 1050, remaining: 2450 });

  const overDiscount = calculateBookingTotals(1000, 2500, 'full', 30);
  assert.equal(overDiscount.total, 0);
  assert.equal(overDiscount.payNow, 0);
});

test('getLifecycleIndex maps booking status progression accurately', () => {
  assert.equal(getLifecycleIndex('Awaiting Payment'), -1);
  assert.equal(getLifecycleIndex('Confirmed'), 0);
  assert.equal(getLifecycleIndex('Pandit Assigned'), 1);
  assert.equal(getLifecycleIndex('Scheduled'), 2);
  assert.equal(getLifecycleIndex('In Progress'), 3);
  assert.equal(getLifecycleIndex('Completed'), 4);
  assert.equal(getLifecycleIndex('Cancelled'), -2);
});

test('evaluatePasswordStrength scores passwords consistently', () => {
  assert.equal(evaluatePasswordStrength('abc').label, 'Weak');
  assert.equal(evaluatePasswordStrength('Abcd1234!').label, 'Very strong');
});

test('formatCurrency formats INR and USD cleanly', () => {
  assert.match(formatCurrency(3100, 'INR'), /3,100/);
  assert.match(formatCurrency(8400, 'USD'), /\$100/);
});
