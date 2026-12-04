import type { CanvasObject } from '@/types/canvas';
export function BoardPreview({ objects }: { objects: CanvasObject[] }) {
  const visible = objects.filter((o) => o.type !== 'connector');
  const minX = Math.min(0, ...visible.map((o) => o.x)) - 40,
    minY = Math.min(0, ...visible.map((o) => o.y)) - 40,
    maxX = Math.max(600, ...visible.map((o) => o.x + o.width)) + 40,
    maxY = Math.max(400, ...visible.map((o) => o.y + o.height)) + 40;
  return (
    <svg
      viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`}
      className="board-preview"
      aria-label="Board content preview"
    >
      {objects.slice(0, 300).map((o) => (
        <g
          key={o.id}
          opacity={o.style.opacity}
          transform={`translate(${o.x} ${o.y}) rotate(${o.rotation})`}
        >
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
