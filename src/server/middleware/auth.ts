import type { RequestHandler } from 'express';
import { authenticatedSession } from '../services/session.js';
export const requireAuth: RequestHandler = async (req, res, next) => {
  try {
    res.locals.userId = (await authenticatedSession(req.headers.cookie)).userId;
    next();
  } catch (e) {
    next(e);
  }
};
