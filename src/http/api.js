import { Router } from './router.js';
import { readJson, send, authenticate } from './middleware.js';
import { newToken, tokenHash, verifyPassword } from '../auth/auth.js';
import { BookingError } from '../booking-service.js';
import { isIsoDate } from '../domain/time.js';

/**
 * Builds the request handler from the router + services. Returning a plain
 * `(req, res)` function makes the whole API trivially testable over a real
 * ephemeral HTTP server (see test/api.test.js).
 */
export function createApp({ repo, bookings }) {
  const router = new Router();

  const publicUser = (u) => (u ? { id: u.id, email: u.email, name: u.name, role: u.role } : null);

  // ---- health ----
  router.get('/api/health', (_req, res) => send(res, 200, { ok: true }));

  // ---- auth ----
  router.post('/api/auth/register', async (req, res) => {
    const body = await readJson(req);
    if (!body.email || !body.name || !body.password) {
      return send(res, 400, { error: 'email, name and password are required' });
    }
    if (String(body.password).length < 6) {
      return send(res, 400, { error: 'password must be at least 6 characters' });
    }
    if (repo.userByEmail(body.email)) return send(res, 409, { error: 'email already registered' });
    const user = repo.createUser(body);
    const token = newToken();
    repo.createSession(user.id, tokenHash(token));
    return send(res, 201, { user: publicUser(user), token });
  });

  router.post('/api/auth/login', async (req, res) => {
    const body = await readJson(req);
    const user = repo.userByEmail(body.email ?? '');
    if (!user || !verifyPassword(body.password ?? '', user.password)) {
      return send(res, 401, { error: 'invalid credentials' });
    }
    const token = newToken();
    repo.createSession(user.id, tokenHash(token));
    return send(res, 200, { user: publicUser(user), token });
  });

  router.post('/api/auth/logout', (req, res) => {
    const m = /^Bearer\s+(.+)$/.exec(req.headers.authorization ?? '');
    if (m) repo.destroySession(tokenHash(m[1]));
    return send(res, 200, { ok: true });
  });

  router.get('/api/me', (req, res) => {
    const user = authenticate(repo, req);
    if (!user) return send(res, 401, { error: 'unauthenticated' });
    return send(res, 200, { user: publicUser(user) });
  });

  // ---- catalogue & availability ----
  router.get('/api/services', (_req, res) => send(res, 200, { services: repo.services() }));

  router.get('/api/availability', (req, res, _params, url) => {
    const serviceId = url.searchParams.get('service');
    const date = url.searchParams.get('date');
    if (!isIsoDate(date ?? '')) return send(res, 400, { error: 'date must be YYYY-MM-DD' });
    try {
      return send(res, 200, { date, service: serviceId, slots: bookings.availability({ serviceId, date }) });
    } catch (e) {
      if (e instanceof BookingError) return send(res, 404, { error: e.message, code: e.code });
      throw e;
    }
  });

  // ---- appointments ----
  router.post('/api/appointments', async (req, res) => {
    const user = authenticate(repo, req);
    if (!user) return send(res, 401, { error: 'unauthenticated' });
    const body = await readJson(req);
    if (!isIsoDate(body.date ?? '')) return send(res, 400, { error: 'date must be YYYY-MM-DD' });
    try {
      const appt = bookings.book({
        userId: user.id,
        serviceId: body.service,
        date: body.date,
        start: body.start,
        notes: body.notes,
      });
      return send(res, 201, { appointment: appt });
    } catch (e) {
      if (e instanceof BookingError) {
        const status = e.code === 'conflict' ? 409 : e.code === 'forbidden' ? 403 : 400;
        return send(res, status, { error: e.message, code: e.code });
      }
      throw e;
    }
  });

  router.get('/api/appointments', (req, res) => {
    const user = authenticate(repo, req);
    if (!user) return send(res, 401, { error: 'unauthenticated' });
    const list = user.role === 'admin' ? bookings.allAppointments() : bookings.myAppointments(user.id);
    return send(res, 200, { appointments: list });
  });

  router.patch('/api/appointments/:id/cancel', (req, res, params) => {
    const user = authenticate(repo, req);
    if (!user) return send(res, 401, { error: 'unauthenticated' });
    try {
      const appt = bookings.cancel({ appointmentId: Number(params.id), user });
      return send(res, 200, { appointment: appt });
    } catch (e) {
      if (e instanceof BookingError) {
        const status = e.code === 'forbidden' ? 403 : e.code === 'not-found' ? 404 : 400;
        return send(res, status, { error: e.message, code: e.code });
      }
      throw e;
    }
  });

  router.patch('/api/appointments/:id/complete', (req, res, params) => {
    const user = authenticate(repo, req);
    if (!user) return send(res, 401, { error: 'unauthenticated' });
    try {
      const appt = bookings.complete({ appointmentId: Number(params.id), user });
      return send(res, 200, { appointment: appt });
    } catch (e) {
      if (e instanceof BookingError) {
        const status = e.code === 'forbidden' ? 403 : e.code === 'not-found' ? 404 : 400;
        return send(res, status, { error: e.message, code: e.code });
      }
      throw e;
    }
  });

  // The dispatch function Node's http server expects.
  return async function handler(req, res) {
    try {
      const url = new URL(req.url, 'http://localhost');
      const route = router.match(req.method, url.pathname);
      if (!route) return send(res, 404, { error: 'not found' });
      return await route.handler(req, res, route.params, url);
    } catch (err) {
      const status = err.status ?? 500;
      return send(res, status, { error: err.message ?? 'internal error' });
    }
  };
}
