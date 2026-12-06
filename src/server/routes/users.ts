import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcrypt';
import { User } from '../models/index.js';
import { fail, ok } from '../lib/http.js';
import { uid } from '../services/session.js';
import { cookie } from '../services/session.js';
import { passwordSchema } from '../validation.js';
import type { Server } from 'socket.io';
import { rateLimit } from 'express-rate-limit';

export function createUsersRouter(io: Server) {
  const app = Router();
  app.patch('/api/users/profile', async (req, res) => {
    const input = z
      .object({
        name: z.string().trim().min(1).max(80).optional(),
        email: z
          .string()
          .email()
          .max(254)
          .transform((v) => v.toLowerCase())
          .optional(),
        avatar: z
          .string()
          .regex(/^$|^\/uploads\/[a-f0-9-]+\.(png|jpg|webp)$/)
          .optional(),
        theme: z.enum(['light', 'dark', 'system']).optional(),
      })
      .parse(req.body);
    const user = await User.findByIdAndUpdate(uid(res), input, { new: true, runValidators: true });
    if (!user) return fail(401, 'Account not found.');
    ok(res, user);
  });
  app.patch(
    '/api/users/password',
    rateLimit({
      windowMs: 15 * 60000,
      limit: 10,
      keyGenerator: (_req, res) => uid(res),
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: { message: 'Too many password attempts. Try again later.' } },
    }),
    async (req, res) => {
      const input = z
        .object({ currentPassword: z.string().max(1024), password: passwordSchema })
        .parse(req.body);
      const user = await User.findById(uid(res)).select('+passwordHash');
      if (!user || !(await bcrypt.compare(input.currentPassword, user.passwordHash)))
        return fail(400, 'Current password is incorrect.');
      const updated = await User.findOneAndUpdate(
        { _id: user._id, passwordHash: user.passwordHash },
        {
          $set: { passwordHash: await bcrypt.hash(input.password, 12) },
          $inc: { sessionVersion: 1 },
        },
        { new: true },
      );
      if (!updated) return fail(409, 'Password changed elsewhere. Please sign in again.');
      io.in(`user:${user.id}`).disconnectSockets(true);
      cookie(res, updated.id, updated.sessionVersion);
      ok(res, { success: true });
    },
  );
  return app;
}
