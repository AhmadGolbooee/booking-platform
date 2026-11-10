import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Repository } from './store/repository.js';
import { BookingService } from './booking-service.js';
import { createApp } from './http/api.js';

/**
 * Entry point. Uses a file-backed SQLite database for persistence and listens
 * on PORT (default 3000).
 */
export function buildServer({ dbPath } = {}) {
  const path = dbPath ?? process.env.DB_PATH ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'booking.db');
  const repo = Repository.open(path);
  repo.seedServices();
  const bookings = new BookingService(repo);
  return createServer(createApp({ repo, bookings }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { mkdirSync } = await import('node:fs');
  mkdirSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'data'), { recursive: true });
  const port = Number(process.env.PORT ?? 3000);
  buildServer().listen(port, () => console.log(`Booking API listening on http://localhost:${port}`));
}
