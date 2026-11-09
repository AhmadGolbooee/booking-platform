import { freeSlots, canBook } from './domain/availability.js';
import { weekday, toMinutes } from './domain/time.js';
import { DEFAULT_HOURS, hoursForWeekday } from './domain/hours.js';
import { findService } from './domain/services.js';

/**
 * Application service that ties the pure availability engine to persistence and
 * business rules. The HTTP layer only talks to this class.
 */

export class BookingError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export class BookingService {
  constructor(repo, { hours = DEFAULT_HOURS, buffer = 0 } = {}) {
    this.repo = repo;
    this.hours = hours;
    this.buffer = buffer;
  }

  hoursOn(date) {
    return hoursForWeekday(this.hours, weekday(date));
  }

  /** Free start times for a service on a date. */
  availability({ serviceId, date }) {
    const service = findService(serviceId);
    if (!service) throw new BookingError('unknown-service', `No service "${serviceId}"`);
    return freeSlots({
      date,
      duration: service.duration,
      hours: this.hoursOn(date),
      booked: this.repo.bookedOn(date),
      buffer: this.buffer,
    });
  }

  /**
   * Book an appointment. Enforces: service exists, window is inside business
   * hours, no overlap. The database's partial unique index is the final
   * backstop against a race where two requests pass the check simultaneously.
   */
  book({ userId, serviceId, date, start, notes }) {
    const service = findService(serviceId);
    if (!service) throw new BookingError('unknown-service', `No service "${serviceId}"`);

    const check = canBook({
      start,
      duration: service.duration,
      hours: this.hoursOn(date),
      booked: this.repo.bookedOn(date),
      buffer: this.buffer,
    });
    if (!check.ok) throw new BookingError(check.reason, `Cannot book: ${check.reason}`);

    const startMin = toMinutes(start);
    try {
      return this.repo.createAppointment({
        userId,
        serviceId,
        date,
        start: startMin,
        duration: service.duration,
        notes,
      });
    } catch (err) {
      // Unique-constraint violation => someone grabbed the slot first.
      if (String(err.message).includes('UNIQUE')) {
        throw new BookingError('conflict', 'That slot was just taken.');
      }
      throw err;
    }
  }

  cancel({ appointmentId, user }) {
    const appt = this.repo.appointment(appointmentId);
    if (!appt) throw new BookingError('not-found', 'Appointment not found');
    const isOwner = appt.user_id === user.id;
    const isStaff = user.role === 'staff' || user.role === 'admin';
    if (!isOwner && !isStaff) throw new BookingError('forbidden', 'Not your appointment');
    if (appt.status !== 'booked') throw new BookingError('not-active', 'Appointment is not active');
    return this.repo.cancelAppointment(appointmentId);
  }

  complete({ appointmentId, user }) {
    if (user.role !== 'staff' && user.role !== 'admin') {
      throw new BookingError('forbidden', 'Staff only');
    }
    const appt = this.repo.appointment(appointmentId);
    if (!appt) throw new BookingError('not-found', 'Appointment not found');
    return this.repo.completeAppointment(appointmentId);
  }

  myAppointments(userId) {
    return this.repo.appointmentsForUser(userId);
  }

  allAppointments() {
    return this.repo.allAppointments();
  }
}
