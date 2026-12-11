'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type Konva from 'konva';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  MousePointer2,
  Hand,
  Pencil,
  Shapes,
  StickyNote,
  Type,
  GitBranch,
  ImagePlus,
  Eraser,
  Undo2,
  Redo2,
  Minus,
  Plus,
  Scan,
  MessageSquare,
  Share2,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Download,
  Keyboard,
  Trash2,
  Copy,
  BringToFront,
  SendToBack,
  Bold,
  Sun,
} from 'lucide-react';
import { useBoard } from '@/hooks/use-board';
import { useCanvas, Tool } from '@/store/canvas-store';
import { api } from '@/lib/api';
import type { CanvasObject, Style, ConnectorRouting } from '@/types/canvas';
import { defaultStyle } from '@/types/canvas';
import { makeTemplate, templates } from '@/lib/templates';
import { CanvasSurface } from './surface';
import { Modal, Toast, ThemeInit, useNotice, applyTheme } from '@/components/ui';
import { ShareDialog } from '@/components/boards/share-dialog';
import { CommentsPanel } from './comments-panel';
import { BackgroundDialog } from './background-dialog';
const tools: { id: Tool; name: string; key: string; icon: typeof Pencil }[] = [
  { id: 'select', name: 'Select', key: 'V', icon: MousePointer2 },
  { id: 'hand', name: 'Hand', key: 'H', icon: Hand },
  { id: 'pen', name: 'Pen', key: 'P', icon: Pencil },
  { id: 'shape', name: 'Shapes', key: 'R', icon: Shapes },
  { id: 'sticky', name: 'Sticky note', key: 'N', icon: StickyNote },
  { id: 'text', name: 'Text', key: 'T', icon: Type },
  { id: 'connector', name: 'Connector', key: 'C', icon: GitBranch },
  { id: 'image', name: 'Image', key: '', icon: ImagePlus },
  { id: 'eraser', name: 'Eraser', key: 'E', icon: Eraser },
];
const palette = ['#DDF4B5', '#E8DFFF', '#FFDCC8', '#D9EEFF', '#FFFFFF', '#191919', '#635BFF'];
function download(name: string, href: string) {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = name;
  anchor.click();
}
export default function Editor({ id }: { id: string }) {
  const state = useBoard(id);
  const { board, setBoard, user, error, connected, isDemo, put, remove, undo, redo } = state;
  const stageRef = useRef<Konva.Stage | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const clipboard = useRef<CanvasObject[]>([]);
  const [view, setView] = useState({ x: 0, y: 0, scale: 1 });
  const [style, setStyle] = useState<Style>({ ...defaultStyle, strokeWidth: 2 });
  const [shape, setShape] = useState('rectangle');
  const [routing, setRouting] = useState<ConnectorRouting>('elbow');
  const [focus, setFocus] = useState(false);
  const [dialog, setDialog] = useState<
    'share' | 'export' | 'shortcuts' | 'clear' | 'templates' | 'background' | null
  >(null);
  const [comments, setComments] = useState(false);
  const [editing, setEditing] = useState<CanvasObject | null>(null);
  const [title, setTitle] = useState('');
  const [exporting, setExporting] = useState(false);
  const objects = useCanvas((s) => s.objects),
    selected = useCanvas((s) => s.selected),
    tool = useCanvas((s) => s.tool),
    status = useCanvas((s) => s.status),
    presence = useCanvas((s) => s.presence);
  const setTool = useCanvas((s) => s.setTool);
  const select = useCanvas((s) => s.select);
  const notify = useNotice((s) => s.notify);
  const reduced = useReducedMotion();
  const editable = !!board && board.role !== 'viewer' && connected;
  const first = objects.find((o) => o.id === selected[0]);
  const cursorTime = useRef(0);
  useEffect(() => {
    if (board) setTitle(board.title);
  }, [board?.title]);
  const fit = useCallback(() => {
    const content = useCanvas.getState().objects.filter((o) => o.type !== 'connector');
    if (!content.length) {
      setView({ x: 0, y: 0, scale: 1 });
      return;
    }
    const minX = Math.min(...content.map((o) => o.x)),
      minY = Math.min(...content.map((o) => o.y)),
      maxX = Math.max(...content.map((o) => o.x + o.width)),
      maxY = Math.max(...content.map((o) => o.y + o.height));
    const scale = Math.min(
      1.5,
      (innerWidth - 100) / (maxX - minX + 80),
      (innerHeight - 230) / (maxY - minY + 80),
    );
    setView({
      x: innerWidth / 2 - ((minX + maxX) / 2) * scale,
      y: innerHeight / 2 - ((minY + maxY) / 2) * scale,
      scale: Math.max(0.1, scale),
    });
  }, []);
  const duplicate = useCallback(
    async (source?: CanvasObject[]) => {
      const s = useCanvas.getState();
      const copies = source || s.objects.filter((o) => s.selected.includes(o.id));
      const ids = new Map(copies.map((o) => [o.id, crypto.randomUUID()]));
      const added: string[] = [];
      for (const o of copies) {
        const copy: CanvasObject = {
          ...o,
          id: ids.get(o.id)!,
          x: o.x + 35,
          y: o.y + 35,
          version: 0,
          order: Date.now() + added.length,
        };
        if (copy.type === 'connector') {
          copy.from = ids.get(copy.from) || copy.from;
          copy.to = ids.get(copy.to) || copy.to;
        }
        if (await put(copy)) added.push(copy.id);
      }
      select(added);
    },
    [put, select],
  );
  const deleteSelected = useCallback(async () => {
    for (const id of useCanvas.getState().selected) await remove(id);
  }, [remove]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,textarea,select,[contenteditable=true],dialog'))
        return;
      const key = e.key.toLowerCase(),
        mod = e.ctrlKey || e.metaKey;
      if (mod && ['z', 'd', 'c', 'v', 'a'].includes(key)) {
        e.preventDefault();
        if (key === 'a') {
          select(useCanvas.getState().objects.map((o) => o.id));
          return;
        }
        if (key === 'c') {
          const s = useCanvas.getState();
          clipboard.current = s.objects.filter((o) => s.selected.includes(o.id));
          notify('Selection copied.');
          return;
        }
        if (!editable) return;
        if (key === 'z') void (e.shiftKey ? redo() : undo());
        if (key === 'd') void duplicate();
        if (key === 'v') void duplicate(clipboard.current);
        return;
      }
      if (key === 'escape') {
        select([]);
        setTool('select');
        setFocus(false);
      }
      if (key === '?' || e.key === '/') {
        setDialog('shortcuts');
        return;
      }
      if (key === 'h') {
        setTool('hand');
        return;
      }
      if (!editable) return;
      if (key === 'delete' || key === 'backspace') {
        e.preventDefault();
        void deleteSelected();
      }
      const found = tools.find((t) => t.key.toLowerCase() === key);
      if (found) setTool(found.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editable, undo, redo, duplicate, deleteSelected, select, setTool, notify]);
  const editText = useCallback((o: CanvasObject) => {
    if (o.type === 'text' || o.type === 'sticky') setEditing(o);
  }, []);
  const onCursor = useCallback(
    (p: { x: number; y: number }) => {
      if (Date.now() - cursorTime.current < 50) return;
      cursorTime.current = Date.now();
      state.socket.current?.emit('cursor', p);
    },
    [state.socket],
  );
  const upload = useCallback(
    async (file: File, x: number, y: number) => {
      if (
        !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
        file.size > 8 * 1024 * 1024
      ) {
        notify('Choose a PNG, JPEG or WebP image under 8 MB.');
        return;
      }
      if (isDemo) {
        notify('Image uploads require a signed-in board. Other drawing tools work in this demo.');
        return;
      }
      try {
        const data = new FormData();
        data.append('file', file);
        const { src } = await api<{ src: string }>('/uploads', { method: 'POST', body: data });
        await put({
          id: crypto.randomUUID(),
          type: 'image',
          src,
          x,
          y,
          width: 320,
          height: 240,
          rotation: 0,
          style: { ...defaultStyle, stroke: 'transparent' },
          version: 0,
          order: Date.now(),
        });
        setTool('select');
      } catch (e) {
        notify((e as Error).message);
      }
    },
    [isDemo, notify, put, setTool],
  );
  async function updateStyle(patch: Partial<Style>) {
    setStyle((s) => ({ ...s, ...patch }));
    for (const id of selected) {
      const o = useCanvas.getState().objects.find((o) => o.id === id);
      if (o) await put({ ...o, style: { ...o.style, ...patch } });
    }
  }
  function zoom(factor: number) {
    const scale = Math.min(4, Math.max(0.1, view.scale * factor));
    setView({
      scale,
      x: innerWidth / 2 - ((innerWidth / 2 - view.x) * scale) / view.scale,
      y: innerHeight / 2 - ((innerHeight / 2 - view.y) * scale) / view.scale,
    });
  }
  async function exportPng() {
    const stage = stageRef.current;
    if (!stage) return;
    setExporting(true);
    try {
      const transformer = stage.findOne('Transformer');
      const visible = transformer?.visible();
      transformer?.hide();
      stage.find('.export-ui').forEach((node) => node.hide());
      const layers = stage.getLayers();
      layers[1]?.hide();
      const content = layers[0].getClientRect();
      const ratio = Math.min(2, 8000 / Math.max(content.width, content.height, 1));
      const image = stage.toCanvas({
        x: content.x - 30,
        y: content.y - 30,
        width: Math.max(100, content.width + 60),
        height: Math.max(100, content.height + 60),
        pixelRatio: ratio,
      });
      const context = image.getContext('2d');
      if (context) {
        context.globalCompositeOperation = 'destination-over';
        context.fillStyle = getComputedStyle(stage.container().parentElement!).backgroundColor;
        context.fillRect(0, 0, image.width, image.height);
      }
      const url = image.toDataURL('image/png');
      if (visible) transformer?.show();
      layers[1]?.show();
      download((board?.title || 'canvas') + '.png', url);
      notify('PNG exported.');
    } catch {
      notify('PNG export failed. Try JSON export, or remove an image that cannot be loaded.');
    } finally {
      stage.findOne('Transformer')?.show();
      stage.getLayers()[1]?.show();
      stage.find('.export-ui').forEach((node) => node.show());
      setExporting(false);
    }
  }
  if (error)
    return (
      <main className="center-state">
        <h1>This canvas is out of reach.</h1>
        <p className="error">{error}</p>
        <Link
          className="btn primary"
          href={/sign in|session/.test(error) ? '/login' : '/workspace'}
        >
          {/sign in|session/.test(error) ? 'Sign in' : 'Back to workspace'}
        </Link>
      </main>
    );
  if (!board)
    return (
      <main className="center-state">
        <div className="skeleton" style={{ width: 300, height: 50 }} />
        <p className="muted">Opening your creative space…</p>
      </main>
    );
  return (
    <main className="editor">
      <ThemeInit />
      <CanvasSurface
        stageRef={stageRef}
        view={view}
        setView={setView}
        editable={editable}
        style={style}
        shape={shape}
        routing={routing}
        background={board.background || { color: 'auto', pattern: 'dots' }}
        put={put}
        remove={remove}
        editText={editText}
        onCursor={onCursor}
        onUpload={upload}
      />
      {!focus && (
        <>
          <header className="board-top-left floating">
            <Link
              className="icon-btn"
              href={isDemo ? '/' : '/workspace'}
              aria-label="Back to workspace"
            >
              <ArrowLeft size={19} />
            </Link>
            <div className="board-title">
              <input
                aria-label="Board name"
                value={title}
                disabled={!editable}
                maxLength={120}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={async () => {
                  if (!title.trim()) {
                    setTitle(board.title);
                    return;
                  }
                  if (title === board.title) return;
                  if (isDemo) {
                    setBoard({ ...board, title });
                    return;
                  }
                  try {
                    await api('/boards/' + id, {
                      method: 'PATCH',
                      body: JSON.stringify({ title }),
                    });
                    setBoard({ ...board, title });
                  } catch (e) {
                    notify((e as Error).message);
                    setTitle(board.title);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                }}
              />
              <span
                className={
                  'save-status ' +
                  (status === 'Unable to save' || status === 'Disconnected' ? 'save-error' : '')
                }
              >
                {status}
                {!connected && <button onClick={state.retry}>Reconnect</button>}
              </span>
            </div>
            <details className="context-menu">
              <summary aria-label="Board options">
                <MoreHorizontal size={20} />
              </summary>
              <div>
                <button onClick={() => setDialog('export')}>
                  <Download size={15} /> Export board
                </button>
                {editable && (
                  <>
                    <button onClick={() => setDialog('background')}>Canvas background</button>
                    <button onClick={() => setDialog('templates')}>Insert template</button>
                    <button onClick={() => setDialog('clear')} className="danger">
                      Clear canvas
                    </button>
                  </>
                )}
                <button onClick={() => setDialog('shortcuts')}>Keyboard shortcuts</button>
                <button
                  onClick={() =>
                    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark')
                  }
                >
                  <Sun size={15} /> Toggle theme
                </button>
              </div>
            </details>
          </header>
          <div className="board-top-right">
            <div className="presence-avatars">
              {presence.map((p) => (
                <span
                  className="avatar"
                  style={{ background: p.color, color: 'white' }}
                  title={p.name}
                  key={p.id}
                >
                  {p.name.slice(0, 1)}
                </span>
              ))}
            </div>
            {!isDemo && (
              <>
                <button
                  className="icon-btn floating"
                  title="Comments"
                  aria-label="Comments"
                  onClick={() => setComments(!comments)}
                >
                  <MessageSquare size={19} />
                </button>
                <button className="btn accent" onClick={() => setDialog('share')}>
                  <Share2 size={16} />
                  <span>Share</span>
                </button>
              </>
            )}
            {isDemo && (
              <Link href="/register" className="btn accent">
                Save your own ideas
              </Link>
            )}
            <button
              className="icon-btn floating"
              aria-label="Enter focus mode"
              title="Focus mode"
              onClick={() => setFocus(true)}
            >
              <Maximize2 size={18} />
            </button>
          </div>
        </>
      )}
      {focus && (
        <button
          className="focus-exit icon-btn floating"
          onClick={() => setFocus(false)}
          aria-label="Exit focus mode"
        >
          <Minimize2 size={20} />
        </button>
      )}
      {!objects.length && (
        <div className="empty-canvas">
          <span className="mono">A FRESH PERSPECTIVE</span>
          <h1>What’s on your mind?</h1>
          <p>Pick a tool below. Put your first thought out there.</p>
          {editable && (
            <button className="btn" onClick={() => setDialog('templates')}>
              Start with a template
            </button>
          )}
        </div>
      )}
      {!focus && (
        <>
          {(tool === 'shape' || tool === 'pen' || tool === 'sticky' || tool === 'connector') &&
            editable && (
              <div className="tool-options floating">
                {tool === 'connector' && (
                  <select
                    aria-label="Connector style"
                    value={routing}
                    onChange={(e) => setRouting(e.target.value as ConnectorRouting)}
                  >
                    <option value="elbow">Elbow</option>
                    <option value="curved">Curved</option>
                    <option value="straight">Straight</option>
                  </select>
                )}
                {tool === 'shape' && (
                  <select
                    aria-label="Shape"
                    value={shape}
                    onChange={(e) => setShape(e.target.value)}
                  >
                    {['rectangle', 'rounded', 'circle', 'triangle', 'diamond', 'line', 'arrow'].map(
                      (s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ),
                    )}
                  </select>
                )}
                {tool !== 'pen' &&
                  tool !== 'connector' &&
                  palette
                    .slice(0, 4)
                    .map((color) => (
                      <button
                        key={color}
                        title={color}
                        aria-label={'Fill ' + color}
                        className={'swatch ' + (style.fill === color ? 'active' : '')}
                        style={{ background: color }}
                        onClick={() => setStyle((s) => ({ ...s, fill: color }))}
                      />
                    ))}
                <input
                  type="color"
                  title="Stroke color"
                  aria-label="Stroke color"
                  value={style.stroke === 'transparent' ? '#191919' : style.stroke}
                  onChange={(e) => setStyle((s) => ({ ...s, stroke: e.target.value }))}
                />
                <input
                  type="range"
                  title="Stroke width"
                  aria-label="Stroke width"
                  min={1}
                  max={20}
                  value={style.strokeWidth}
                  onChange={(e) => setStyle((s) => ({ ...s, strokeWidth: Number(e.target.value) }))}
                />
              </div>
            )}
          {first && editable && tool === 'select' && (
            <div className="selection-toolbar floating">
              {first.type === 'connector' && (
                <select
                  aria-label="Selected connector style"
                  value={first.routing || 'elbow'}
                  onChange={(e) => {
                    setRouting(e.target.value as ConnectorRouting);
                    void put({ ...first, routing: e.target.value as ConnectorRouting });
                  }}
                >
                  <option value="elbow">Elbow</option>
                  <option value="curved">Curved</option>
                  <option value="straight">Straight</option>
                </select>
              )}
              <label title="Fill / text color">
                <input
                  type="color"
                  aria-label="Selection fill"
                  value={first.style.fill === 'transparent' ? '#FFFFFF' : first.style.fill}
                  onChange={(e) => void updateStyle({ fill: e.target.value })}
                />
              </label>
              <label title="Border color">
                <input
                  type="color"
                  aria-label="Selection border color"
                  value={first.style.stroke === 'transparent' ? '#191919' : first.style.stroke}
                  onChange={(e) => void updateStyle({ stroke: e.target.value })}
                />
              </label>
              <select
                aria-label="Border width"
                value={first.style.strokeWidth}
                onChange={(e) => void updateStyle({ strokeWidth: Number(e.target.value) })}
              >
                {[0, 1, 2, 4, 8, 12].map((v) => (
                  <option key={v} value={v}>
                    {v} px
                  </option>
                ))}
              </select>
              {(first.type === 'sticky' || first.type === 'text') && (
                <>
                  <select
                    aria-label="Font size"
                    value={first.style.fontSize}
                    onChange={(e) => void updateStyle({ fontSize: Number(e.target.value) })}
                  >
                    {[12, 16, 18, 22, 28, 36, 48, 64, 96].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  <button
                    className={'icon-btn ' + (first.style.bold ? 'selected' : '')}
                    aria-label="Bold text"
                    onClick={() => void updateStyle({ bold: !first.style.bold })}
                  >
                    <Bold size={17} />
                  </button>
                  <select
                    aria-label="Text alignment"
                    value={first.style.align}
                    onChange={(e) => void updateStyle({ align: e.target.value as Style['align'] })}
                  >
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                  <button
                    className="icon-btn"
                    title="Edit text"
                    aria-label="Edit text"
                    onClick={() => setEditing(first)}
                  >
                    <Type size={17} />
                  </button>
                </>
              )}
              <input
                className="opacity"
                type="range"
                aria-label="Opacity"
                title="Opacity"
                min={0.1}
                max={1}
                step={0.1}
                value={first.style.opacity}
                onChange={(e) => void updateStyle({ opacity: Number(e.target.value) })}
              />
              <button
                className="icon-btn"
                title="Duplicate"
                aria-label="Duplicate selection"
                onClick={() => void duplicate()}
              >
                <Copy size={17} />
              </button>
              <button
                className="icon-btn"
                title="Bring to front"
                aria-label="Bring to front"
                onClick={() => {
                  for (const o of objects.filter((o) => selected.includes(o.id)))
                    void put({ ...o, order: Math.max(...objects.map((o) => o.order)) + 1 });
                }}
              >
                <BringToFront size={17} />
              </button>
              <button
                className="icon-btn"
                title="Send to back"
                aria-label="Send to back"
                onClick={() => {
                  for (const o of objects.filter((o) => selected.includes(o.id)))
                    void put({ ...o, order: Math.min(...objects.map((o) => o.order)) - 1 });
                }}
              >
                <SendToBack size={17} />
              </button>
              <button
                className="icon-btn"
                title="Delete"
                aria-label="Delete selection"
                onClick={() => void deleteSelected()}
              >
                <Trash2 size={17} />
              </button>
            </div>
          )}
          <motion.div
            className="tool-dock floating"
            initial={reduced ? false : { y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.25 }}
          >
            {tools.map((t) => (
              <button
                key={t.id}
                className={'dock-tool ' + (tool === t.id ? 'active' : '')}
                disabled={
                  (!editable && !['select', 'hand'].includes(t.id)) || (isDemo && t.id === 'image')
                }
                aria-label={t.name}
                title={`${t.name}${t.key ? ' · ' + t.key : ''}`}
                onClick={() => {
                  if (t.id === 'image') fileInput.current?.click();
                  else setTool(t.id);
                }}
              >
                <t.icon size={21} strokeWidth={1.7} />
                <span className="tool-tooltip">
                  {t.name} <kbd>{t.key}</kbd>
                </span>
              </button>
            ))}
            <span className="dock-divider" />
            <button
              className="dock-tool"
              aria-label="Undo"
              title="Undo · Ctrl Z"
              disabled={!editable || !state.canUndo}
              onClick={() => void undo()}
            >
              <Undo2 size={20} />
            </button>
            <button
              className="dock-tool"
              aria-label="Redo"
              title="Redo · Ctrl Shift Z"
              disabled={!editable || !state.canRedo}
              onClick={() => void redo()}
            >
              <Redo2 size={20} />
            </button>
          </motion.div>
          <div className="zoom-controls floating">
            <button className="icon-btn" aria-label="Zoom out" onClick={() => zoom(0.8)}>
              <Minus size={17} />
            </button>
            <button
              className="zoom-label"
              title="Reset zoom"
              onClick={() => setView({ x: 0, y: 0, scale: 1 })}
            >
              {Math.round(view.scale * 100)}%
            </button>
            <button className="icon-btn" aria-label="Zoom in" onClick={() => zoom(1.25)}>
              <Plus size={17} />
            </button>
            <button
              className="icon-btn"
              aria-label="Fit to content"
              title="Fit to content"
              onClick={fit}
            >
              <Scan size={17} />
            </button>
          </div>
          <button
            className="shortcuts-button icon-btn floating"
            aria-label="Keyboard shortcuts"
            onClick={() => setDialog('shortcuts')}
          >
            <Keyboard size={18} />
          </button>
          {board.role === 'viewer' && (
            <div className="view-only floating">View only · explore with the hand tool</div>
          )}
          {isDemo && <div className="demo-label">LOCAL DEMO · CHANGES ARE NOT SAVED</div>}
        </>
      )}
      <input
        ref={fileInput}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file)
            void upload(
              file,
              (innerWidth / 2 - view.x) / view.scale,
              (innerHeight / 2 - view.y) / view.scale,
            );
          e.currentTarget.value = '';
        }}
      />
      {editing && (editing.type === 'text' || editing.type === 'sticky') && (
        <Modal title="Put it into words." onClose={() => setEditing(null)}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const text = String(new FormData(e.currentTarget).get('text'));
              if (await put({ ...editing, text })) setEditing(null);
            }}
          >
            <textarea
              autoFocus
              name="text"
              aria-label="Canvas text"
              defaultValue={editing.text}
              rows={7}
              maxLength={20000}
            />
            <button className="btn primary">Apply text</button>
          </form>
        </Modal>
      )}
      {dialog === 'share' && (
        <ShareDialog board={board} onChange={setBoard} onClose={() => setDialog(null)} />
      )}{' '}
      {dialog === 'export' && (
        <Modal title="Take your ideas with you." onClose={() => setDialog(null)}>
          <p className="muted">Export board content. Collaborators and comments are excluded.</p>
          <div className="export-options">
            <button className="btn primary" disabled={exporting} onClick={() => void exportPng()}>
              <Download size={18} />
              {exporting ? 'Rendering…' : 'Download PNG'}
            </button>
            <button
              className="btn"
              onClick={() => {
                const url = URL.createObjectURL(
                  new Blob(
                    [
                      JSON.stringify(
                        {
                          format: 'collabcanvas',
                          version: 1,
                          title: board.title,
                          background: board.background || { color: 'auto', pattern: 'dots' },
                          objects,
                        },
                        null,
                        2,
                      ),
                    ],
                    { type: 'application/json' },
                  ),
                );
                download(board.title + '.json', url);
                setTimeout(() => URL.revokeObjectURL(url), 1000);
              }}
            >
              Download JSON
            </button>
          </div>
          <p className="small muted">
            PNG includes the canvas color without guide dots or grid lines.
          </p>
        </Modal>
      )}
      {dialog === 'shortcuts' && (
        <Modal title="Stay in your flow." onClose={() => setDialog(null)}>
          <div className="shortcut-grid">
            {[
              ['Select', 'V'],
              ['Pan / hand', 'H'],
              ['Temporary pan', 'Hold Space / middle mouse'],
              ['Connector', 'C'],
              ['Pen', 'P'],
              ['Shapes', 'R'],
              ['Sticky note', 'N'],
              ['Text', 'T'],
              ['Eraser', 'E'],
              ['Delete', 'Delete'],
              ['Undo', '⌘ / Ctrl Z'],
              ['Redo', '⌘ / Ctrl ⇧ Z'],
              ['Duplicate', '⌘ / Ctrl D'],
              ['Copy / paste', '⌘ / Ctrl C / V'],
              ['Select all', '⌘ / Ctrl A'],
              ['Multi-select', 'Shift + click'],
              ['Edit text', 'Double-click'],
              ['Pan', 'Scroll / two-finger swipe'],
              ['Zoom', 'Ctrl / ⌘ + scroll / pinch'],
            ].map(([label, key]) => (
              <div key={label}>
                <span>{label}</span>
                <kbd>{key}</kbd>
              </div>
            ))}
          </div>
        </Modal>
      )}
      {dialog === 'clear' && (
        <Modal title="Make a fresh start?" onClose={() => setDialog(null)}>
          <p>
            This removes all objects from this board. Your own removals can be undone individually.
          </p>
          <div className="dialog-actions">
            <button className="btn" onClick={() => setDialog(null)}>
              Keep my ideas
            </button>
            <button
              className="btn danger"
              onClick={async () => {
                setDialog(null);
                for (const o of useCanvas.getState().objects) await remove(o.id);
              }}
            >
              Clear canvas
            </button>
          </div>
        </Modal>
      )}
      {dialog === 'templates' && (
        <Modal title="Start somewhere interesting." onClose={() => setDialog(null)}>
          <div className="template-picker">
            {templates.map((t) => (
              <button
                key={t.id}
                style={{ background: t.color }}
                onClick={async () => {
                  setDialog(null);
                  for (const o of makeTemplate(t.id, () => crypto.randomUUID()))
                    await put({ ...o, order: Date.now() + o.order });
                  fit();
                }}
              >
                <strong>{t.name}</strong>
                <p>{t.description}</p>
              </button>
            ))}
          </div>
        </Modal>
      )}
      {dialog === 'background' && editable && (
        <BackgroundDialog
          background={board.background || { color: 'auto', pattern: 'dots' }}
          onClose={() => setDialog(null)}
          onSave={async (background) => {
            if (!isDemo)
              await api('/boards/' + id, { method: 'PATCH', body: JSON.stringify({ background }) });
            setBoard((current) => (current ? { ...current, background } : current));
            notify(isDemo ? 'Background applied to this demo.' : 'Canvas background saved.');
          }}
        />
      )}
      {comments && !isDemo && (
        <CommentsPanel
          boardId={id}
          userId={user?._id}
          owner={board.role === 'owner'}
          editable={editable}
          socket={state.socket.current}
          position={{
            x: (innerWidth / 2 - view.x) / view.scale,
            y: (innerHeight / 2 - view.y) / view.scale,
          }}
          onFocus={(p) =>
            setView({
              ...view,
              x: innerWidth / 2 - p.x * view.scale,
              y: innerHeight / 2 - p.y * view.scale,
            })
          }
          onClose={() => setComments(false)}
        />
      )}
      <Toast />
    </main>
  );
}
