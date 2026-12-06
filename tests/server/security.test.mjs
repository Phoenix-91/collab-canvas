import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'node:http';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';

process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/security-test';
process.env.JWT_SECRET = 'security-test-only-secret-at-least-32-characters';
process.env.CLIENT_URL = 'http://localhost:3000';
process.env.COOKIE_SECURE = 'false';
process.env.COOKIE_SAME_SITE = 'lax';

const { passwordSchema } = await import('../../dist/server/validation.js');
const { tokenSession, authenticatedSession } = await import(
  '../../dist/server/services/session.js'
);
const { User, Board } = await import('../../dist/server/models/index.js');
const { access } = await import('../../dist/server/services/boards.js');
const { createApp } = await import('../../dist/server/app.js');
const userId = '507f1f77bcf86cd799439011';
const boardId = '507f1f77bcf86cd799439012';
const sessionCookie = (version = 0, options = {}) =>
  `cc_session=${jwt.sign({ sub: userId, version }, process.env.JWT_SECRET, { expiresIn: '1h', ...options })}`;

test('password validation enforces bcrypt byte limit, including Unicode', () => {
  assert.equal(passwordSchema.safeParse('a'.repeat(72)).success, true);
  assert.equal(passwordSchema.safeParse('a'.repeat(73)).success, false);
  assert.equal(passwordSchema.safeParse('😀'.repeat(18)).success, true);
  assert.equal(passwordSchema.safeParse('😀'.repeat(19)).success, false);
});

test('sessions reject expired, unsupported-algorithm, revoked, and deleted-account tokens', async (t) => {
  assert.throws(() => tokenSession(sessionCookie(0, { expiresIn: -1 })), /expired/);
  assert.throws(() => tokenSession(sessionCookie(0, { algorithm: 'HS384' })), /expired/);
  assert.throws(
    () => tokenSession(`cc_session=${jwt.sign({ sub: userId }, process.env.JWT_SECRET)}`),
    /expired/,
  );
  let user = { sessionVersion: 1 };
  t.mock.method(User, 'findById', async () => user);
  await assert.rejects(authenticatedSession(sessionCookie(0)), /expired/);
  assert.equal((await authenticatedSession(sessionCookie(1))).userId, userId);
  user = null;
  await assert.rejects(authenticatedSession(sessionCookie(1)), /expired/);
});

test('board access denies outsiders and viewer writes; ownership is required for sharing', async (t) => {
  const board = {
    owner: userId,
    collaborators: [{ user: '507f1f77bcf86cd799439013', role: 'viewer' }],
    visibility: 'private',
    linkRole: 'viewer',
  };
  t.mock.method(Board, 'findById', async () => board);
  await assert.rejects(access(boardId, '507f1f77bcf86cd799439014'), { status: 403 });
  await assert.rejects(access(boardId, '507f1f77bcf86cd799439013', true), { status: 403 });
  await assert.rejects(access(boardId, '507f1f77bcf86cd799439013', false, true), { status: 403 });
  assert.equal((await access(boardId, userId, true, true)).role, 'owner');
  board.visibility = 'link';
  assert.equal((await access(boardId, '507f1f77bcf86cd799439014')).role, 'viewer');
  await assert.rejects(access(boardId, '507f1f77bcf86cd799439014', true), { status: 403 });
});

test('password change invalidates old HTTP sessions and disconnects account sockets', async (t) => {
  let user = {
    _id: userId,
    id: userId,
    sessionVersion: 0,
    passwordHash: await bcrypt.hash('old-password', 4),
  };
  t.mock.method(User, 'findById', () =>
    Object.assign(Promise.resolve(user), { select: async () => user }),
  );
  t.mock.method(User, 'findOneAndUpdate', async (filter, update) => {
    assert.equal(filter.passwordHash, user.passwordHash);
    user = {
      ...user,
      passwordHash: update.$set.passwordHash,
      sessionVersion: user.sessionVersion + update.$inc.sessionVersion,
    };
    return user;
  });
  let disconnectedRoom;
  const io = {
    in: (room) => ({
      disconnectSockets: () => {
        disconnectedRoom = room;
      },
    }),
  };
  const http = createServer(createApp(io));
  await new Promise((resolve) => http.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => http.close(resolve)));
  const origin = `http://127.0.0.1:${http.address().port}`;
  const oldCookie = sessionCookie();
  const response = await fetch(origin + '/api/users/password', {
    method: 'PATCH',
    headers: {
      Origin: process.env.CLIENT_URL,
      Cookie: oldCookie,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ currentPassword: 'old-password', password: 'new-password' }),
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(disconnectedRoom, `user:${userId}`);
  assert.equal(await bcrypt.compare('new-password', user.passwordHash), true);
  const renewed = response.headers.get('set-cookie').split(';')[0];
  assert.equal(tokenSession(renewed).version, 1);
  const denied = await fetch(origin + '/api/auth/me', { headers: { Cookie: oldCookie } });
  assert.equal(denied.status, 401);
  assert.equal((await authenticatedSession(renewed)).userId, userId);
});
