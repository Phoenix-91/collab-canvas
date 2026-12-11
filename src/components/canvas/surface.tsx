'use client';
import { memo, useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  Stage,
  Layer,
  Group,
  Rect,
  Text,
  Ellipse,
  Line,
  Arrow,
  Image as KImage,
  Transformer,
} from 'react-konva';
import Konva from 'konva';
import type { CanvasObject, Style, ConnectorRouting, CanvasBackground } from '@/types/canvas';
import { canBind, connectorPoints, objectBounds } from '@/lib/connectors';
import { useCanvas } from '@/store/canvas-store';
import { SERVER } from '@/lib/api';
import { useNotice } from '@/components/ui';
type View = { x: number; y: number; scale: number };
type Props = {
  stageRef: React.RefObject<Konva.Stage | null>;
  view: View;
  setView: (view: View) => void;
  editable: boolean;
  style: Style;
  shape: string;
  routing: ConnectorRouting;
  background: CanvasBackground;
  put: (object: CanvasObject) => Promise<boolean>;
  remove: (id: string) => Promise<void>;
  editText: (object: CanvasObject) => void;
  onCursor: (point: { x: number; y: number }) => void;
  onUpload: (file: File, x: number, y: number) => void;
};
const ImageNode = memo(function ImageNode({
  src,
  width,
  height,
}: {
  src: string;
  width: number;
  height: number;
}) {
  const [img, setImg] = useState<HTMLImageElement>();
  useEffect(() => {
    const image = new window.Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => setImg(image);
    image.src = src.startsWith('/uploads/') ? SERVER + src : src;
    return () => {
      image.onload = null;
    };
  }, [src]);
  return img ? (
    <KImage image={img} width={width} height={height} />
  ) : (
    <Rect width={width} height={height} fill="#E5E5E1" />
  );
});
const ObjectNode = memo(function ObjectNode({
  object: o,
  editable,
  onSelect,
  onMove,
  onEdit,
  onErase,
  tool,
  onDrag,
  onGeometry,
}: {
  object: CanvasObject;
  editable: boolean;
  onSelect: (id: string, shift: boolean) => void;
  onMove: (object: CanvasObject) => void;
  onEdit: (object: CanvasObject) => void;
  onErase: (id: string) => void;
  tool: string;
  onDrag: (id: string, dx: number, dy: number, finish: boolean) => void;
  onGeometry: () => void;
}) {
  const stroke = o.style.stroke;
  const fill = o.style.fill;
  return (
    <Group
      id={o.id}
      x={o.x}
      y={o.y}
      rotation={o.rotation}
      opacity={o.style.opacity}
      draggable={editable && tool === 'select'}
      onClick={(e) => {
        e.cancelBubble = true;
        if (tool === 'eraser' && editable) onErase(o.id);
        else onSelect(o.id, e.evt.shiftKey);
      }}
      onTap={(e) => {
        e.cancelBubble = true;
        if (tool === 'eraser' && editable) onErase(o.id);
        else onSelect(o.id, false);
      }}
      onDblClick={() => editable && onEdit(o)}
      onDblTap={() => editable && onEdit(o)}
      onDragStart={() => onSelect(o.id, false)}
      onDragMove={(e) => {
        e.cancelBubble = true;
        onDrag(o.id, e.target.x() - o.x, e.target.y() - o.y, false);
      }}
      onDragEnd={(e) => {
        e.cancelBubble = true;
        onDrag(o.id, e.target.x() - o.x, e.target.y() - o.y, true);
      }}
      onTransformEnd={(e) => {
        const node = e.target;
        const sx = node.scaleX(),
          sy = node.scaleY();
        node.scale({ x: 1, y: 1 });
        const base = {
          ...o,
          x: node.x(),
          y: node.y(),
          width: Math.max(20, o.width * sx),
          height: Math.max(20, o.height * sy),
          rotation: node.rotation(),
        };
        onMove(
          'points' in o
            ? ({ ...base, points: o.points.map((n, i) => n * (i % 2 ? sy : sx)) } as CanvasObject)
            : base,
        );
      }}
      onTransform={onGeometry}
    >
      {(o.type === 'sticky' || o.type === 'text') && (
        <>
          <Rect
            width={o.width}
            height={o.height}
            fill={o.type === 'text' ? 'transparent' : fill}
            stroke={stroke}
            strokeWidth={o.style.strokeWidth}
            cornerRadius={o.type === 'sticky' ? 2 : 0}
          />
          <Text
            width={o.width}
            height={o.height}
            padding={o.type === 'sticky' ? 18 : 3}
            text={o.text || ' '}
            fill={o.type === 'text' ? fill : '#191919'}
            fontSize={o.style.fontSize}
            fontFamily="Manrope, sans-serif"
            fontStyle={o.style.bold ? 'bold' : 'normal'}
            align={o.style.align}
            lineHeight={1.3}
          />
        </>
      )}
      {o.type === 'shape' &&
        (o.shape === 'circle' ? (
          <Ellipse
            x={o.width / 2}
            y={o.height / 2}
            radiusX={o.width / 2}
            radiusY={o.height / 2}
            fill={fill}
            stroke={stroke}
            strokeWidth={o.style.strokeWidth}
          />
        ) : o.shape === 'triangle' ? (
          <Line
            points={[o.width / 2, 0, o.width, o.height, 0, o.height]}
            closed
            fill={fill}
            stroke={stroke}
            strokeWidth={o.style.strokeWidth}
          />
        ) : o.shape === 'diamond' ? (
          <Line
            points={[o.width / 2, 0, o.width, o.height / 2, o.width / 2, o.height, 0, o.height / 2]}
            closed
            fill={fill}
            stroke={stroke}
            strokeWidth={o.style.strokeWidth}
          />
        ) : (
          <Rect
            width={o.width}
            height={o.height}
            fill={fill}
            stroke={stroke}
            strokeWidth={o.style.strokeWidth}
            cornerRadius={o.shape === 'rounded' ? 18 : 0}
          />
        ))}
      {(o.type === 'line' || o.type === 'pen') && (
        <Line
          points={o.points}
          stroke={stroke}
          strokeWidth={o.style.strokeWidth}
          lineCap="round"
          lineJoin="round"
          hitStrokeWidth={14}
        />
      )}
      {o.type === 'arrow' && (
        <Arrow
          points={o.points}
          stroke={stroke}
          fill={stroke}
          strokeWidth={o.style.strokeWidth}
          pointerLength={12}
          pointerWidth={10}
          hitStrokeWidth={14}
        />
      )}
      {o.type === 'image' && <ImageNode src={o.src} width={o.width} height={o.height} />}
    </Group>
  );
});
function Cursors() {
  const presence = useCanvas((s) => s.presence);
  return (
    <>
      {presence
        .filter((p) => p.x !== undefined && p.y !== undefined)
        .map((p) => (
          <Group key={p.id} x={p.x} y={p.y} listening={false}>
            <Line
              points={[0, 0, 0, 18, 5, 13, 10, 23, 14, 21, 9, 11, 16, 11]}
              closed
              fill={p.color}
              stroke="white"
              strokeWidth={1}
            />
            <Rect
              x={17}
              y={17}
              width={Math.max(60, p.name.length * 8 + 16)}
              height={26}
              cornerRadius={4}
              fill={p.color}
            />
            <Text x={25} y={24} text={p.name} fontSize={12} fill="white" />
          </Group>
        ))}
    </>
  );
}
export function CanvasSurface({
  stageRef,
  view,
  setView,
  editable,
  style,
  shape,
  routing,
  background,
  put,
  remove,
  editText,
  onCursor,
  onUpload,
}: Props) {
  const objects = useCanvas((s) => s.objects);
  const selected = useCanvas((s) => s.selected);
  const tool = useCanvas((s) => s.tool);
  const select = useCanvas((s) => s.select);
  const [size, setSize] = useState({ width: 1000, height: 800 });
  const transformer = useRef<Konva.Transformer>(null);
  const pen = useRef<Konva.Line>(null);
  const marquee = useRef<Konva.Rect>(null);
  const draft = useRef<{ x: number; y: number; points: number[] } | null>(null);
  const dragSelect = useRef<{ x: number; y: number } | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const connectorStart = useRef<string | null>(null);
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const preview = useRef<Konva.Arrow>(null);
  const [spacePan, setSpacePan] = useState(false);
  const middlePan = useRef(false);
  const currentView = useRef(view);
  currentView.current = view;
  const viewFrame = useRef(0);
  const scheduleView = (next: View) => {
    currentView.current = next;
    if (!viewFrame.current)
      viewFrame.current = requestAnimationFrame(() => {
        viewFrame.current = 0;
        setView(currentView.current);
      });
  };
  const sortedObjects = useMemo(() => [...objects].sort((a, b) => a.order - b.order), [objects]);
  const byId = useMemo(() => new Map(objects.map((o) => [o.id, o])), [objects]);
  const routes = useMemo(
    () =>
      new Map(
        objects.flatMap((o) => {
          if (o.type !== 'connector') return [];
          const from = byId.get(o.from),
            to = byId.get(o.to);
          return from && to ? [[o.id, connectorPoints(from, to, o.routing, objects)] as const] : [];
        }),
      ),
    [objects, byId],
  );
  const pinch = useRef<{ distance: number; center: { x: number; y: number } } | null>(null);
  const notify = useNotice((s) => s.notify);
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (
        event.code !== 'Space' ||
        (event.target as HTMLElement).closest(
          'input,textarea,select,button,[contenteditable=true],dialog',
        )
      )
        return;
      event.preventDefault();
      setSpacePan(true);
    };
    const up = (event: KeyboardEvent) => {
      if (event.code === 'Space') setSpacePan(false);
    };
    const blur = () => {
      setSpacePan(false);
      middlePan.current = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      cancelAnimationFrame(viewFrame.current);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);
  useEffect(() => {
    if (tool !== 'connector' || !editable) {
      connectorStart.current = null;
      setSourceId(null);
      setHoverId(null);
    }
  }, [tool, editable]);
  useEffect(() => {
    const resize = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  useEffect(() => {
    const nodes = selected
      .filter((id) => byId.get(id)?.type !== 'connector')
      .map((id) => stageRef.current?.findOne('#' + id))
      .filter((n): n is Konva.Node => !!n);
    transformer.current?.nodes(nodes);
    transformer.current?.getLayer()?.batchDraw();
  }, [selected, objects, tool, editable]);
  const point = () => {
    const stage = stageRef.current;
    const p = stage?.getPointerPosition();
    const v = currentView.current;
    return p ? { x: (p.x - v.x) / v.scale, y: (p.y - v.y) / v.scale } : { x: 0, y: 0 };
  };
  const targetAt = (p: { x: number; y: number }, exclude?: string) =>
    [...useCanvas.getState().objects].reverse().find((o) => {
      if (!canBind(o) || o.id === exclude) return false;
      const b = objectBounds(o, 12 / currentView.current.scale);
      return p.x >= b.left && p.x <= b.right && p.y >= b.top && p.y <= b.bottom;
    });
  const refreshConnections = useCallback(() => {
    const all = useCanvas.getState().objects;
    const nodes = new Map(
      stageRef.current
        ?.getLayers()[0]
        ?.getChildren()
        .map((n) => [n.id(), n]) || [],
    );
    const live = all.map((o) => {
      if (!canBind(o)) return o;
      const n = nodes.get(o.id);
      return n
        ? {
            ...o,
            x: n.x(),
            y: n.y(),
            width: o.width * n.scaleX(),
            height: o.height * n.scaleY(),
            rotation: n.rotation(),
          }
        : o;
    });
    const map = new Map(live.map((o) => [o.id, o]));
    for (const o of all) {
      if (o.type !== 'connector') continue;
      const from = map.get(o.from),
        to = map.get(o.to);
      if (from && to)
        (nodes.get(o.id) as Konva.Arrow | undefined)?.points(
          connectorPoints(from, to, o.routing, live),
        );
    }
  }, [stageRef]);
  const base = (
    x: number,
    y: number,
  ): {
    id: string;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    version: number;
    style: Style;
    order: number;
  } => ({
    id: crypto.randomUUID(),
    x,
    y,
    width: 200,
    height: 150,
    rotation: 0,
    version: 0,
    style: { ...style },
    order: Date.now(),
  });
  const onSelect = useCallback(
    (id: string, shift: boolean) => {
      const state = useCanvas.getState();
      if (state.tool === 'connector' && editable) {
        return;
      }
      if (shift)
        select(
          state.selected.includes(id)
            ? state.selected.filter((v) => v !== id)
            : [...state.selected, id],
        );
      else if (!state.selected.includes(id)) select([id]);
    },
    [editable, select],
  );
  const onMove = useCallback(
    (o: CanvasObject) => {
      void put(o);
    },
    [put],
  );
  const onErase = useCallback(
    (id: string) => {
      void remove(id);
    },
    [remove],
  );
  const onDrag = useCallback(
    (id: string, dx: number, dy: number, finish: boolean) => {
      const state = useCanvas.getState();
      const ids = state.selected.includes(id) ? state.selected : [id];
      for (const oid of ids) {
        const o = state.objects.find((v) => v.id === oid);
        if (!o || o.type === 'connector') continue;
        if (oid !== id)
          stageRef.current?.findOne('#' + oid)?.position({ x: o.x + dx, y: o.y + dy });
        if (finish) void put({ ...o, x: o.x + dx, y: o.y + dy });
      }
      refreshConnections();
    },
    [put, refreshConnections, stageRef],
  );
  function down(e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) {
    if ('button' in e.evt && e.evt.button === 1) {
      e.evt.preventDefault();
      middlePan.current = true;
      stageRef.current?.draggable(true);
      stageRef.current?.startDrag();
      return;
    }
    if (tool === 'hand' || spacePan) return;
    if ('button' in e.evt && e.evt.button !== 0) return;
    const p = point();
    if (tool === 'connector' && editable) {
      const target = targetAt(p);
      if (target && !connectorStart.current) {
        connectorStart.current = target.id;
        setSourceId(target.id);
      } else if (!target && !connectorStart.current)
        notify('Start on a shape or sticky note, then drag to another.');
      return;
    }
    const blank = e.target === e.target.getStage();
    if (tool === 'select' && blank) {
      select([]);
      dragSelect.current = p;
      marquee.current?.setAttrs({ x: p.x, y: p.y, width: 0, height: 0, visible: true });
      return;
    }
    if (!editable || !blank) return;
    if (tool === 'pen') {
      draft.current = { ...p, points: [0, 0, 0, 0] };
      setIsDrawing(true);
      return;
    }
    let object: CanvasObject | undefined;
    const b = base(p.x, p.y);
    if (tool === 'sticky')
      object = {
        ...b,
        type: 'sticky',
        text: 'Your idea here',
        style: { ...style, stroke: 'transparent' },
      };
    if (tool === 'text')
      object = {
        ...b,
        type: 'text',
        text: 'A new thought',
        width: 300,
        height: 80,
        style: { ...style, fill: style.stroke, stroke: 'transparent' },
      };
    if (tool === 'shape')
      object =
        shape === 'line' || shape === 'arrow'
          ? {
              ...b,
              type: shape,
              points: [0, 0, 200, 100],
              style: { ...style, fill: 'transparent' },
            }
          : { ...b, type: 'shape', shape: shape as 'rectangle' };
    if (object) {
      void put(object).then((success) => {
        if (success) select([object!.id]);
      });
      useCanvas.getState().setTool('select');
    }
  }
  function move() {
    const p = point();
    onCursor(p);
    if (tool === 'connector' && editable) {
      const target = targetAt(p, connectorStart.current || undefined);
      setHoverId(target?.id || null);
      const source = byId.get(connectorStart.current || '');
      if (source) {
        const end: CanvasObject = target || {
          ...source,
          id: 'preview',
          x: p.x,
          y: p.y,
          width: 1,
          height: 1,
          rotation: 0,
        };
        preview.current?.setAttrs({
          points: connectorPoints(source, end, routing, objects),
          visible: true,
        });
      }
    }
    if (draft.current) {
      const d = draft.current;
      const lastX = d.points[d.points.length - 2],
        lastY = d.points[d.points.length - 1];
      if (Math.hypot(p.x - d.x - lastX, p.y - d.y - lastY) < 1.5 / currentView.current.scale)
        return;
      if (d.points.length >= 39998) return;
      d.points.push(p.x - d.x, p.y - d.y);
      pen.current?.points(d.points);
      pen.current?.getLayer()?.batchDraw();
    }
    if (dragSelect.current) {
      const d = dragSelect.current;
      marquee.current?.setAttrs({
        x: Math.min(d.x, p.x),
        y: Math.min(d.y, p.y),
        width: Math.abs(p.x - d.x),
        height: Math.abs(p.y - d.y),
      });
    }
  }
  function up() {
    if (middlePan.current) {
      middlePan.current = false;
      stageRef.current?.stopDrag();
      stageRef.current?.draggable(tool === 'hand' || spacePan);
      return;
    }
    if (tool === 'connector' && connectorStart.current && editable) {
      const target = targetAt(point(), connectorStart.current);
      if (target) {
        const object: CanvasObject = {
          ...base(0, 0),
          type: 'connector',
          from: connectorStart.current,
          to: target.id,
          routing,
          width: 1,
          height: 1,
          style: { ...style, fill: 'transparent' },
        };
        connectorStart.current = null;
        setSourceId(null);
        setHoverId(null);
        void put(object).then((ok) => {
          if (ok) select([object.id]);
        });
        useCanvas.getState().setTool('select');
      }
      return;
    }
    if (draft.current) {
      const d = draft.current;
      const xs = d.points.filter((_, i) => i % 2 === 0),
        ys = d.points.filter((_, i) => i % 2 === 1);
      void put({
        ...base(d.x, d.y),
        type: 'pen',
        width: Math.max(1, Math.max(...xs) - Math.min(...xs)),
        height: Math.max(1, Math.max(...ys) - Math.min(...ys)),
        points: d.points,
        style: { ...style, fill: 'transparent' },
      });
      draft.current = null;
      setIsDrawing(false);
    }
    if (dragSelect.current) {
      const bounds = marquee.current?.getClientRect();
      if (bounds && bounds.width > 3)
        select(
          objects
            .filter((o) => {
              const node = stageRef.current?.findOne('#' + o.id);
              return node && Konva.Util.haveIntersection(bounds, node.getClientRect());
            })
            .map((o) => o.id),
        );
      dragSelect.current = null;
      marquee.current?.visible(false);
    }
  }
  return (
    <div
      className={'canvas-surface tool-' + (spacePan ? 'hand' : tool)}
      style={{
        backgroundColor: background.color === 'auto' ? 'var(--bg)' : background.color,
        backgroundImage:
          background.pattern === 'none'
            ? 'none'
            : background.pattern === 'grid'
              ? 'linear-gradient(#88888830 1px, transparent 1px), linear-gradient(90deg, #88888830 1px, transparent 1px)'
              : undefined,
        backgroundPosition: `${view.x}px ${view.y}px`,
        backgroundSize: `${22 * view.scale}px ${22 * view.scale}px`,
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const f = e.dataTransfer.files[0];
        if (f && editable)
          onUpload(f, (e.clientX - view.x) / view.scale, (e.clientY - view.y) / view.scale);
      }}
    >
      <Stage
        ref={stageRef}
        width={size.width}
        height={size.height}
        x={view.x}
        y={view.y}
        scaleX={view.scale}
        scaleY={view.scale}
        draggable={tool === 'hand' || spacePan}
        onDragMove={(e) => {
          if (e.target === e.target.getStage())
            scheduleView({ x: e.target.x(), y: e.target.y(), scale: currentView.current.scale });
        }}
        onDragEnd={(e) => {
          if (e.target === e.target.getStage())
            scheduleView({ x: e.target.x(), y: e.target.y(), scale: currentView.current.scale });
        }}
        onWheel={(e) => {
          e.evt.preventDefault();
          const stage = stageRef.current;
          const pointer = stage?.getPointerPosition();
          if (!pointer) return;
          const v = currentView.current;
          const unit = e.evt.deltaMode === 1 ? 16 : e.evt.deltaMode === 2 ? size.height : 1;
          if (!e.evt.ctrlKey && !e.evt.metaKey) {
            scheduleView({
              ...v,
              x: v.x - (e.evt.shiftKey ? e.evt.deltaY : e.evt.deltaX) * unit,
              y: v.y - (e.evt.shiftKey ? 0 : e.evt.deltaY) * unit,
            });
            return;
          }
          const scale = Math.max(
            0.1,
            Math.min(
              4,
              v.scale * Math.exp(-Math.max(-100, Math.min(100, e.evt.deltaY * unit)) * 0.01),
            ),
          );
          const p = point();
          scheduleView({ x: pointer.x - p.x * scale, y: pointer.y - p.y * scale, scale });
        }}
        onMouseDown={down}
        onMouseMove={move}
        onMouseUp={up}
        onTouchStart={(e) => {
          if (e.evt.touches.length > 1) {
            draft.current = null;
            dragSelect.current = null;
            marquee.current?.visible(false);
            setIsDrawing(false);
          }
          if (e.evt.touches.length === 1) down(e);
        }}
        onTouchMove={(e) => {
          if (e.evt.touches.length === 2) {
            e.evt.preventDefault();
            stageRef.current?.stopDrag();
            const [a, b] = Array.from(e.evt.touches);
            const center = { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
            const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
            if (pinch.current) {
              const scale = Math.max(
                0.1,
                Math.min(4, (currentView.current.scale * distance) / pinch.current.distance),
              );
              const old = pinch.current.center;
              scheduleView({
                x: center.x - ((old.x - currentView.current.x) * scale) / currentView.current.scale,
                y: center.y - ((old.y - currentView.current.y) * scale) / currentView.current.scale,
                scale,
              });
            }
            pinch.current = { distance, center };
          } else move();
        }}
        onTouchEnd={() => {
          pinch.current = null;
          up();
        }}
      >
        <Layer>
          {sortedObjects.map((o) =>
            o.type === 'connector' ? (
              (() => {
                const from = byId.get(o.from),
                  to = byId.get(o.to);
                return from && to ? (
                  <Arrow
                    key={o.id}
                    id={o.id}
                    points={routes.get(o.id) || []}
                    bezier={o.routing === 'curved'}
                    lineJoin="round"
                    lineCap="round"
                    pointerLength={12}
                    pointerWidth={10}
                    shadowColor="#635bff"
                    shadowBlur={selected.includes(o.id) ? 6 : 0}
                    stroke={o.style.stroke}
                    fill={o.style.stroke}
                    strokeWidth={o.style.strokeWidth}
                    opacity={o.style.opacity}
                    hitStrokeWidth={15}
                    onClick={(e) => {
                      e.cancelBubble = true;
                      if (tool === 'connector') return;
                      if (tool === 'eraser' && editable) void remove(o.id);
                      else select([o.id]);
                    }}
                    onTap={(e) => {
                      e.cancelBubble = true;
                      if (tool === 'connector') return;
                      if (tool === 'eraser' && editable) void remove(o.id);
                      else select([o.id]);
                    }}
                  />
                ) : null;
              })()
            ) : (
              <ObjectNode
                key={o.id}
                object={o}
                editable={editable && !spacePan}
                tool={tool}
                onSelect={onSelect}
                onMove={onMove}
                onEdit={editText}
                onErase={onErase}
                onDrag={onDrag}
                onGeometry={refreshConnections}
              />
            ),
          )}
          <Transformer
            ref={transformer}
            enabledAnchors={editable && tool === 'select' ? undefined : []}
            rotateEnabled={editable && tool === 'select'}
            borderStroke="#635BFF"
            anchorStroke="#635BFF"
            anchorFill="white"
            anchorSize={8}
            flipEnabled={false}
            boundBoxFunc={(oldBox, newBox) =>
              newBox.width < 20 || newBox.height < 20 ? oldBox : newBox
            }
          />
          {editable &&
            tool === 'select' &&
            selected.length === 1 &&
            (() => {
              const o = byId.get(selected[0]);
              if (!o || o.type !== 'connector') return null;
              const points = routes.get(o.id);
              if (!points) return null;
              return (['from', 'to'] as const).map((end, i) => (
                <Ellipse
                  key={end}
                  name="export-ui"
                  x={points[i ? points.length - 2 : 0]}
                  y={points[i ? points.length - 1 : 1]}
                  radiusX={7 / view.scale}
                  radiusY={7 / view.scale}
                  fill="white"
                  stroke="#635bff"
                  strokeWidth={2 / view.scale}
                  draggable
                  onMouseDown={(e) => {
                    e.cancelBubble = true;
                  }}
                  onTouchStart={(e) => {
                    e.cancelBubble = true;
                  }}
                  onDragMove={(e) => {
                    e.cancelBubble = true;
                    const target = targetAt(
                      { x: e.target.x(), y: e.target.y() },
                      end === 'from' ? o.to : o.from,
                    );
                    setHoverId(target?.id || null);
                    if (target) {
                      const from = end === 'from' ? target : byId.get(o.from),
                        to = end === 'to' ? target : byId.get(o.to);
                      if (from && to)
                        (stageRef.current?.findOne('#' + o.id) as Konva.Arrow)?.points(
                          connectorPoints(from, to, o.routing, objects),
                        );
                    }
                  }}
                  onDragEnd={(e) => {
                    e.cancelBubble = true;
                    const target = targetAt(
                      { x: e.target.x(), y: e.target.y() },
                      end === 'from' ? o.to : o.from,
                    );
                    setHoverId(null);
                    e.target.position({
                      x: points[i ? points.length - 2 : 0],
                      y: points[i ? points.length - 1 : 1],
                    });
                    refreshConnections();
                    if (target) void put({ ...o, [end]: target.id });
                    else notify('Drop the endpoint on a shape to reconnect it.');
                  }}
                />
              ));
            })()}
        </Layer>
        <Layer listening={false}>
          {[sourceId, hoverId]
            .filter((id): id is string => !!id)
            .map((id) => {
              const o = byId.get(id);
              if (!o) return null;
              const b = objectBounds(o, 5);
              return (
                <Rect
                  key={id}
                  x={b.left}
                  y={b.top}
                  width={b.right - b.left}
                  height={b.bottom - b.top}
                  stroke="#635bff"
                  strokeWidth={2 / view.scale}
                  dash={[5 / view.scale, 4 / view.scale]}
                  cornerRadius={5}
                />
              );
            })}
          {sourceId && (
            <Arrow
              ref={preview}
              points={[]}
              stroke={style.stroke}
              fill={style.stroke}
              strokeWidth={style.strokeWidth}
              opacity={0.65}
              bezier={routing === 'curved'}
              dash={[6, 4]}
              lineJoin="round"
            />
          )}
          {isDrawing && draft.current && (
            <Line
              ref={pen}
              x={draft.current.x}
              y={draft.current.y}
              points={draft.current.points}
              stroke={style.stroke}
              strokeWidth={style.strokeWidth}
              lineCap="round"
              lineJoin="round"
            />
          )}
          <Rect ref={marquee} visible={false} fill="#635BFF22" stroke="#635BFF" strokeWidth={1} />
          <Cursors />
        </Layer>
      </Stage>
    </div>
  );
}
