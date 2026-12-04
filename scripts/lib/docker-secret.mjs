import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { dirname } from 'node:path';

export async function loadDockerSecret(secretFile) {
  await mkdir(dirname(secretFile), { recursive: true });
  try {
    await writeFile(secretFile, randomBytes(48).toString('hex'), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  const secret = (await readFile(secretFile, 'utf8')).trim();
  if (secret.length < 32)
    throw new Error('Stored Docker JWT secret must contain at least 32 characters.');
  return secret;
}
