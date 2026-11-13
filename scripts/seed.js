// Creates a demo dataset in the file-backed database.
// Run with:  npm run seed
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { Repository } from '../src/store/repository.js';
import { BookingService } from '../src/booking-service.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(root, 'data'), { recursive: true });
const repo = Repository.open(join(root, 'data', 'booking.db'));
repo.seedServices();

if (!repo.userByEmail('admin@book.local')) {
  const admin = repo.createUser({ email: 'admin@book.local', name: 'Admin', password: 'admin123', role: 'admin' });
  const staff = repo.createUser({ email: 'staff@book.local', name: 'Sara (staff)', password: 'staff123', role: 'staff' });
  const customer = repo.createUser({ email: 'customer@book.local', name: 'Ali', password: 'cust123', role: 'customer' });

  const bookings = new BookingService(repo);
  bookings.book({ userId: customer.id, serviceId: 'consult-30', date: '2026-12-07', start: '09:00' });
  bookings.book({ userId: customer.id, serviceId: 'deep-60', date: '2026-12-08', start: '14:00' });
  console.log('seeded users:', admin.email, staff.email, customer.email);
} else {
  console.log('database already seeded');
}
console.log('done.');
