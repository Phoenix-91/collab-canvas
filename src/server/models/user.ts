import mongoose, { Schema } from 'mongoose';
const options = { timestamps: true } as const;
const userSchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true, select: false },
    sessionVersion: { type: Number, default: 0 },
    avatar: { type: String, default: '' },
    theme: { type: String, enum: ['light', 'dark', 'system'], default: 'system' },
  },
  options,
);
export const User = mongoose.model('User', userSchema);
