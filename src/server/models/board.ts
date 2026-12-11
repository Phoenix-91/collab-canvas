import mongoose, { Schema } from 'mongoose';
const options = { timestamps: true } as const;
const boardSchema = new Schema(
  {
    title: { type: String, required: true, maxlength: 120 },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    collaborators: [
      {
        user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        role: { type: String, enum: ['editor', 'viewer'], required: true },
      },
    ],
    objects: { type: [Schema.Types.Mixed], default: [] },
    thumbnail: { type: String, default: '' },
    background: {
      color: { type: String, default: 'auto' },
      pattern: { type: String, enum: ['dots', 'grid', 'none'], default: 'dots' },
    },
    visibility: { type: String, enum: ['private', 'link'], default: 'private' },
    linkRole: { type: String, enum: ['editor', 'viewer'], default: 'viewer' },
  },
  options,
);
boardSchema.index({ 'collaborators.user': 1, updatedAt: -1 });
boardSchema.index({ owner: 1, updatedAt: -1 });
export const Board = mongoose.model('Board', boardSchema);
