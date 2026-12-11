export type Role = 'owner' | 'editor' | 'viewer';
export type ConnectorRouting = 'elbow' | 'curved' | 'straight';
export type CanvasBackground = { color: string; pattern: 'dots' | 'grid' | 'none' };
export type Style = {
  fill: string;
  stroke: string;
  strokeWidth: number;
  opacity: number;
  fontSize: number;
  bold: boolean;
  align: 'left' | 'center' | 'right';
};
type Base = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  style: Style;
  version: number;
  order: number;
};
export type CanvasObject = Base &
  (
    | { type: 'sticky' | 'text'; text: string }
    | { type: 'shape'; shape: 'rectangle' | 'rounded' | 'circle' | 'triangle' | 'diamond' }
    | { type: 'line' | 'arrow' | 'pen'; points: number[] }
    | { type: 'image'; src: string }
    | { type: 'connector'; from: string; to: string; routing?: ConnectorRouting }
  );
export type User = {
  _id: string;
  name: string;
  email: string;
  avatar: string;
  theme: 'light' | 'dark' | 'system';
};
export type Board = {
  _id: string;
  title: string;
  owner: string;
  collaborators: { user: User; role: 'editor' | 'viewer' }[];
  objects: CanvasObject[];
  thumbnail: string;
  background?: CanvasBackground;
  visibility: 'private' | 'link';
  linkRole: 'editor' | 'viewer';
  updatedAt: string;
  role: Role;
  favorite: boolean;
};
export type Operation = {
  opId: string;
  kind: 'put' | 'delete';
  id: string;
  baseVersion: number;
  object?: CanvasObject;
};
export type OpResult = { ok: boolean; object?: CanvasObject; deleted?: string; error?: string };
export type Presence = { id: string; name: string; color: string; x?: number; y?: number };
export type Comment = {
  _id: string;
  boardId: string;
  userId: User;
  position: { x: number; y: number };
  content: string;
  replies: { userId: User; content: string; createdAt: string }[];
  resolved: boolean;
  createdAt: string;
};
export const defaultStyle: Style = {
  fill: '#DDF4B5',
  stroke: '#191919',
  strokeWidth: 1,
  opacity: 1,
  fontSize: 22,
  bold: false,
  align: 'left',
};
