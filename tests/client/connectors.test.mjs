import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../../src/lib/connectors.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { connectorPoints, edgePoint, objectCenter } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputText).toString('base64')
);
const shape = (id, x, y, width = 100, height = 80, kind = 'rectangle', rotation = 0) => ({
  id,
  x,
  y,
  width,
  height,
  rotation,
  type: 'shape',
  shape: kind,
});

test('connectors stop at shape edges with a gap, never at the center', () => {
  const a = shape('a', 0, 0),
    b = shape('b', 300, 0);
  assert.deepEqual(connectorPoints(a, b, 'straight'), [108, 40, 292, 40]);
  assert.deepEqual(connectorPoints(a, b, 'elbow'), [108, 40, 292, 40]);
  assert.equal(connectorPoints(a, b, 'curved').length, 8);
});
test('diagonal elbow routes remain orthogonal and follow moved shapes', () => {
  const a = shape('a', 0, 0),
    b = shape('b', 400, 250);
  const points = connectorPoints(a, b, 'elbow');
  for (let i = 2; i < points.length; i += 2)
    assert.ok(points[i] === points[i - 2] || points[i + 1] === points[i - 1]);
  assert.notDeepEqual(points, connectorPoints(a, { ...b, x: 600 }, 'elbow'));
  assert.equal(points[0], 108);
  assert.equal(points.at(-2), 392);
});
test('elbow routing goes around a shape between two endpoints', () => {
  const a = shape('a', 0, 0),
    b = shape('b', 500, 0),
    obstacle = shape('block', 240, -50, 120, 180);
  const points = connectorPoints(a, b, 'elbow', [a, b, obstacle]);
  for (let i = 2; i < points.length; i += 2) {
    const x1 = points[i - 2],
      y1 = points[i - 1],
      x2 = points[i],
      y2 = points[i + 1];
    if (y1 === y2 && y1 > -50 && y1 < 130)
      assert.ok(Math.max(x1, x2) <= 240 || Math.min(x1, x2) >= 360);
    if (x1 === x2 && x1 > 240 && x1 < 360)
      assert.ok(Math.max(y1, y2) <= -50 || Math.min(y1, y2) >= 130);
  }
});
test('outline binding handles rotation, ellipses, triangles and diamonds', () => {
  const rotated = shape('r', 100, 100, 100, 80, 'rectangle', 90);
  const center = objectCenter(rotated);
  assert.ok(Math.abs(center.x - 60) < 1e-6);
  assert.ok(Math.abs(center.y - 150) < 1e-6);
  assert.deepEqual(edgePoint(rotated, { x: 200, y: 150 }, 0), { x: 100, y: 150 });
  for (const kind of ['circle', 'diamond', 'triangle']) {
    const o = shape(kind, 0, 0, 100, 100, kind);
    const p = edgePoint(o, { x: 200, y: 200 }, 0);
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
    assert.ok(p.x > 50 && p.x <= 100 && p.y > 50 && p.y <= 100);
    if (kind === 'circle') assert.ok(Math.abs((p.x - 50) ** 2 + (p.y - 50) ** 2 - 2500) < 1e-6);
    if (kind === 'diamond') assert.ok(Math.abs(p.x + p.y - 150) < 1e-6);
  }
});
test('overlapping and identical centers still produce finite routes', () => {
  const a = shape('a', 0, 0),
    b = shape('b', 0, 0);
  for (const style of ['elbow', 'curved', 'straight'])
    assert.ok(connectorPoints(a, b, style).every(Number.isFinite));
});

test('a close neighbor does not trap the first elbow segment inside the neighbor', () => {
  const a = shape('a', 100, 190, 210, 150),
    b = shape('b', 810, 310, 210, 150),
    obstacle = shape('block', 350, 220, 210, 150);
  const p = connectorPoints(a, b, 'elbow', [a, b, obstacle]);
  for (let i = 2; i < p.length; i += 2) {
    const [x1, y1, x2, y2] = p.slice(i - 2, i + 2);
    if (y1 === y2 && y1 > 220 && y1 < 370)
      assert.ok(Math.max(x1, x2) <= 350 || Math.min(x1, x2) >= 560);
    if (x1 === x2 && x1 > 350 && x1 < 560)
      assert.ok(Math.max(y1, y2) <= 220 || Math.min(y1, y2) >= 370);
  }
});
