import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import jwt from 'jsonwebtoken';

process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/canvas-settings-test';
process.env.JWT_SECRET = 'canvas-settings-test-secret-at-least-32-characters';
process.env.CLIENT_URL = 'http://localhost:3000';
const { createApp } = await import('../../dist/server/app.js');
const { Board, User } = await import('../../dist/server/models/index.js');
const { objectSchema } = await import('../../dist/server/validation.js');

test('background updates are validated, saved and broadcast; viewers cannot change them', async (t) => {
  const userId = '507f1f77bcf86cd799439011',
    boardId = '507f1f77bcf86cd799439012';
  let role = 'editor',
    saved,
    broadcast;
  t.mock.method(User, 'findById', async () => ({ id: userId, sessionVersion: 0 }));
  t.mock.method(Board, 'findById', async () => ({
    id: boardId,
    owner: '507f1f77bcf86cd799439013',
    collaborators: [{ user: userId, role }],
    visibility: 'private',
  }));
  t.mock.method(Board, 'updateOne', async (_filter, update) => {
    saved = update.$set;
    return { modifiedCount: 1 };
  });
  const io = {
    to: (room) => ({
      emit: (event, data) => {
        broadcast = { room, event, data };
      },
    }),
  };
  const server = createServer(createApp(io));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/api/boards/${boardId}`;
  const headers = {
    Origin: process.env.CLIENT_URL,
    'Content-Type': 'application/json',
    Cookie: `cc_session=${jwt.sign({ sub: userId }, process.env.JWT_SECRET, { expiresIn: '1h' })}`,
  };
  const background = { color: '#edf4ff', pattern: 'grid' };
  let response = await fetch(url, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ background }),
  });
  assert.equal(response.status, 200);
  assert.deepEqual(saved, { background });
  assert.deepEqual(broadcast, { room: boardId, event: 'board:meta', data: { background } });
  for (const invalid of [
    { color: 'url(evil)', pattern: 'dots' },
    { color: '#ffffff', pattern: 'invalid' },
  ]) {
    response = await fetch(url, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ background: invalid }),
    });
    assert.equal(response.status, 400);
    assert.deepEqual(saved, { background });
  }
  role = 'viewer';
  response = await fetch(url, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ background: { color: '#ffffff', pattern: 'none' } }),
  });
  assert.equal(response.status, 403);
  assert.deepEqual(saved, { background });
});

test('connector routing survives validation and legacy connectors remain valid', () => {
  const object = {
    id: '123e4567-e89b-42d3-a456-426614174000',
    type: 'connector',
    from: '123e4567-e89b-42d3-a456-426614174001',
    to: '123e4567-e89b-42d3-a456-426614174002',
    x: 0,
    y: 0,
    width: 1,
    height: 1,
    rotation: 0,
    version: 0,
    order: 0,
    style: {
      fill: 'transparent',
      stroke: '#191919',
      strokeWidth: 2,
      opacity: 1,
      fontSize: 22,
      bold: false,
      align: 'left',
    },
  };
  assert.equal(objectSchema.safeParse(object).success, true);
  for (const routing of ['elbow', 'curved', 'straight'])
    assert.equal(objectSchema.parse({ ...object, routing }).routing, routing);
  assert.equal(objectSchema.safeParse({ ...object, routing: 'invalid' }).success, false);
});
