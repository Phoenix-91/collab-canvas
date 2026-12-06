import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcrypt';
import { rateLimit } from 'express-rate-limit';
import { User } from '../models/index.js';
import { credentials } from '../validation.js';
import { env } from '../config/env.js';
import { cookie, uid } from '../services/session.js';
import { requireAuth } from '../middleware/auth.js';
import { fail, ok } from '../lib/http.js';
export function createAuthRouter() {
  const app = Router();
  app.use(
    '/api/auth',
    rateLimit({
      windowMs: 15 * 60000,
      limit: 50,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: { message: 'Too many sign-in attempts. Try again later.' } },
    }),
  );
  app.post('/api/auth/register', async (req, res) => {
    const input = credentials.extend({ name: z.string().trim().min(1).max(80) }).parse(req.body);
    if (await User.exists({ email: input.email }))
      fail(409, 'An account with that email already exists.');
    const user = await User.create({
      ...input,
      passwordHash: await bcrypt.hash(input.password, 12),
    });
    cookie(res, user.id, user.sessionVersion);
    ok(
      res,
      { _id: user.id, name: user.name, email: user.email, avatar: user.avatar, theme: user.theme },
      201,
    );
  });
  app.post('/api/auth/login', async (req, res) => {
    const input = credentials.parse(req.body);
    const user = await User.findOne({ email: input.email }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash)))
      return fail(401, 'Email or password is incorrect.');
    cookie(res, user.id, user.sessionVersion);
    ok(res, {
      _id: user.id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      theme: user.theme,
    });
  });
  app.post('/api/auth/logout', (_req, res) => {
    res.clearCookie('cc_session', {
      httpOnly: true,
      secure: env.COOKIE_SECURE === 'true',
      sameSite: env.COOKIE_SAME_SITE,
      path: '/',
    });
    ok(res, { success: true });
  });
  app.get('/api/auth/me', requireAuth, async (_req, res) => {
    const user = await User.findById(uid(res));
    if (!user) return fail(401, 'Account not found.');
    ok(res, user);
  });
  return app;
}
