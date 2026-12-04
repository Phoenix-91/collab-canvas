import path from 'node:path';
import { env } from './env.js';
export const uploadDir = path.resolve(env.UPLOAD_DIR);
