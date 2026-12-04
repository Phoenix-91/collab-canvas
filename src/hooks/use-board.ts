'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import type { Board, CanvasObject, Operation, OpResult, User, Presence } from '@/types/canvas';
import { api, SERVER } from '@/lib/api';
import { useCanvas } from '@/store/canvas-store';
import { makeTemplate } from '@/lib/templates';
import { useNotice } from '@/components/ui';
type History = { before?: CanvasObject; after?: CanvasObject; version: number; id: string };
export function useBoard(id: string) {
  const [board, setBoard] = useState<Board | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(id === 'demo');
  const [historyTick, setHistoryTick] = useState(0);
  const socket = useRef<Socket | null>(null);
  const history = useRef<History[]>([]);
  const future = useRef<History[]>([]);
  const pending = useRef(0);
  const session = useRef(0);
  const notify = useNotice((s) => s.notify);
  const isDemo = id === 'demo';
  const boardRef = useRef(board);
  boardRef.current = board;
  const reload = useCallback(async () => {
    const currentSession = session.current;
    const b = await api<Board>('/boards/' + id);
    if (currentSession === session.current) {
      setBoard(b);
      useCanvas.getState().setObjects(b.objects);
    }
    return b;
  }, [id]);
  useEffect(() => {
    let active = true;
    session.current++;
    setBoard(null);
    setUser(null);
    setError('');
    setConnected(isDemo);
    pending.current = 0;
    useCanvas.setState({
      objects: [],
      selected: [],
      tool: 'select',
      presence: [],
      status: isDemo ? 'Demo · not saved' : 'Connecting…',
    });
    history.current = [];
    future.current = [];
    if (isDemo) {
      const b: Board = {
        _id: 'demo',
        title: 'A little room to think',
        owner: 'demo',
        collaborators: [],
        objects: makeTemplate('brainstorm', () => crypto.randomUUID()).map((o) => ({
          ...o,
          version: 1,
        })),
        thumbnail: '',
        visibility: 'private',
        linkRole: 'viewer',
        updatedAt: new Date().toISOString(),
        role: 'owner',
        favorite: false,
      };
      setBoard(b);
      useCanvas.getState().setObjects(b.objects);
      setConnected(true);
      return () => {
        session.current++;
      };
    }
    const s = io(SERVER, { withCredentials: true, autoConnect: false, reconnection: true });
    socket.current = s;
    async function join() {
      try {
        await reload();
        if (!active) return;
        s.emit('board:join', id, (result: { ok: boolean; error?: string }) => {
          if (!active) return;
          if (result.ok) {
            setError('');
            setConnected(true);
            useCanvas.getState().setStatus('All changes saved');
          } else {
            setError(result.error || 'Unable to open board.');
            setConnected(false);
          }
        });
      } catch (e) {
        if (active) setError((e as Error).message);
      }
    }
    s.on('connect', () => void join());
    s.on('disconnect', () => {
      setConnected(false);
      useCanvas.getState().setStatus('Disconnected');
    });
    s.on('connect_error', () => {
      setConnected(false);
      useCanvas.getState().setStatus('Disconnected');
    });
    s.on('object:changed', (result: OpResult) => useCanvas.getState().apply(result));
    s.on('presence', (p: Presence[]) => useCanvas.getState().setPresence(p));
    s.on('cursor', (p: Presence) => useCanvas.getState().cursor(p));
    s.on('board:meta', (meta: Partial<Board>) => setBoard((b) => (b ? { ...b, ...meta } : b)));
    s.on(
      'board:permissions',
      () =>
        void reload().catch((e) => {
          if (active) setError(e.message);
        }),
    );
    s.on('board:revoked', () => {
      setConnected(false);
      setError('Your access to this board has been removed.');
    });
    s.on('board:removed', () => {
      setConnected(false);
      setError('This board has been deleted.');
    });
    void api<User>('/auth/me')
      .then((u) => {
        if (active) {
          setUser(u);
          s.connect();
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (pending.current) {
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      active = false;
      session.current++;
      s.disconnect();
      socket.current = null;
      window.removeEventListener('beforeunload', beforeUnload);
    };
  }, [id, isDemo, reload]);
  const send = useCallback(
    async (
      object: CanvasObject | undefined,
      objectId: string,
      version: number,
    ): Promise<OpResult> => {
      if (boardRef.current?.role === 'viewer')
        return { ok: false, error: 'This board is view only.' };
      const op: Operation = {
        opId: crypto.randomUUID(),
        kind: object ? 'put' : 'delete',
        id: objectId,
        baseVersion: version,
        object,
      };
      if (isDemo) {
        const result: OpResult = object
          ? { ok: true, object: { ...object, version: version + 1 } }
          : { ok: true, deleted: objectId };
        useCanvas.getState().apply(result);
        return result;
      }
      if (!socket.current?.connected) {
        notify('Disconnected. Reconnect before editing.');
        return { ok: false };
      }
      pending.current++;
      const currentSession = session.current;
      useCanvas.getState().setStatus('Saving…');
      const result = await new Promise<OpResult>((resolve) =>
        socket
          .current!.timeout(10000)
          .emit('object:op', op, (error: Error | null, value: OpResult) =>
            resolve(
              error
                ? {
                    ok: false,
                    error: 'Save not confirmed. Reconnect to retrieve the latest saved board.',
                  }
                : value,
            ),
          ),
      );
      if (currentSession !== session.current) return { ok: false };
      pending.current--;
      useCanvas.getState().apply(result);
      if (!result.ok) {
        useCanvas.getState().setStatus('Unable to save');
        notify(result.error || 'Unable to save.');
      } else if (!pending.current) useCanvas.getState().setStatus('All changes saved');
      return result;
    },
    [isDemo, notify],
  );
  const put = useCallback(
    async (object: CanvasObject) => {
      const before = useCanvas.getState().objects.find((o) => o.id === object.id);
      const result = await send(object, object.id, object.version);
      if (result.ok) {
        history.current.push({
          before,
          after: result.object,
          id: object.id,
          version: result.object!.version,
        });
        future.current = [];
        setHistoryTick((t) => t + 1);
      }
      return result.ok;
    },
    [send],
  );
  const remove = useCallback(
    async (id: string) => {
      const before = useCanvas.getState().objects.find((o) => o.id === id);
      if (!before) return;
      const result = await send(undefined, id, before.version);
      if (result.ok) {
        history.current.push({ before, id, version: 0 });
        future.current = [];
        setHistoryTick((t) => t + 1);
      }
    },
    [send],
  );
  const undo = useCallback(async () => {
    const h = history.current.at(-1);
    if (!h) return;
    const current = useCanvas.getState().objects.find((o) => o.id === h.id);
    if ((current?.version || 0) !== h.version) {
      notify('This object changed since your edit. Undo will not overwrite someone else’s work.');
      return;
    }
    const result = await send(
      h.before ? { ...h.before, version: h.version } : undefined,
      h.id,
      h.version,
    );
    if (result.ok) {
      history.current.pop();
      future.current.push({ ...h, version: result.object?.version || 0 });
      setHistoryTick((t) => t + 1);
    }
  }, [notify, send]);
  const redo = useCallback(async () => {
    const h = future.current.at(-1);
    if (!h) return;
    const current = useCanvas.getState().objects.find((o) => o.id === h.id);
    if ((current?.version || 0) !== h.version) {
      notify('This object changed elsewhere. Redo has been paused.');
      return;
    }
    const result = await send(
      h.after ? { ...h.after, version: h.version } : undefined,
      h.id,
      h.version,
    );
    if (result.ok) {
      future.current.pop();
      history.current.push({ ...h, version: result.object?.version || 0 });
      setHistoryTick((t) => t + 1);
    }
  }, [notify, send]);
  const retry = useCallback(() => {
    socket.current?.disconnect().connect();
  }, []);
  return {
    board,
    setBoard,
    user,
    error,
    connected,
    isDemo,
    put,
    remove,
    undo,
    redo,
    canUndo: historyTick >= 0 && history.current.length > 0,
    canRedo: historyTick >= 0 && future.current.length > 0,
    socket,
    retry,
    reload,
  };
}
