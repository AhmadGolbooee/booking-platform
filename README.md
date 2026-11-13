# Booking Platform

A small but complete appointment-booking backend: a pure **availability engine**,
double-booking protection at the database level, password/session auth, and a
role-aware REST API — built on Node's standard library and SQLite, with **zero
third-party runtime dependencies**.

## Highlights

- **Availability engine** (`src/domain/availability.js`): fully unit-tested pure
  logic that turns weekly business hours + existing bookings into free start
  times, with optional spacing buffers.
- **Double-booking protection in two layers**: an overlap check before insert,
  and a **partial unique index** (`appointments(date, start) WHERE status='booked'`)
  that makes a race impossible even under concurrent requests.
- **Auth without libraries**: scrypt password hashing and opaque bearer tokens
  (SHA-256 hashed at rest), with `customer` / `staff` / `admin` roles.
- **Role rules**: only owners or staff may cancel; only staff may complete.
- **SQLite via `node:sqlite`** — persistence with no native build step.
- **27 tests**, including an **end-to-end API suite** that boots a real HTTP
  server on an ephemeral port and drives the full book → conflict → cancel flow.

## Quick start

```bash
npm start        # http://localhost:3000  (file-backed SQLite)
npm run seed     # create demo users + bookings
npm test         # run the suite (domain + repository + full HTTP API)
```

Demo accounts created by `npm run seed`:

| Email | Password | Role |
|-------|----------|------|
| `admin@book.local` | `admin123` | admin |
| `staff@book.local` | `staff123` | staff |
| `customer@book.local` | `cust123` | customer |

Open `web/index.html` while the server runs for a minimal browser client.

## Architecture

```
src/
  domain/
    time.js          minute/date helpers (timezone-safe integer maths)
    availability.js  the pure scheduling engine
    hours.js         weekly business-hours table
    services.js      service catalogue (duration + price)
  auth/auth.js       scrypt hashing, tokens, role guards
  store/
    db.js            schema + migration (node:sqlite)
    repository.js    prepared-statement data access layer
  booking-service.js application rules, ties engine + repository
  http/
    router.js        tiny regex router
    middleware.js     JSON body parsing, auth, responses
    api.js           route table -> (req,res) handler
  server.js          entry point
web/                 minimal demo client
```

## Why no framework

The point of this project is the *booking domain*, so the HTTP layer is kept
deliberately thin (~40-line router) to keep attention on the availability maths
and the concurrency guarantee. Swapping in Express/Fastify later would be a
drop-in change to `src/http/api.js`.

## Data model

`users ──< sessions`, `users ──< appointments >── services`. An appointment
stores `date` (ISO) and `start` (minutes from midnight) as integers, so all
overlap reasoning is integer arithmetic with no timezone or DST hazards.

## License

MIT © Seyed Ahmad Golbooee
