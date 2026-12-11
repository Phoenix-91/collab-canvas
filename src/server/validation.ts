import { z } from 'zod';
const coordinate = z.number().finite().min(-1000000).max(1000000);
const color = z.string().regex(/^(#[0-9a-fA-F]{6}|transparent)$/);
export const backgroundSchema = z.object({
  color: z.string().regex(/^(#[0-9a-fA-F]{6}|auto)$/),
  pattern: z.enum(['dots', 'grid', 'none']),
});
const base = {
  id: z.string().uuid(),
  x: coordinate,
  y: coordinate,
  width: z.number().positive().max(50000),
  height: z.number().positive().max(50000),
  rotation: z.number().finite(),
  version: z.number().int().nonnegative(),
  order: z.number().finite(),
  style: z.object({
    fill: color,
    stroke: color,
    strokeWidth: z.number().min(0).max(100),
    opacity: z.number().min(0).max(1),
    fontSize: z.number().min(8).max(500),
    bold: z.boolean(),
    align: z.enum(['left', 'center', 'right']),
  }),
};
export const objectSchema = z.discriminatedUnion('type', [
  z.object({ ...base, type: z.literal('sticky'), text: z.string().max(20000) }),
  z.object({ ...base, type: z.literal('text'), text: z.string().max(20000) }),
  z.object({
    ...base,
    type: z.literal('shape'),
    shape: z.enum(['rectangle', 'rounded', 'circle', 'triangle', 'diamond']),
  }),
  z.object({ ...base, type: z.literal('line'), points: z.array(coordinate).min(4).max(40000) }),
  z.object({ ...base, type: z.literal('arrow'), points: z.array(coordinate).min(4).max(40000) }),
  z.object({ ...base, type: z.literal('pen'), points: z.array(coordinate).min(4).max(40000) }),
  z.object({
    ...base,
    type: z.literal('image'),
    src: z.string().regex(/^\/uploads\/[a-f0-9-]+\.(png|jpg|webp)$/),
  }),
  z.object({
    ...base,
    type: z.literal('connector'),
    from: z.string().uuid(),
    to: z.string().uuid(),
    routing: z.enum(['elbow', 'curved', 'straight']).optional(),
  }),
]);
export const operationSchema = z.object({
  opId: z.string().uuid(),
  kind: z.enum(['put', 'delete']),
  id: z.string().uuid(),
  baseVersion: z.number().int().nonnegative(),
  object: objectSchema.optional(),
});
export const passwordSchema = z
  .string()
  .min(8)
  .max(72)
  .refine(
    (value) => Buffer.byteLength(value, 'utf8') <= 72,
    'Password must be at most 72 UTF-8 bytes.',
  );
export const credentials = z.object({
  email: z
    .string()
    .email()
    .max(254)
    .transform((s) => s.toLowerCase().trim()),
  password: passwordSchema,
});
export const position = z.object({ x: coordinate, y: coordinate });
