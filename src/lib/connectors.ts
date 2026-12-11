import type { CanvasObject, ConnectorRouting } from '@/types/canvas';

type Point = { x: number; y: number };
type Bounds = { left: number; top: number; right: number; bottom: number };
export const canBind = (o: CanvasObject) => !['connector', 'pen', 'line', 'arrow'].includes(o.type);
const rotate = (p: Point, angle: number): Point => ({
  x: p.x * Math.cos(angle) - p.y * Math.sin(angle),
  y: p.x * Math.sin(angle) + p.y * Math.cos(angle),
});
export function objectCenter(o: CanvasObject): Point {
  const p = rotate({ x: o.width / 2, y: o.height / 2 }, (o.rotation * Math.PI) / 180);
  return { x: o.x + p.x, y: o.y + p.y };
}
export function objectBounds(o: CanvasObject, padding = 0): Bounds {
  const corners = [
    [0, 0],
    [o.width, 0],
    [o.width, o.height],
    [0, o.height],
  ].map(([x, y]) => rotate({ x, y }, (o.rotation * Math.PI) / 180));
  return {
    left: o.x + Math.min(...corners.map((p) => p.x)) - padding,
    right: o.x + Math.max(...corners.map((p) => p.x)) + padding,
    top: o.y + Math.min(...corners.map((p) => p.y)) - padding,
    bottom: o.y + Math.max(...corners.map((p) => p.y)) + padding,
  };
}

