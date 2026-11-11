import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { buildServer } from '../src/server.js';

// End-to-end tests over a real ephemeral HTTP server backed by :memory: SQLite.
let server;
let base;

before(async () => {
  server = buildServer({ dbPath: ':memory:' });
  await new Promise((res) => server.listen(0, res));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

const req = (method, path, { token, body } = {}) =>
  fetch(base + path, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

test('health endpoint responds', async () => {
  const r = await req('GET', '/api/health');
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true });
});

test('register -> login -> me round-trip', async () => {
  const reg = await req('POST', '/api/auth/register', { body: { email: 'a@b.co', name: 'Ali', password: 'secret1' } });
  assert.equal(reg.status, 201);
  const { token } = await reg.json();

  const me = await req('GET', '/api/me', { token });
  assert.equal((await me.json()).user.email, 'a@b.co');

  const dup = await req('POST', '/api/auth/register', { body: { email: 'a@b.co', name: 'Ali', password: 'secret1' } });
  assert.equal(dup.status, 409);

  const login = await req('POST', '/api/auth/login', { body: { email: 'a@b.co', password: 'secret1' } });
  assert.equal(login.status, 200);
  const bad = await req('POST', '/api/auth/login', { body: { email: 'a@b.co', password: 'nope' } });
  assert.equal(bad.status, 401);
});

test('full booking flow: availability, book, conflict, cancel', async () => {
  const reg = await req('POST', '/api/auth/register', { body: { email: 'c@d.co', name: 'C', password: 'secret1' } });
  const { token } = await reg.json();

  // 2026-12-07 is a Monday: 09:00-18:00.
  const avail = await req('GET', '/api/availability?service=consult-30&date=2026-12-07');
  const { slots } = await avail.json();
  assert.ok(slots.includes('09:00'));

  const book = await req('POST', '/api/appointments', {
    token,
    body: { service: 'consult-30', date: '2026-12-07', start: '09:00' },
  });
  assert.equal(book.status, 201);
  const { appointment } = await book.json();
  assert.equal(appointment.status, 'booked');

  // Same slot again -> 409.
  const clash = await req('POST', '/api/appointments', {
    token,
    body: { service: 'consult-30', date: '2026-12-07', start: '09:00' },
  });
  assert.equal(clash.status, 409);

  // Availability now excludes 09:00.
  const after2 = await (await req('GET', '/api/availability?service=consult-30&date=2026-12-07')).json();
  assert.ok(!after2.slots.includes('09:00'));

  // Cancel frees it.
  const cancel = await req('PATCH', `/api/appointments/${appointment.id}/cancel`, { token });
  assert.equal(cancel.status, 200);
  const afterCancel = await (await req('GET', '/api/availability?service=consult-30&date=2026-12-07')).json();
  assert.ok(afterCancel.slots.includes('09:00'));
});

test('booking outside business hours is rejected', async () => {
  const reg = await req('POST', '/api/auth/register', { body: { email: 'e@f.co', name: 'E', password: 'secret1' } });
  const { token } = await reg.json();
  // 2026-12-06 is a Sunday -> closes at 16:00.
  const r = await req('POST', '/api/appointments', {
    token,
    body: { service: 'deep-60', date: '2026-12-06', start: '17:30' },
  });
  assert.equal(r.status, 400);
  assert.equal((await r.json()).code, 'outside-hours');
});

test('a customer cannot complete an appointment (staff only)', async () => {
  const reg = await req('POST', '/api/auth/register', { body: { email: 'g@h.co', name: 'G', password: 'secret1' } });
  const { token } = await reg.json();
  const book = await req('POST', '/api/appointments', {
    token,
    body: { service: 'consult-30', date: '2026-12-08', start: '10:00' },
  });
  const { appointment } = await book.json();
  const r = await req('PATCH', `/api/appointments/${appointment.id}/complete`, { token });
  assert.equal(r.status, 403);
});

test('unauthenticated requests are rejected', async () => {
  const r = await req('GET', '/api/appointments');
  assert.equal(r.status, 401);
});
