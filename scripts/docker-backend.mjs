import { loadDockerSecret } from './lib/docker-secret.mjs';

// Keep sessions valid across container recreation without committing a shared secret.
if (!process.env.JWT_SECRET) {
  const secretFile = process.env.JWT_SECRET_FILE || '/app/runtime/jwt-secret';
  process.env.JWT_SECRET = await loadDockerSecret(secretFile);
}

// Import only after setting the secret: backend configuration validates on import.
await import('../dist/server/index.js');
