import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword, newToken, tokenHash, requireRole } from '../src/auth/auth.js';

test('hashPassword produces salted, verifiable hashes', () => {
  const a = hashPassword('hunter2');
  const b = hashPassword('hunter2');
  assert.notEqual(a, b); // different salt each time
  assert.ok(verifyPassword('hunter2', a));
  assert.ok(!verifyPassword('hunter3', a));
});

test('verifyPassword rejects malformed stored values', () => {
  assert.equal(verifyPassword('x', 'not-a-hash'), false);
});

test('tokens are opaque and hash deterministically', () => {
  const t = newToken();
  assert.equal(t.length, 48);
  assert.equal(tokenHash(t), tokenHash(t));
  assert.notEqual(tokenHash(t), tokenHash(newToken()));
});

test('requireRole gates by role', () => {
  assert.deepEqual(requireRole('admin')(null), { ok: false, reason: 'unauthenticated' });
  assert.deepEqual(requireRole('admin')({ role: 'customer' }), { ok: false, reason: 'forbidden' });
  assert.deepEqual(requireRole('staff', 'admin')({ role: 'staff' }), { ok: true });
});
