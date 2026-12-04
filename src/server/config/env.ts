import { z } from 'zod';
export const env = z
  .object({
    MONGODB_URI: z.string().min(1),
    JWT_SECRET: z.string().min(32),
    CLIENT_URL: z.string().url().default('http://localhost:3000'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    COOKIE_SECURE: z.enum(['true', 'false']).default('false'),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    UPLOAD_DIR: z.string().default('uploads'),
  })
  .parse(process.env);
if (env.COOKIE_SAME_SITE === 'none' && env.COOKIE_SECURE !== 'true')
  throw new Error('SameSite=None requires COOKIE_SECURE=true');
