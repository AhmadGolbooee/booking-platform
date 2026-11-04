import { toMinutes, slotStarts, overlaps } from './time.js';

/**
 * The availability engine — the heart of the booking platform.
 *
 * Given a service, a set of weekly business hours and the appointments already
 * booked on a date, it returns the free start times. This is pure logic with no
 * I/O, which is exactly why it is heavily unit-tested.
 */

/**
 * @param {object} p
 * @param {string} p.date        ISO date
 * @param {number} p.duration    service duration in minutes
 * @param {{open:string,close:string}|null} p.hours  business hours for that weekday
 * @param {Array<{start:number,duration:number}>} p.booked  existing appointments (minutes)
 * @param {number} [p.step]      grid step
 * @returns {string[]} free start times as "HH:MM"
 */
export function freeSlots({ date, duration, hours, booked = [], step, buffer = 0 }) {
  if (!hours) return []; // closed that day
  const open = toMinutes(hours.open);
  const close = toMinutes(hours.close);
  const starts = slotStarts({ open, close, duration, step });

  return starts
    .filter((start) => {
      const end = start + duration;
      return !booked.some((b) =>
        overlaps(start, duration, b.start - buffer, b.duration + buffer * 2),
      );
    })
    .map((m) => {
      const h = Math.floor(m / 60);
      const mm = m % 60;
      return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    });
}

/**
 * Can a specific [start, start+duration) window be booked?
 * Returns { ok, reason }.
 */
export function canBook({ start, duration, hours, booked = [], buffer = 0 }) {
  if (!hours) return { ok: false, reason: 'closed' };
  const open = toMinutes(hours.open);
  const close = toMinutes(hours.close);
  const s = toMinutes(start);
  if (s < open || s + duration > close) return { ok: false, reason: 'outside-hours' };
  const clash = booked.some((b) => overlaps(s, duration, b.start - buffer, b.duration + buffer * 2));
  if (clash) return { ok: false, reason: 'conflict' };
  return { ok: true, reason: null };
}
