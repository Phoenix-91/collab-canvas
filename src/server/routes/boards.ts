import { Router } from 'express';
import type { Server } from 'socket.io';
import { z } from 'zod';
import { Board, Comment, Favorite, User } from '../models/index.js';
import { objectSchema, backgroundSchema } from '../validation.js';
import { access, roleOf, serialize } from '../services/boards.js';
import { operate } from '../services/operations.js';
import { fail, ok } from '../lib/http.js';
import { uid } from '../services/session.js';

export function createBoardsRouter(io: Server) {
  const app = Router();
  app.get('/api/boards', async (_req, res) => {
    const boards = await Board.find({
      $or: [{ owner: uid(res) }, { 'collaborators.user': uid(res) }],
    }).sort({ updatedAt: -1 });
    ok(res, await Promise.all(boards.map((b) => serialize(b, uid(res)))));
  });
  app.post('/api/boards', async (req, res) => {
    const input = z
      .object({
        title: z.string().trim().min(1).max(120).default('Untitled canvas'),
        objects: z.array(objectSchema).max(1000).default([]),
        background: backgroundSchema.optional(),
      })
      .parse(req.body);
    if (new Set(input.objects.map((o) => o.id)).size !== input.objects.length)
      fail(400, 'Object IDs must be unique.');
    const board = await Board.create({
      ...input,
      objects: input.objects.map((o) => ({ ...o, version: 1 })),
      owner: uid(res),
    });
    ok(res, await serialize(board, uid(res)), 201);
  });
  app.get('/api/boards/:id', async (req, res) => {
    const { board } = await access(String(req.params.id), uid(res));
    ok(res, await serialize(board, uid(res)));
  });
  app.patch('/api/boards/:id', async (req, res) => {
    const { board } = await access(String(req.params.id), uid(res), true);
    const input = z
      .object({
        title: z.string().trim().min(1).max(120).optional(),
        background: backgroundSchema.optional(),
        thumbnail: z
          .string()
          .max(500000)
          .regex(/^$|^data:image\/png;base64,[A-Za-z0-9+/=]+$/)
          .optional(),
      })
      .parse(req.body);
    await Board.updateOne({ _id: board.id }, { $set: input });
    io.to(board.id).emit('board:meta', input);
    ok(res, input);
  });
  app.delete('/api/boards/:id', async (req, res) => {
    const { board } = await access(String(req.params.id), uid(res), false, true);
    await Promise.all([
      Board.deleteOne({ _id: board.id }),
      Comment.deleteMany({ boardId: board.id }),
      Favorite.deleteMany({ boardId: board.id }),
    ]);
    io.to(board.id).emit('board:removed');
    io.in(board.id).socketsLeave(board.id);
    ok(res, { success: true });
  });
  app.post('/api/boards/:id/duplicate', async (req, res) => {
    const { board } = await access(String(req.params.id), uid(res));
    const copy = await Board.create({
      title: (board.title + ' — copy').slice(0, 120),
      objects: board.objects,
      thumbnail: board.thumbnail,
      background: board.background,
      owner: uid(res),
    });
    ok(res, await serialize(copy, uid(res)), 201);
  });
  app.post('/api/boards/:id/favorite', async (req, res) => {
    const { board } = await access(String(req.params.id), uid(res));
    const input = z.object({ favorite: z.boolean() }).parse(req.body);
    if (input.favorite)
      await Favorite.updateOne(
        { boardId: board.id, userId: uid(res) },
        { $setOnInsert: { boardId: board.id, userId: uid(res) } },
        { upsert: true },
      );
    else await Favorite.deleteOne({ boardId: board.id, userId: uid(res) });
    ok(res, input);
  });
  app.post('/api/boards/:id/share', async (req, res) => {
    const { board } = await access(String(req.params.id), uid(res), false, true);
    const input = z
      .object({
        email: z
          .string()
          .email()
          .transform((s) => s.toLowerCase())
          .optional(),
        role: z.enum(['editor', 'viewer']).optional(),
        remove: z.boolean().optional(),
        visibility: z.enum(['private', 'link']).optional(),
        linkRole: z.enum(['editor', 'viewer']).optional(),
      })
      .parse(req.body);
    if (input.email) {
      const user = await User.findOne({ email: input.email });
      if (!user) return fail(404, 'No account exists with that email. Ask them to register first.');
      if (user.id === String(board.owner)) return fail(400, 'The owner already has access.');
      const existing = board.collaborators.find((c) => String(c.user) === user.id);
      if (input.remove) board.collaborators.pull(existing?._id);
      else if (existing) existing.role = input.role || 'viewer';
      else board.collaborators.push({ user: user._id, role: input.role || 'viewer' });
    }
    if (input.visibility) board.visibility = input.visibility;
    if (input.linkRole) board.linkRole = input.linkRole;
    await board.save();
    io.to(board.id).emit('board:permissions');
    for (const socket of await io.in(board.id).fetchSockets()) {
      if (!roleOf(board, socket.data.userId)) {
        socket.emit('board:revoked');
        socket.leave(board.id);
      }
    }
    ok(res, await serialize(board, uid(res)));
  });
  app.post('/api/boards/:id/operations', async (req, res) => {
    const result = await operate(String(req.params.id), uid(res), req.body);
    if (result.ok) io.to(String(req.params.id)).emit('object:changed', result);
    ok(res, result, result.ok ? 200 : 409);
  });
  return app;
}
