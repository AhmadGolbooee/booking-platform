// Time helpers. Everything is handled as minutes-from-midnight plus a plain
// ISO date string (YYYY-MM-DD), which keeps the availability maths integer-only
// and free of timezone bugs.

/** Parse "HH:MM" into minutes from midnight. Throws on malformed input. */
export function toMinutes(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) throw new Error(`Invalid time "${hhmm}", expected HH:MM`);
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) throw new Error(`Out-of-range time "${hhmm}"`);
  return h * 60 + min;
}

/** Format minutes-from-midnight back to "HH:MM". */
export function toHHMM(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** True if the string is a valid ISO calendar date (YYYY-MM-DD). */
export function isIsoDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Weekday index (0=Sunday) for an ISO date. */
export function weekday(isoDate) {
  return new Date(`${isoDate}T00:00:00Z`).getUTCDay();
}

/**
 * Generate candidate start times on a grid.
 * @param {object} p
 * @param {number} p.open   opening minute
 * @param {number} p.close  closing minute
 * @param {number} p.duration  slot length in minutes
 * @param {number} [p.step] grid step (defaults to the duration)
 */
export function slotStarts({ open, close, duration, step }) {
  const s = step ?? duration;
  const out = [];
  for (let t = open; t + duration <= close; t += s) out.push(t);
  return out;
}

/** Do two [start, start+duration) intervals overlap? */
export function overlaps(aStart, aDur, bStart, bDur) {
  return aStart < bStart + bDur && bStart < aStart + aDur;
}
