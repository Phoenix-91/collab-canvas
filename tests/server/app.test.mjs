import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { io as connect } from 'socket.io-client';
import jwt from 'jsonwebtoken';

// These transport checks deliberately run without a database or local secrets.
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/collabcanvas-test';
process.env.JWT_SECRET = 'test-only-secret-that-is-at-least-32-characters';
process.env.CLIENT_URL = 'http://localhost:3000';
process.env.COOKIE_SECURE = 'false';
process.env.COOKIE_SAME_SITE = 'lax';

const { createApp } = await import('../../dist/server/app.js');
const { createRealtimeServer } = await import('../../dist/websocket/index.js');
const { User, Board } = await import('../../dist/server/models/index.js');

test('HTTP and Socket.IO retain their routing and authentication boundaries', async (t) => {
  const http = createServer();
  const io = createRealtimeServer();
  http.on('request', createApp(io));
  io.attach(http);
  await new Promise((resolve) => http.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => io.close(() => resolve())));
  const origin = `http://127.0.0.1:${http.address().port}`;

  const health = await fetch(origin + '/api/health');
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { data: { database: 'disconnected' } });

  for (const route of ['/api/auth/me', '/api/boards', '/api/boards/example/comments']) {
    const response = await fetch(origin + route);
    assert.equal(response.status, 401, route);
  }

  const invalidLogin = await fetch(origin + '/api/auth/login', {
    method: 'POST',
    headers: { Origin: process.env.CLIENT_URL, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'invalid', password: '' }),
  });
  assert.equal(invalidLogin.status, 400);
  for (const [body, expected] of [
    ['{broken', 400],
    [JSON.stringify({ value: 'x'.repeat(3 * 1024 * 1024) }), 413],
  ]) {
    const response = await fetch(origin + '/api/auth/login', {
      method: 'POST',
      headers: { Origin: process.env.CLIENT_URL, 'Content-Type': 'application/json' },
      body,
    });
    assert.equal(response.status, expected);
    assert.equal(typeof (await response.json()).error.message, 'string');
  }
  const rejectedOrigin = await fetch(origin + '/api/auth/logout', { method: 'POST' });
  assert.equal(rejectedOrigin.status, 403);
  const logout = await fetch(origin + '/api/auth/logout', {
    method: 'POST',
    headers: { Origin: process.env.CLIENT_URL },
  });
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get('set-cookie') || '', /cc_session=/);
  assert.equal((await fetch(origin + '/missing')).status, 404);

  // Polling must reach Engine.IO rather than Express's 404 handler.
  const handshake = await fetch(origin + '/socket.io/?EIO=4&transport=polling');
  assert.equal(handshake.status, 200);
  assert.match(await handshake.text(), /^0\{"sid":/);

  for (const transport of ['polling', 'websocket']) {
    const client = connect(origin, {
      transports: [transport],
      reconnection: false,
      extraHeaders: { Origin: process.env.CLIENT_URL },
      timeout: 2000,
    });
    try {
      const error = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Socket authentication timed out')), 4000);
        client.once('connect_error', (error) => {
          clearTimeout(timer);
          resolve(error);
        });
        client.once('connect', () => {
          clearTimeout(timer);
          reject(new Error('Unauthenticated socket connected'));
        });
      });
      assert.equal(error.message, 'Please sign in to connect.');
    } finally {
      client.disconnect();
    }
  }

  // Mock only account lookup; exercise the actual authenticated socket handlers.
  t.mock.method(User, 'findById', async () => ({ name: 'Test user' }));
  const client = connect(origin, {
    transports: ['websocket'],
    reconnection: false,
    extraHeaders: {
      Origin: process.env.CLIENT_URL,
      Cookie: `cc_session=${jwt.sign({ sub: '507f1f77bcf86cd799439011' }, process.env.JWT_SECRET, { expiresIn: '1h' })}`,
    },
  });
  t.after(() => client.disconnect());
  await new Promise((resolve, reject) => {
    client.once('connect', resolve);
    client.once('connect_error', reject);
  });
  client.emit('board:join', null);
  client.emit('object:op', null);
  const result = await client.timeout(2000).emitWithAck('object:op', {});
  assert.equal(result.ok, false);
  assert.match(result.error, /Join a board first/);
  assert.equal(client.connected, true);
  t.mock.method(Board, 'findById', async () => {
    throw new Error('private database connection details');
  });
  const rejectedJoin = await client
    .timeout(2000)
    .emitWithAck('board:join', '507f1f77bcf86cd799439012');
  assert.deepEqual(rejectedJoin, { ok: false, error: 'Unable to join.' });
});
