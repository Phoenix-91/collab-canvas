import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { loadDockerSecret } from '../../scripts/lib/docker-secret.mjs';

test('Docker secret is generated once and preserved across restarts', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'collabcanvas-secret-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const file = join(directory, 'runtime', 'jwt-secret');
  const first = await loadDockerSecret(file);
  assert.match(first, /^[a-f0-9]{96}$/);
  assert.equal(await loadDockerSecret(file), first);
  assert.equal(await readFile(file, 'utf8'), first);
  await writeFile(file, 'invalid');
  await assert.rejects(loadDockerSecret(file), /at least 32 characters/);
  assert.equal(await readFile(file, 'utf8'), 'invalid');
});
