import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';

// Compile the browser helper in memory so tests use its real source without Next.js.
const source = await readFile(new URL('../../src/lib/api.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { api } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputText).toString('base64')
);

test('API helper preserves Headers and multipart bodies', async (t) => {
  let captured;
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    captured = options;
    return Response.json({ data: { ok: true } });
  });
  assert.deepEqual(await api('/example', { headers: new Headers({ 'X-Test': 'kept' }) }), {
    ok: true,
  });
  assert.equal(captured.headers.get('X-Test'), 'kept');
  const body = new FormData();
  body.set('file', new Blob(['test']), 'test.txt');
  await api('/uploads', { method: 'POST', body });
  assert.equal(captured.body, body);
  assert.equal(captured.headers.has('Content-Type'), false);
});

test('API helper handles empty, non-JSON, and cancelled responses', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 }));
  assert.equal(await api('/empty'), undefined);
  fetch.mock.mockImplementation(
    async () => new Response('<html>Unavailable</html>', { status: 502 }),
  );
  await assert.rejects(api('/failure'), /invalid response \(502\)/);
  const controller = new AbortController();
  controller.abort();
  fetch.mock.mockImplementation(async () => {
    throw controller.signal.reason;
  });
  await assert.rejects(api('/cancel', { signal: controller.signal }), { name: 'AbortError' });
});
