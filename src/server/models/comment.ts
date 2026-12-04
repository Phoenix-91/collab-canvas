import mongoose, { Schema } from 'mongoose';
const options = { timestamps: true } as const;
const commentSchema = new Schema(
  {
    boardId: { type: Schema.Types.ObjectId, ref: 'Board', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    position: { x: { type: Number, required: true }, y: { type: Number, required: true } },
    content: { type: String, required: true, maxlength: 3000 },
    replies: [
      {
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        content: { type: String, required: true, maxlength: 3000 },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    resolved: { type: Boolean, default: false },
  },
  options,
);
export const Comment = mongoose.model('Comment', commentSchema);
