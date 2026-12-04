import type { Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { fail } from '../lib/http.js';
export function tokenUser(cookie = ''): string {
  const token = cookie
    .split(';')
    .map((v) => v.trim())
    .find((v) => v.startsWith('cc_session='))
    ?.slice(11);
  if (!token) return fail(401, 'Please sign in to continue.');
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    if (typeof payload === 'string' || !payload.sub) return fail(401, 'Your session has expired.');
    return payload.sub;
  } catch {
    return fail(401, 'Your session has expired. Please sign in.');
  }
}
export function cookie(res: Response, id: string) {
  res.cookie('cc_session', jwt.sign({ sub: id }, env.JWT_SECRET, { expiresIn: '7d' }), {
    httpOnly: true,
    secure: env.COOKIE_SECURE === 'true',
    sameSite: env.COOKIE_SAME_SITE,
    maxAge: 7 * 86400000,
    path: '/',
  });
}
export const uid = (res: Response) => res.locals.userId as string;
