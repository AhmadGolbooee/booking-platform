// Service catalogue with durations. Kept as data so it can be seeded into the
// database or used directly by the availability engine.
export const SERVICES = [
  { id: 'consult-30', name: 'Consultation', duration: 30, price: 250000 },
  { id: 'haircut-45', name: 'Haircut & Styling', duration: 45, price: 400000 },
  { id: 'deep-60', name: 'Deep Treatment', duration: 60, price: 650000 },
  { id: 'session-90', name: 'Full Session', duration: 90, price: 900000 },
];

export function findService(id) {
  return SERVICES.find((s) => s.id === id) ?? null;
}
