import express from 'express';
import mongoose from 'mongoose';
import { rateLimit } from 'express-rate-limit';
import type { Server } from 'socket.io';
import { security } from './middleware/security.js';
import { requireAuth } from './middleware/auth.js';
import { errorHandler } from './middleware/error-handler.js';
import { HttpError, ok } from './lib/http.js';
import { createAuthRouter } from './routes/auth.js';
import { createUsersRouter } from './routes/users.js';
import { createBoardsRouter } from './routes/boards.js';
import { createCommentsRouter } from './routes/comments.js';
import { createUploadsRouter } from './routes/uploads.js';

export function createApp(io: Server) {
  const app = express();
  app.disable('x-powered-by');
  app.use(security);
  app.use(express.json({ limit: '3mb' }));
  app.use(
    '/api',
    rateLimit({
      windowMs: 60000,
      limit: 240,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: { message: 'Too many requests. Please wait a minute.' } },
    }),
  );
  app.get('/api/health', (_req, res) =>
    ok(res, { database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }),
  );
  app.use(createAuthRouter());
  app.use('/api', requireAuth);
  app.use(createUsersRouter(io));
  app.use(createBoardsRouter(io));
  app.use(createCommentsRouter(io));
  app.use(createUploadsRouter());
  app.use((_req, _res, next) => next(new HttpError(404, 'Endpoint not found.')));
  app.use(errorHandler);
  return app;
}
