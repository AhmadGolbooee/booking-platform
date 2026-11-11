import test from 'node:test';
import assert from 'node:assert/strict';
import { freeSlots, canBook } from '../src/domain/availability.js';
import { toMinutes } from '../src/domain/time.js';

const hours = { open: '09:00', close: '12:00' };

test('freeSlots returns the full grid when nothing is booked', () => {
  const slots = freeSlots({ date: '2026-12-07', duration: 30, hours });
  assert.deepEqual(slots, ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30']);
});

test('freeSlots removes slots that clash with a booking', () => {
  const booked = [{ start: toMinutes('10:00'), duration: 30 }];
  const slots = freeSlots({ date: '2026-12-07', duration: 30, hours, booked });
  assert.ok(!slots.includes('10:00'));
  assert.ok(slots.includes('09:30'));
  assert.ok(slots.includes('10:30'));
});

test('a long booking blocks every overlapping grid slot', () => {
  const booked = [{ start: toMinutes('10:00'), duration: 60 }];
  const slots = freeSlots({ date: '2026-12-07', duration: 30, hours, booked });
  assert.ok(!slots.includes('10:00'));
  assert.ok(!slots.includes('10:30'));
});

test('a closed day yields no slots', () => {
  assert.deepEqual(freeSlots({ date: '2026-12-06', duration: 30, hours: null }), []);
});

test('a buffer around bookings also blocks adjacent slots', () => {
  const booked = [{ start: toMinutes('10:00'), duration: 30 }];
  // 15-minute buffer removes 09:30 and 10:30 too.
  const slots = freeSlots({ date: '2026-12-07', duration: 30, hours, booked, buffer: 15 });
  assert.deepEqual(slots, ['09:00', '11:00', '11:30']);
});

test('canBook reports the precise reason', () => {
  assert.deepEqual(canBook({ start: '08:00', duration: 30, hours }), { ok: false, reason: 'outside-hours' });
  assert.deepEqual(canBook({ start: '11:45', duration: 30, hours }), { ok: false, reason: 'outside-hours' });
  assert.deepEqual(canBook({ start: '09:00', duration: 30, hours: null }), { ok: false, reason: 'closed' });
  const booked = [{ start: toMinutes('09:00'), duration: 30 }];
  assert.deepEqual(canBook({ start: '09:00', duration: 30, hours, booked }), { ok: false, reason: 'conflict' });
  assert.deepEqual(canBook({ start: '10:00', duration: 30, hours, booked }), { ok: true, reason: null });
});
