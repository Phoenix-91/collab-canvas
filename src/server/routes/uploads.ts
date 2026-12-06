import { Router } from 'express';
import express from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { readFile, unlink } from 'node:fs/promises';
import { env } from '../config/env.js';
import { uploadDir } from '../config/uploads.js';
import { fail, ok } from '../lib/http.js';
import { rateLimit } from 'express-rate-limit';
import { uid } from '../services/session.js';
export function createUploadsRouter() {
  const app = Router();
  const upload = multer({
    storage: multer.diskStorage({
      destination: uploadDir,
      filename: (_req, file, cb) =>
        cb(
          null,
          randomUUID() +
            ({ 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' }[file.mimetype] ||
              '.invalid'),
        ),
    }),
    limits: { fileSize: 8 * 1024 * 1024, files: 1, fields: 0, parts: 1 },
    fileFilter: (_req, file, cb) =>
      cb(null, ['image/png', 'image/jpeg', 'image/webp'].includes(file.mimetype)),
  });
  app.post(
    '/api/uploads',
    rateLimit({
      windowMs: 15 * 60000,
      limit: 20,
      keyGenerator: (_req, res) => uid(res),
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: { message: 'Upload limit reached. Try again later.' } },
    }),
    upload.single('file'),
    async (req, res) => {
      if (!req.file) return fail(400, 'Choose a PNG, JPEG, or WebP image under 8 MB.');
      const data = await readFile(req.file.path);
      const valid =
        (req.file.mimetype === 'image/png' &&
          data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
        (req.file.mimetype === 'image/jpeg' &&
          data[0] === 255 &&
          data[1] === 216 &&
          data[2] === 255) ||
        (req.file.mimetype === 'image/webp' &&
          data.toString('ascii', 0, 4) === 'RIFF' &&
          data.toString('ascii', 8, 12) === 'WEBP');
      if (!valid) {
        await unlink(req.file.path);
        return fail(400, 'The file content does not match its image type.');
      }
      ok(res, { src: '/uploads/' + req.file.filename }, 201);
    },
  );
  // Images have unguessable URLs. Do not expose a directory listing or accept SVG/HTML uploads.
  app.use(
    '/uploads',
    express.static(uploadDir, {
      dotfiles: 'deny',
      maxAge: '1d',
      setHeaders: (res) => {
        res.setHeader('Access-Control-Allow-Origin', env.CLIENT_URL);
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      },
    }),
  );
  return app;
}
