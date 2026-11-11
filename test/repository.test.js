import test from 'node:test';
import assert from 'node:assert/strict';
import { Repository } from '../src/store/repository.js';
import { verifyPassword } from '../src/auth/auth.js';

function repo() {
  const r = Repository.open(':memory:');
  r.seedServices();
  return r;
}

test('createUser lower-cases emails and hashes the password', () => {
  const r = repo();
  const u = r.createUser({ email: 'A@Example.COM', name: 'A', password: 'secret1' });
  assert.equal(u.email, 'a@example.com');
  assert.ok(u.password.startsWith('scrypt:'));
  assert.ok(verifyPassword('secret1', u.password));
  assert.ok(!verifyPassword('wrong', u.password));
});

test('seeded services are queryable by duration order', () => {
  const r = repo();
  const services = r.services();
  assert.equal(services.length, 4);
  assert.equal(services[0].duration, 30);
});

test('the partial unique index blocks a second active booking of one slot', () => {
  const r = repo();
  const u = r.createUser({ email: 'x@y.z', name: 'X', password: 'pw1234' });
  r.createAppointment({ userId: u.id, serviceId: 'consult-30', date: '2026-12-07', start: 600, duration: 30 });
  assert.throws(
    () => r.createAppointment({ userId: u.id, serviceId: 'consult-30', date: '2026-12-07', start: 600, duration: 30 }),
    /UNIQUE/,
  );
});

test('cancelling frees the slot for re-booking', () => {
  const r = repo();
  const u = r.createUser({ email: 'x@y.z', name: 'X', password: 'pw1234' });
  const a = r.createAppointment({ userId: u.id, serviceId: 'consult-30', date: '2026-12-07', start: 600, duration: 30 });
  assert.ok(r.cancelAppointment(a.id));
  // No longer active, so the unique index allows a fresh booking.
  const b = r.createAppointment({ userId: u.id, serviceId: 'consult-30', date: '2026-12-07', start: 600, duration: 30 });
  assert.equal(b.status, 'booked');
  assert.equal(r.bookedOn('2026-12-07').length, 1);
});

test('completing an appointment is idempotent-safe (only active rows change)', () => {
  const r = repo();
  const u = r.createUser({ email: 'x@y.z', name: 'X', password: 'pw1234' });
  const a = r.createAppointment({ userId: u.id, serviceId: 'consult-30', date: '2026-12-07', start: 600, duration: 30 });
  assert.ok(r.completeAppointment(a.id));
  assert.equal(r.completeAppointment(a.id), null);
});
