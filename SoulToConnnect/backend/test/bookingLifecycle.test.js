const test = require('node:test');
const assert = require('node:assert/strict');
const {
  canCancelServiceBooking,
  canRescheduleServiceBooking,
  isCallJoinable,
} = require('../src/utils/bookingLifecycle');

const now = new Date('2027-01-01T10:00:00.000Z');
const booking = (overrides = {}) => ({
  status: 'CONFIRMED',
  deliveryMode: 'online',
  slot: { startAt: new Date('2027-01-01T14:00:00.000Z') },
  payment: { status: 'PAID' },
  ...overrides,
});

test('customer cancellation respects the configured cutoff', () => {
  const previous = process.env.SERVICE_CANCELLATION_CUTOFF_HOURS;
  process.env.SERVICE_CANCELLATION_CUTOFF_HOURS = '2';
  assert.equal(canCancelServiceBooking(booking(), 'customer', now).allowed, true);
  assert.equal(canCancelServiceBooking(booking({ slot: { startAt: new Date('2027-01-01T11:00:00.000Z') } }), 'customer', now).allowed, false);
  if (previous === undefined) delete process.env.SERVICE_CANCELLATION_CUTOFF_HOURS;
  else process.env.SERVICE_CANCELLATION_CUTOFF_HOURS = previous;
});

test('provider may cancel before start but nobody may cancel active or completed work', () => {
  assert.equal(canCancelServiceBooking(booking(), 'provider', now).allowed, true);
  assert.equal(canCancelServiceBooking(booking({ status: 'IN_PROGRESS' }), 'provider', now).allowed, false);
  assert.equal(canCancelServiceBooking(booking({ status: 'COMPLETED' }), 'customer', now).allowed, false);
});

test('rescheduling requires a future paid confirmed booking', () => {
  assert.equal(canRescheduleServiceBooking(booking(), 'customer', now).allowed, true);
  assert.equal(canRescheduleServiceBooking(booking({ payment: { status: 'PENDING' } }), 'customer', now).allowed, false);
  assert.equal(canRescheduleServiceBooking(booking({ status: 'CANCELLED' }), 'provider', now).allowed, false);
});

test('video rooms only accept paid active online bookings', () => {
  assert.equal(isCallJoinable(booking()), true);
  assert.equal(isCallJoinable(booking({ status: 'IN_PROGRESS' })), true);
  assert.equal(isCallJoinable(booking({ deliveryMode: 'in_person' })), false);
  assert.equal(isCallJoinable(booking({ status: 'CANCELLED' })), false);
  assert.equal(isCallJoinable(booking({ status: 'COMPLETED' })), false);
  assert.equal(isCallJoinable(booking({ payment: { status: 'REFUNDED' } })), false);
});
