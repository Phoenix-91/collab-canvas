import type { CanvasObject, CanvasBackground } from '@/types/canvas';
import { connectorPoints } from '@/lib/connectors';
export function BoardPreview({
  objects,
  background,
}: {
  objects: CanvasObject[];
  background?: CanvasBackground;
}) {
  const byId = new Map(objects.map((o) => [o.id, o]));
  const visible = objects.filter((o) => o.type !== 'connector');
  const minX = Math.min(0, ...visible.map((o) => o.x)) - 40,
    minY = Math.min(0, ...visible.map((o) => o.y)) - 40,
    maxX = Math.max(600, ...visible.map((o) => o.x + o.width)) + 40,
    maxY = Math.max(400, ...visible.map((o) => o.y + o.height)) + 40;
  return (
    <svg
      viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`}
      className="board-preview"
      style={{
        backgroundColor:
          background?.color && background.color !== 'auto' ? background.color : undefined,
      }}
      aria-label="Board content preview"
    >
      {objects.slice(0, 300).map((o) => (
        <g
          key={o.id}
          opacity={o.style.opacity}
          transform={
            o.type === 'connector' ? undefined : `translate(${o.x} ${o.y}) rotate(${o.rotation})`
          }
        >
          {o.type === 'connector' &&
            (() => {
              const from = byId.get(o.from),
                to = byId.get(o.to);
              if (!from || !to) return null;
              const p = connectorPoints(from, to, o.routing, objects);
              const last = p.length - 2,
                angle = Math.atan2(p[last + 1] - p[last - 1], p[last] - p[last - 2]);
              return (
                <>
                  <path
                    d={
                      o.routing === 'curved'
                        ? `M${p[0]} ${p[1]} C${p.slice(2).join(' ')}`
                        : `M${p[0]} ${p[1]} ${p.slice(2).reduce((s, n, i) => s + (i % 2 ? ' ' : ' L') + n, '')}`
                    }
                    fill="none"
                    stroke={o.style.stroke}
                    strokeWidth={o.style.strokeWidth}
                  />
                  <path
                    d={`M${p[last] - 12 * Math.cos(angle - 0.45)} ${p[last + 1] - 12 * Math.sin(angle - 0.45)} L${p[last]} ${p[last + 1]} L${p[last] - 12 * Math.cos(angle + 0.45)} ${p[last + 1] - 12 * Math.sin(angle + 0.45)}`}
                    fill="none"
                    stroke={o.style.stroke}
                    strokeWidth={o.style.strokeWidth}
                  />
                </>
              );
            })()}
          {(o.type === 'sticky' || o.type === 'text' || o.type === 'shape') && (
            <rect
              width={o.width}
              height={o.height}
              rx={o.type === 'shape' && o.shape === 'circle' ? o.width / 2 : 3}
              fill={o.type === 'text' ? 'transparent' : o.style.fill}
              stroke={o.style.stroke}
              strokeWidth={o.style.strokeWidth}
            />
          )}{' '}
          {(o.type === 'sticky' || o.type === 'text') &&
            o.text
              .split('\n')
              .slice(0, 6)
              .map((line, i) => (
                <text
                  key={i}
                  x={12}
                  y={28 + i * o.style.fontSize * 1.25}
                  fill="#191919"
                  fontSize={o.style.fontSize}
                  fontFamily="sans-serif"
                >
                  {line.slice(0, 35)}
                </text>
              ))}
          {(o.type === 'pen' || o.type === 'line' || o.type === 'arrow') && (
            <polyline
              points={o.points.reduce((s, n, i) => s + n + (i % 2 ? ' ' : ','), '')}
              fill="none"
              stroke={o.style.stroke}
              strokeWidth={o.style.strokeWidth}
            />
          )}
        </g>
      ))}
    </svg>
  );
}
