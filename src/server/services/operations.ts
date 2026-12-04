import { Board } from '../models/index.js';
import { operationSchema } from '../validation.js';
import { access } from './boards.js';
import { fail } from '../lib/http.js';
import type { CanvasObject, Operation, OpResult } from '../../types/canvas.js';
// Conditional Mongo updates provide compare-and-swap without a replica-set transaction.
export async function operate(boardId: string, userId: string, raw: unknown): Promise<OpResult> {
  const op: Operation = operationSchema.parse(raw);
  await access(boardId, userId, true);
  if (op.object && op.object.id !== op.id) return fail(400, 'Object ID mismatch.');
  let result;
  if (op.kind === 'delete') {
    result = await Board.updateOne(
      { _id: boardId, objects: { $elemMatch: { id: op.id, version: op.baseVersion } } },
      { $pull: { objects: { id: op.id } }, $set: { updatedAt: new Date() } },
    );
  } else {
    if (!op.object) return fail(400, 'Object is required.');
    const object = { ...op.object, version: op.baseVersion + 1 };
    if (op.baseVersion === 0)
      result = await Board.updateOne(
        { _id: boardId, 'objects.id': { $ne: op.id }, 'objects.4999': { $exists: false } },
        { $push: { objects: object }, $set: { updatedAt: new Date() } },
      );
    else
      result = await Board.updateOne(
        { _id: boardId, objects: { $elemMatch: { id: op.id, version: op.baseVersion } } },
        { $set: { 'objects.$': object, updatedAt: new Date() } },
      );
    if (result.modifiedCount) return { ok: true, object };
  }
  if (result?.modifiedCount) return { ok: true, deleted: op.id };
  const latest = await Board.findById(boardId);
  const object = latest?.objects.find((o) => o.id === op.id) as CanvasObject | undefined;
  return {
    ok: false,
    error: 'This object changed elsewhere. The latest saved version has been restored.',
    object,
    deleted: object ? undefined : op.id,
  };
}
