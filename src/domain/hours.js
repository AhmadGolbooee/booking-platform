// Default weekly business hours, indexed by weekday (0 = Sunday).
// null means closed.
export const DEFAULT_HOURS = [
  { open: '10:00', close: '16:00' }, // Sun
  { open: '09:00', close: '18:00' }, // Mon
  { open: '09:00', close: '18:00' }, // Tue
  { open: '09:00', close: '18:00' }, // Wed
  { open: '09:00', close: '18:00' }, // Thu
  { open: '09:00', close: '14:00' }, // Fri
  null,                              // Sat (closed)
];

export function hoursForWeekday(table, weekday) {
  return table[weekday] ?? null;
}
