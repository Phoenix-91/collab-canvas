import { Router } from 'express';
import type { Server } from 'socket.io';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Comment } from '../models/index.js';
import { position } from '../validation.js';
import { access } from '../services/boards.js';
import { fail, ok } from '../lib/http.js';
import { uid } from '../services/session.js';

export function createCommentsRouter(io: Server) {
  const app = Router();
  const populateComments = [
    { path: 'userId', select: 'name email avatar' },
    { path: 'replies.userId', select: 'name email avatar' },
  ];
  app.get('/api/boards/:id/comments', async (req, res) => {
    await access(String(req.params.id), uid(res));
    ok(
      res,
      await Comment.find({ boardId: req.params.id })
        .populate(populateComments)
        .sort({ createdAt: -1 }),
    );
  });
  app.post('/api/boards/:id/comments', async (req, res) => {
    await access(String(req.params.id), uid(res), true);
    const input = z
      .object({ content: z.string().trim().min(1).max(3000), position })
      .parse(req.body);
    const c = await Comment.create({ ...input, boardId: req.params.id, userId: uid(res) });
    await c.populate(populateComments);
    io.to(String(req.params.id)).emit('comments:changed');
    ok(res, c, 201);
  });
  app.patch('/api/boards/:id/comments/:commentId', async (req, res) => {
    const { role } = await access(String(req.params.id), uid(res), true);
    const input = z
      .object({
        resolved: z.boolean().optional(),
        content: z.string().trim().min(1).max(3000).optional(),
        reply: z.string().trim().min(1).max(3000).optional(),
      })
      .parse(req.body);
    const c = await Comment.findOne({ _id: req.params.commentId, boardId: req.params.id });
    if (!c) return fail(404, 'Comment not found.');
    if (input.content && String(c.userId) !== uid(res) && role !== 'owner')
      return fail(403, 'Only the author or board owner can edit this comment.');
    if (input.content) c.content = input.content;
    if (input.resolved !== undefined) c.resolved = input.resolved;
    if (input.reply)
      c.replies.push({
        userId: new mongoose.Types.ObjectId(uid(res)),
        content: input.reply,
        createdAt: new Date(),
      });
    await c.save();
    io.to(String(req.params.id)).emit('comments:changed');
    ok(res, await c.populate(populateComments));
  });
  app.delete('/api/boards/:id/comments/:commentId', async (req, res) => {
    const { role } = await access(String(req.params.id), uid(res), true);
    const c = await Comment.findOne({ _id: req.params.commentId, boardId: req.params.id });
    if (!c) return fail(404, 'Comment not found.');
    if (String(c.userId) !== uid(res) && role !== 'owner')
      return fail(403, 'Only the author or board owner can delete this comment.');
    await c.deleteOne();
    io.to(String(req.params.id)).emit('comments:changed');
    ok(res, { success: true });
  });
  return app;
}
