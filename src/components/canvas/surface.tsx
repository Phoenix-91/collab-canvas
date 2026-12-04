'use client';
import { memo, useEffect, useRef, useState, useCallback } from 'react';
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
import type { CanvasObject, Style } from '@/types/canvas';
import { defaultStyle } from '@/types/canvas';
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
}: {
  object: CanvasObject;
  editable: boolean;
  onSelect: (id: string, shift: boolean) => void;
  onMove: (object: CanvasObject) => void;
  onEdit: (object: CanvasObject) => void;
  onErase: (id: string) => void;
  tool: string;
  onDrag: (id: string, dx: number, dy: number, finish: boolean) => void;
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
  const pinch = useRef<{ distance: number; center: { x: number; y: number } } | null>(null);
  const notify = useNotice((s) => s.notify);
  useEffect(() => {
    const resize = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  useEffect(() => {
    const nodes = selected
      .map((id) => stageRef.current?.findOne('#' + id))
      .filter((n): n is Konva.Node => !!n);
    transformer.current?.nodes(nodes);
    transformer.current?.getLayer()?.batchDraw();
  }, [selected, objects, tool, editable]);
  const point = () => {
    const stage = stageRef.current;
    const p = stage?.getPointerPosition();
    return p ? { x: (p.x - view.x) / view.scale, y: (p.y - view.y) / view.scale } : { x: 0, y: 0 };
  };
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
        if (!connectorStart.current) {
          connectorStart.current = id;
          notify('Now select the shape to connect to.');
        } else if (connectorStart.current !== id) {
          void put({
            id: crypto.randomUUID(),
            type: 'connector',
            from: connectorStart.current,
            to: id,
            x: 0,
            y: 0,
            width: 1,
            height: 1,
            rotation: 0,
            version: 0,
            order: Date.now(),
            style: { ...defaultStyle, fill: 'transparent', stroke: style.stroke, strokeWidth: 2 },
          });
          connectorStart.current = null;
        }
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
    [editable, put, select, style.stroke, notify],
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
        if (!o) continue;
        if (oid !== id)
          stageRef.current?.findOne('#' + oid)?.position({ x: o.x + dx, y: o.y + dy });
        if (finish) void put({ ...o, x: o.x + dx, y: o.y + dy });
      }
    },
    [put],
  );
  function down(e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) {
    if (tool === 'hand') return;
    const p = point();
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
    if (draft.current) {
      const d = draft.current;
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
      className={'canvas-surface tool-' + tool}
      style={{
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
        draggable={tool === 'hand'}
        onDragEnd={(e) => {
          if (e.target === e.target.getStage())
            setView({ x: e.target.x(), y: e.target.y(), scale: view.scale });
        }}
        onWheel={(e) => {
          e.evt.preventDefault();
          const stage = stageRef.current;
          const pointer = stage?.getPointerPosition();
          if (!pointer) return;
          const scale = Math.max(0.1, Math.min(4, view.scale * (e.evt.deltaY > 0 ? 0.9 : 1.1)));
          const p = point();
          setView({ x: pointer.x - p.x * scale, y: pointer.y - p.y * scale, scale });
        }}
        onMouseDown={down}
        onMouseMove={move}
        onMouseUp={up}
        onTouchStart={(e) => {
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
                Math.min(4, (view.scale * distance) / pinch.current.distance),
              );
              const old = pinch.current.center;
              setView({
                x: center.x - ((old.x - view.x) * scale) / view.scale,
                y: center.y - ((old.y - view.y) * scale) / view.scale,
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
          {[...objects]
            .sort((a, b) => a.order - b.order)
            .map((o) =>
              o.type === 'connector' ? (
                (() => {
                  const from = objects.find((n) => n.id === o.from),
                    to = objects.find((n) => n.id === o.to);
                  return from && to ? (
                    <Arrow
                      key={o.id}
                      id={o.id}
                      points={[
                        from.x + from.width / 2,
                        from.y + from.height / 2,
                        to.x + to.width / 2,
                        to.y + to.height / 2,
                      ]}
                      stroke={o.style.stroke}
                      fill={o.style.stroke}
                      strokeWidth={o.style.strokeWidth}
                      opacity={o.style.opacity}
                      hitStrokeWidth={15}
                      onClick={() =>
                        tool === 'eraser' && editable ? void remove(o.id) : select([o.id])
                      }
                      onTap={() => select([o.id])}
                    />
                  ) : null;
                })()
              ) : (
                <ObjectNode
                  key={o.id}
                  object={o}
                  editable={editable}
                  tool={tool}
                  onSelect={onSelect}
                  onMove={onMove}
                  onEdit={editText}
                  onErase={onErase}
                  onDrag={onDrag}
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
        </Layer>
        <Layer listening={false}>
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
