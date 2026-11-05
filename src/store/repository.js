import { openDb } from './db.js';
import { SERVICES } from '../domain/services.js';
import { hashPassword } from '../auth/auth.js';

/**
 * Data-access layer. Every method takes/returns plain JS objects; SQL never
 * leaks upward. All statements are prepared for safety and speed.
 */
export class Repository {
  constructor(db) {
    this.db = db;
    this.q = {
      insertUser: db.prepare('INSERT INTO users (email, name, password, role) VALUES (?, ?, ?, ?)'),
      userByEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
      userById: db.prepare('SELECT * FROM users WHERE id = ?'),
      insertSession: db.prepare('INSERT INTO sessions (token_hash, user_id) VALUES (?, ?)'),
      sessionUser: db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?'),
      deleteSession: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
      upsertService: db.prepare('INSERT INTO services (id, name, duration, price) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, duration=excluded.duration, price=excluded.price'),
      allServices: db.prepare('SELECT * FROM services ORDER BY duration'),
      insertAppt: db.prepare('INSERT INTO appointments (user_id, service_id, date, start, duration, notes) VALUES (?, ?, ?, ?, ?, ?)'),
      apptById: db.prepare('SELECT * FROM appointments WHERE id = ?'),
      bookedOn: db.prepare("SELECT start, duration FROM appointments WHERE date = ? AND status = 'booked'"),
      apptsForUser: db.prepare('SELECT * FROM appointments WHERE user_id = ? ORDER BY date, start'),
      allAppts: db.prepare('SELECT * FROM appointments ORDER BY date, start'),
      cancelAppt: db.prepare("UPDATE appointments SET status = 'cancelled' WHERE id = ? AND status = 'booked'"),
      completeAppt: db.prepare("UPDATE appointments SET status = 'completed' WHERE id = ? AND status = 'booked'"),
    };
  }

  static open(path = ':memory:') {
    return new Repository(openDb(path));
  }

  seedServices() {
    for (const s of SERVICES) this.q.upsertService.run(s.id, s.name, s.duration, s.price);
  }

  createUser({ email, name, password, role = 'customer' }) {
    const info = this.q.insertUser.run(email.toLowerCase(), name, hashPassword(password), role);
    return this.q.userById.get(info.lastInsertRowid);
  }

  userByEmail(email) { return this.q.userByEmail.get(email.toLowerCase()) ?? null; }
  userById(id) { return this.q.userById.get(id) ?? null; }

  createSession(userId, tokenHash) { this.q.insertSession.run(tokenHash, userId); }
  userForSession(tokenHash) { return this.q.sessionUser.get(tokenHash) ?? null; }
  destroySession(tokenHash) { this.q.deleteSession.run(tokenHash); }

  services() { return this.q.allServices.all(); }

  bookedOn(date) { return this.q.bookedOn.all(date); }

  createAppointment({ userId, serviceId, date, start, duration, notes = null }) {
    const info = this.q.insertAppt.run(userId, serviceId, date, start, duration, notes);
    return this.q.apptById.get(info.lastInsertRowid);
  }

  appointment(id) { return this.q.apptById.get(id) ?? null; }
  appointmentsForUser(id) { return this.q.apptsForUser.all(id); }
  allAppointments() { return this.q.allAppts.all(); }

  cancelAppointment(id) {
    const info = this.q.cancelAppt.run(id);
    return info.changes > 0 ? this.q.apptById.get(id) : null;
  }

  completeAppointment(id) {
    const info = this.q.completeAppt.run(id);
    return info.changes > 0 ? this.q.apptById.get(id) : null;
  }
}
