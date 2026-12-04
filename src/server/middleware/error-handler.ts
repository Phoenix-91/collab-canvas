import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import multer from 'multer';
import { HttpError } from '../lib/http.js';
export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  void _next;
  if (res.headersSent) return _next(error);
  const err = (error || {}) as { code?: number; name?: string; type?: string };
  const malformedJson = err.type === 'entity.parse.failed';
  const oversizedBody = err.type === 'entity.too.large';
  const status =
    error instanceof HttpError
      ? error.status
      : error instanceof ZodError
        ? 400
        : error instanceof multer.MulterError
          ? 400
          : err.code === 11000
            ? 409
            : err.name === 'CastError'
              ? 400
              : malformedJson
                ? 400
                : oversizedBody
                  ? 413
                  : 500;
  const message =
    error instanceof ZodError
      ? error.issues.map((i) => i.path.join('.') + ': ' + i.message).join('; ')
      : error instanceof HttpError || error instanceof multer.MulterError
        ? error.message
        : err.code === 11000
          ? 'That value is already in use.'
          : malformedJson
            ? 'Request body must contain valid JSON.'
            : oversizedBody
              ? 'Request body is too large.'
              : status === 400
                ? 'Invalid identifier.'
                : 'Server error. Please try again.';
  if (status === 500) console.error(error);
  res.status(status).json({ error: { message } });
};
