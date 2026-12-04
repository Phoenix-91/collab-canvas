import mongoose, { Schema } from 'mongoose';
const options = { timestamps: true } as const;
const favoriteSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    boardId: { type: Schema.Types.ObjectId, ref: 'Board', required: true },
  },
  options,
);
favoriteSchema.index({ userId: 1, boardId: 1 }, { unique: true });
export const Favorite = mongoose.model('Favorite', favoriteSchema);
