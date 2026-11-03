# Booking API reference

Base URL: `http://localhost:3000`. All bodies are JSON; authenticated routes
expect `Authorization: Bearer <token>`.

| Method | Path | Auth | Description |
|--------|------|:----:|-------------|
| GET  | `/api/health` | – | Liveness probe. |
| POST | `/api/auth/register` | – | Create a customer; returns a token. |
| POST | `/api/auth/login` | – | Exchange credentials for a token. |
| POST | `/api/auth/logout` | bearer | Invalidate the current token. |
| GET  | `/api/me` | bearer | Current user. |
| GET  | `/api/services` | – | Service catalogue. |
| GET  | `/api/availability?service=<id>&date=<YYYY-MM-DD>` | – | Free start times. |
| POST | `/api/appointments` | bearer | Book a slot. |
| GET  | `/api/appointments` | bearer | Own appointments (all, for admins). |
| PATCH| `/api/appointments/:id/cancel` | bearer | Owner or staff. |
| PATCH| `/api/appointments/:id/complete` | bearer | Staff only. |

## Examples

```bash
# register
curl -s localhost:3000/api/auth/register \
  -H 'content-type: application/json' \
  -d '{"email":"me@x.co","name":"Me","password":"secret1"}'

# availability for a 30-minute consultation on Monday 2026-12-07
curl -s 'localhost:3000/api/availability?service=consult-30&date=2026-12-07'

# book the 09:00 slot (use the token from register)
curl -s localhost:3000/api/appointments \
  -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"service":"consult-30","date":"2026-12-07","start":"09:00"}'
```

## Status codes

- `400` invalid input or a scheduling rule violation (`outside-hours`, `closed`)
- `401` missing/invalid token
- `403` authenticated but not allowed (`forbidden`)
- `404` unknown service or appointment
- `409` slot already taken (`conflict`) or duplicate email

## Double-booking protection

Two layers: the availability engine rejects overlaps *before* insert, and a
**partial unique index** on `appointments(date, start) WHERE status = 'booked'`
guarantees, at the database level, that two concurrent requests cannot both win
the same slot. Cancelling a booking removes it from the index, freeing the slot.
