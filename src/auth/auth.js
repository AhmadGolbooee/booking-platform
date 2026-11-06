import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

// Password hashing (scrypt) and opaque bearer-token sessions. No external deps:
// this is deliberately small and self-contained.

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [scheme, salt, hash] = stored.split(':');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export function newToken() {
  return randomBytes(24).toString('hex');
}

export function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

export const ROLES = ['customer', 'staff', 'admin'];

/** Requires the caller's role to be one of `allowed`. Returns a guard fn. */
export function requireRole(...allowed) {
  return (user) => {
    if (!user) return { ok: false, reason: 'unauthenticated' };
    if (!allowed.includes(user.role)) return { ok: false, reason: 'forbidden' };
    return { ok: true };
  };
}
