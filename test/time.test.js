import test from 'node:test';
import assert from 'node:assert/strict';
import { toMinutes, toHHMM, isIsoDate, weekday, slotStarts, overlaps } from '../src/domain/time.js';

test('toMinutes parses HH:MM and rejects garbage', () => {
  assert.equal(toMinutes('09:30'), 570);
  assert.equal(toMinutes('23:59'), 1439);
  assert.throws(() => toMinutes('9-30'), /Invalid time/);
  assert.throws(() => toMinutes('25:00'), /Out-of-range/);
  assert.throws(() => toMinutes('10:75'), /Out-of-range/);
});

test('toHHMM is the inverse of toMinutes', () => {
  assert.equal(toHHMM(570), '09:30');
  assert.equal(toHHMM(0), '00:00');
  assert.equal(toHHMM(1439), '23:59');
});

test('isIsoDate accepts real dates and rejects impossible ones', () => {
  assert.equal(isIsoDate('2026-02-28'), true);
  assert.equal(isIsoDate('2026-02-30'), false);
  assert.equal(isIsoDate('2026-13-01'), false);
  assert.equal(isIsoDate('26-01-01'), false);
});

test('weekday returns the UTC day index', () => {
  assert.equal(weekday('2026-12-06'), 0); // Sunday
  assert.equal(weekday('2026-12-07'), 1); // Monday
});

test('slotStarts lays out a grid that fits inside the window', () => {
  assert.deepEqual(slotStarts({ open: 540, close: 660, duration: 30 }), [540, 570, 600, 630]);
});

test('overlaps is half-open (touching edges do not overlap)', () => {
  assert.equal(overlaps(0, 30, 30, 30), false);
  assert.equal(overlaps(0, 30, 15, 30), true);
});
