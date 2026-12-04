import mongoose from 'mongoose';
import { Board, Favorite } from '../models/index.js';
import type { Role } from '../../types/canvas.js';
import { fail } from '../lib/http.js';
type BoardDoc = InstanceType<typeof Board>;
export function roleOf(board: BoardDoc, userId: string): Role | null {
  if (String(board.owner) === userId) return 'owner';
  const collab = board.collaborators.find((c) => String(c.user) === userId);
  return (collab?.role as Role) || (board.visibility === 'link' ? (board.linkRole as Role) : null);
}
export async function access(id: string, userId: string, write = false, owner = false) {
  if (!mongoose.isValidObjectId(id)) return fail(404, 'Board not found.');
  const board = await Board.findById(id);
  if (!board) return fail(404, 'Board not found.');
  const role = roleOf(board, userId);
  if (!role) return fail(403, 'This board is private. Ask its owner for an invitation.');
  if ((write && role === 'viewer') || (owner && role !== 'owner'))
    return fail(403, 'You do not have permission to make this change.');
  return { board, role };
}
export async function serialize(board: BoardDoc, userId: string) {
  const role = roleOf(board, userId);
  await board.populate('collaborators.user', 'name email avatar theme');
  return {
    ...board.toObject(),
    role,
    favorite: !!(await Favorite.exists({ userId, boardId: board.id })),
  };
}
