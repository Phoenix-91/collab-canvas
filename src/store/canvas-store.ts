'use client';
import { create } from 'zustand';
import type { CanvasObject, OpResult, Presence } from '@/types/canvas';
export type Tool =
  | 'select'
  | 'hand'
  | 'pen'
  | 'shape'
  | 'sticky'
  | 'text'
  | 'connector'
  | 'image'
  | 'eraser';
type Store = {
  objects: CanvasObject[];
  selected: string[];
  tool: Tool;
  presence: Presence[];
  status: string;
  setObjects: (objects: CanvasObject[]) => void;
  select: (ids: string[]) => void;
  setTool: (tool: Tool) => void;
  setPresence: (presence: Presence[]) => void;
  cursor: (p: Presence) => void;
  setStatus: (status: string) => void;
  apply: (result: OpResult) => void;
};
export const useCanvas = create<Store>((set) => ({
  objects: [],
  selected: [],
  tool: 'select',
  presence: [],
  status: 'Connecting…',
  setObjects: (objects) => set({ objects }),
  select: (selected) => set({ selected }),
  setTool: (tool) => set({ tool }),
  setPresence: (presence) => set({ presence }),
  cursor: (p) =>
    set((s) => ({ presence: s.presence.map((v) => (v.id === p.id ? { ...v, ...p } : v)) })),
  setStatus: (status) => set({ status }),
  apply: (result) =>
    set((s) => ({
      objects: result.object
        ? s.objects.some((o) => o.id === result.object!.id)
          ? s.objects.map((o) =>
              o.id === result.object!.id && o.version <= result.object!.version
                ? result.object!
                : o,
            )
          : [...s.objects, result.object]
        : result.deleted
          ? s.objects.filter((o) => o.id !== result.deleted)
          : s.objects,
      selected: result.deleted ? s.selected.filter((id) => id !== result.deleted) : s.selected,
    })),
}));
