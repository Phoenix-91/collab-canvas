import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcrypt';
import { User } from '../models/index.js';
import { fail, ok } from '../lib/http.js';
import { uid } from '../services/session.js';

export function createUsersRouter() {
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
  app.patch('/api/users/password', async (req, res) => {
    const input = z
      .object({ currentPassword: z.string(), password: z.string().min(8).max(72) })
      .parse(req.body);
    const user = await User.findById(uid(res)).select('+passwordHash');
    if (!user || !(await bcrypt.compare(input.currentPassword, user.passwordHash)))
      return fail(400, 'Current password is incorrect.');
    user.passwordHash = await bcrypt.hash(input.password, 12);
    await user.save();
    ok(res, { success: true });
  });
  return app;
}