// Intersect a ray with the actual outline, including rotated ellipses and polygons.
export function edgePoint(o: CanvasObject, toward: Point, gap = 8): Point {
  const center = objectCenter(o);
  const angle = (o.rotation * Math.PI) / 180;
  const delta = { x: toward.x - center.x, y: toward.y - center.y };
  if (Math.hypot(delta.x, delta.y) < 0.001) delta.x = 1;
  const local = rotate(delta, -angle);
  const hw = o.width / 2,
    hh = o.height / 2;
  let factor: number;
  if (o.type === 'shape' && o.shape === 'circle') {
    factor = 1 / Math.sqrt((local.x / hw) ** 2 + (local.y / hh) ** 2);
  } else if (o.type === 'shape' && o.shape === 'diamond') {
    factor = 1 / (Math.abs(local.x) / hw + Math.abs(local.y) / hh);
  } else if (o.type === 'shape' && o.shape === 'triangle') {
    const vertices = [
      { x: 0, y: -hh },
      { x: hw, y: hh },
      { x: -hw, y: hh },
    ];
    factor = Infinity;
    vertices.forEach((a, i) => {
      const b = vertices[(i + 1) % 3],
        edge = { x: b.x - a.x, y: b.y - a.y };
      const cross = local.x * edge.y - local.y * edge.x;
      if (Math.abs(cross) < 1e-9) return;
      const t = (a.x * edge.y - a.y * edge.x) / cross;
      const u = (a.x * local.y - a.y * local.x) / cross;
      if (t >= 0 && u >= 0 && u <= 1) factor = Math.min(factor, t);
    });
  } else factor = Math.min(hw / Math.abs(local.x || 1e-10), hh / Math.abs(local.y || 1e-10));
  const length = Math.hypot(delta.x, delta.y);
  return {
    x: center.x + delta.x * (factor + gap / length),
    y: center.y + delta.y * (factor + gap / length),
  };
}
function simplify(points: Point[]): Point[] {
  const result: Point[] = [];
  for (const p of points) {
    const last = result.at(-1);
    if (last && Math.hypot(p.x - last.x, p.y - last.y) < 0.01) continue;
    const prev = result.at(-2);
    if (
      prev &&
      last &&
      ((prev.x === last.x && last.x === p.x) || (prev.y === last.y && last.y === p.y))
    )
      result.pop();
    result.push(p);
  }
  return result;
}
function crosses(a: Point, b: Point, box: Bounds) {
  if (a.x === b.x)
    return (
      a.x > box.left &&
      a.x < box.right &&
      Math.max(a.y, b.y) > box.top &&
      Math.min(a.y, b.y) < box.bottom
    );
  if (a.y === b.y)
    return (
      a.y > box.top &&
      a.y < box.bottom &&
      Math.max(a.x, b.x) > box.left &&
      Math.min(a.x, b.x) < box.right
    );
  return false;
}
export function connectorPoints(
  from: CanvasObject,
  to: CanvasObject,
  routing: ConnectorRouting = 'elbow',
  objects: CanvasObject[] = [],
): number[] {
  const a = objectCenter(from),
    b = objectCenter(to);
  if (routing === 'straight')
    return [edgePoint(from, b), edgePoint(to, a)].flatMap((p) => [p.x, p.y]);
  const horizontal = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
  const direction = horizontal
    ? { x: b.x >= a.x ? 1 : -1, y: 0 }
    : { x: 0, y: b.y >= a.y ? 1 : -1 };
  const start = edgePoint(from, { x: a.x + direction.x, y: a.y + direction.y });
  const end = edgePoint(to, { x: b.x - direction.x, y: b.y - direction.y });
  const lead =
    routing === 'curved' ? Math.max(40, Math.hypot(end.x - start.x, end.y - start.y) * 0.45) : 28;
  const boxes = objects.filter(canBind).map((o) => ({ id: o.id, ...objectBounds(o, 12) }));
  if (!boxes.some((o) => o.id === from.id)) boxes.push({ id: from.id, ...objectBounds(from, 12) });
  if (!boxes.some((o) => o.id === to.id)) boxes.push({ id: to.id, ...objectBounds(to, 12) });
  // A fixed lead can enter a nearby neighbor before the first turn. Shorten it
  // to leave room for the route to turn within a narrow corridor.
  const clearance = (p: Point, d: Point, own: string) => {
    let distance = lead;
    if (routing === 'curved') return distance;
    for (const box of boxes) {
      if (box.id === own) continue;
      let gap = Infinity;
      if (d.x && p.y > box.top && p.y < box.bottom)
        gap = d.x > 0 ? box.left - p.x : p.x - box.right;
      if (d.y && p.x > box.left && p.x < box.right)
        gap = d.y > 0 ? box.top - p.y : p.y - box.bottom;
      if (gap >= 0) distance = Math.min(distance, Math.max(4, gap - 8));
    }
    return distance;
  };
  const startLead = clearance(start, direction, from.id);
  const endLead = clearance(end, { x: -direction.x, y: -direction.y }, to.id);
  const s = { x: start.x + direction.x * startLead, y: start.y + direction.y * startLead };
  const e = { x: end.x - direction.x * endLead, y: end.y - direction.y * endLead };
  if (routing === 'curved') return [start, s, e, end].flatMap((p) => [p.x, p.y]);
  // Consider corridors on both sides of nearby obstacles, not just the center line.
  const nearby = boxes.filter(
    (box) =>
      box.right >= Math.min(s.x, e.x) - 100 &&
      box.left <= Math.max(s.x, e.x) + 100 &&
      box.bottom >= Math.min(s.y, e.y) - 100 &&
      box.top <= Math.max(s.y, e.y) + 100,
  );
  const xs = new Set([(s.x + e.x) / 2, ...nearby.flatMap((o) => [o.left - 8, o.right + 8])]);
  const ys = new Set([(s.y + e.y) / 2, ...nearby.flatMap((o) => [o.top - 8, o.bottom + 8])]);
  const candidates: Point[][] = [];
  xs.forEach((x) => candidates.push([start, s, { x, y: s.y }, { x, y: e.y }, e, end]));
  ys.forEach((y) => candidates.push([start, s, { x: s.x, y }, { x: e.x, y }, e, end]));
  let best = candidates[0],
    bestScore = Infinity;
  for (const points of candidates) {
    let score = 0;
    for (let i = 1; i < points.length; i++) {
      score += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
      for (const box of boxes) {
        if ((i === 1 && box.id === from.id) || (i === points.length - 1 && box.id === to.id))
          continue;
        if (crosses(points[i - 1], points[i], box)) score += 1000000;
      }
    }
    score += simplify(points).length * 16;
    if (score < bestScore) {
      bestScore = score;
      best = points;
    }
  }
  return simplify(best).flatMap((p) => [p.x, p.y]);
}
