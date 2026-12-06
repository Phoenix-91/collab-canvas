import { Server } from 'socket.io';
import { z } from 'zod';
import { env } from '../server/config/env.js';
import { authenticatedSession } from '../server/services/session.js';
import { HttpError } from '../server/lib/http.js';
import { access } from '../server/services/boards.js';
import { operate } from '../server/services/operations.js';
import { position } from '../server/validation.js';
import type { OpResult } from '../types/canvas.js';
const publicError = (error: unknown, fallback: string) =>
  error instanceof HttpError
    ? error.message
    : error instanceof z.ZodError
      ? 'Invalid message.'
      : fallback;
export function createRealtimeServer() {
  const io = new Server({
    cors: { origin: env.CLIENT_URL, credentials: true },
    maxHttpBufferSize: 2e6,
  });
  io.use(async (socket, next) => {
    try {
      if (socket.handshake.headers.origin !== env.CLIENT_URL) throw new Error('Origin not allowed');
      const { userId, user, expiresAt } = await authenticatedSession(
        socket.handshake.headers.cookie,
      );
      socket.data.userId = userId;
      socket.data.name = user.name;
      socket.data.expiresAt = expiresAt;
      next();
    } catch {
      next(new Error('Please sign in to connect.'));
    }
  });
  const colors = ['#635BFF', '#b64e26', '#35835c', '#a2428c'];
  async function presence(boardId: string) {
    const sockets = await io.in(boardId).fetchSockets();
    io.to(boardId).emit(
      'presence',
      sockets.map((s) => ({ id: s.id, name: s.data.name, color: s.data.color })),
    );
  }
  io.on('connection', (socket) => {
    const userRoom = `user:${socket.data.userId}`;
    void socket.join(userRoom);
    const expiryTimer = setTimeout(
      () => socket.disconnect(true),
      Math.max(0, socket.data.expiresAt - Date.now()),
    );
    expiryTimer.unref();
    socket.data.color = colors[Math.floor(Math.random() * colors.length)];
    let lastCursor = 0;
    let windowStart = Date.now();
    let count = 0;
    let lastJoin = 0;
    let joining = false;
    socket.on('board:join', async (raw: unknown, ack: (value: unknown) => void) => {
      if (typeof ack !== 'function') return;
      if (joining || Date.now() - lastJoin < 500) {
        ack({ ok: false, error: 'Please wait before joining another board.' });
        return;
      }
      joining = true;
      lastJoin = Date.now();
      try {
        const id = z.string().parse(raw);
        await access(id, socket.data.userId);
        for (const room of socket.rooms)
          if (room !== socket.id && room !== userRoom) {
            socket.leave(room);
            void presence(room);
          }
        await socket.join(id);
        socket.data.boardId = id;
        ack({ ok: true });
        await presence(id);
      } catch (e) {
        ack({ ok: false, error: publicError(e, 'Unable to join.') });
      } finally {
        joining = false;
      }
    });
    socket.on('object:op', async (raw: unknown, ack: (value: OpResult) => void) => {
      if (typeof ack !== 'function') return;
      try {
        if (Date.now() - windowStart > 1000) {
          windowStart = Date.now();
          count = 0;
        }
        if (++count > 80) throw new HttpError(429, 'Too many changes. Please slow down.');
        const id = socket.data.boardId as string;
        if (!id || !socket.rooms.has(id)) throw new HttpError(400, 'Join a board first.');
        const result = await operate(id, socket.data.userId, raw);
        if (result.ok) io.to(id).emit('object:changed', result);
        ack(result);
      } catch (e) {
        ack({ ok: false, error: publicError(e, 'Unable to save.') });
      }
    });
    socket.on('cursor', async (raw: unknown) => {
      if (Date.now() - lastCursor < 40) return;
      lastCursor = Date.now();
      try {
        const point = position.parse(raw);
        const id = socket.data.boardId as string;
        if (!id || !socket.rooms.has(id)) return;
        await access(id, socket.data.userId);
        socket.to(id).emit('cursor', {
          id: socket.id,
          name: socket.data.name,
          color: socket.data.color,
          ...point,
        });
      } catch {
        /* Ignore unauthorized or malformed transient messages. */
      }
    });
    socket.on('disconnect', () => {
      clearTimeout(expiryTimer);
      if (socket.data.boardId) void presence(socket.data.boardId);
    });
  });
  return io;
}
