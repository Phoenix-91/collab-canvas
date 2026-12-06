import type { Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { fail } from '../lib/http.js';
import { User } from '../models/index.js';
export function tokenSession(cookie = '') {
  const token = cookie
    .split(';')
    .map((v) => v.trim())
    .find((v) => v.startsWith('cc_session='))
    ?.slice(11);
  if (!token) return fail(401, 'Please sign in to continue.');
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    if (
      typeof payload === 'string' ||
      !payload.sub ||
      !/^[a-f0-9]{24}$/i.test(payload.sub) ||
      typeof payload.exp !== 'number'
    )
      return fail(401, 'Your session has expired.');
    return { userId: payload.sub, version: payload.version ?? 0, expiresAt: payload.exp * 1000 };
  } catch {
    return fail(401, 'Your session has expired. Please sign in.');
  }
}
export function tokenUser(cookie = ''): string {
  return tokenSession(cookie).userId;
}
export async function authenticatedSession(cookieHeader = '') {
  const session = tokenSession(cookieHeader);
  const user = await User.findById(session.userId);
  if (!user || (user.sessionVersion ?? 0) !== session.version)
    return fail(401, 'Your session has expired. Please sign in.');
  return { ...session, user };
}
export function cookie(res: Response, id: string, version = 0) {
  res.cookie(
    'cc_session',
    jwt.sign({ sub: id, version }, env.JWT_SECRET, { expiresIn: '7d', algorithm: 'HS256' }),
    {
      httpOnly: true,
      secure: env.COOKIE_SECURE === 'true',
      sameSite: env.COOKIE_SAME_SITE,
      maxAge: 7 * 86400000,
      path: '/',
    },
  );
}
export const uid = (res: Response) => res.locals.userId as string;
