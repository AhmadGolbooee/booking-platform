import { DatabaseSync } from 'node:sqlite';

/**
 * Thin wrapper over node:sqlite that creates the schema and exposes prepared
 * statements. Passing ":memory:" gives an isolated database for the test suite;
 * a file path gives persistence for the running server.
 */
export function openDb(path = ':memory:') {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON');
  migrate(db);
  return db;
}

export function migrate(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS services (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      duration INTEGER NOT NULL,
      price INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      service_id TEXT NOT NULL REFERENCES services(id),
      date TEXT NOT NULL,
      start INTEGER NOT NULL,          -- minutes from midnight
      duration INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'booked',  -- booked | cancelled | completed
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Application-level guard against double booking: an active appointment
    -- occupies a unique (service-less) slot per date+start. Cancelled rows are
    -- excluded by making the partial index only cover active statuses.
    CREATE UNIQUE INDEX IF NOT EXISTS idx_active_slot
      ON appointments (date, start)
      WHERE status = 'booked';
  `);
}
