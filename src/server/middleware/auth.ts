import type { RequestHandler } from 'express';
import { tokenUser } from '../services/session.js';
export const requireAuth: RequestHandler = (req, res, next) => {
  try {
    res.locals.userId = tokenUser(req.headers.cookie);
    next();
  } catch (e) {
    next(e);
  }
};
