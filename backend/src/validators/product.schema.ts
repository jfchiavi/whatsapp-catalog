import { z } from 'zod';
import { imageUrlSchema } from './image-url.schema';

const expirationDateSchema = z.preprocess((value) => {
  if (typeof value === 'string' && value.trim()) {
    const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? `${value}T00:00:00.000Z`
      : value;
    return new Date(normalized);
  }
  return value;
}, z.date());

export const createProductSchema = z.object({
  name: z.string().min(2),
  imageUrl: imageUrlSchema.nullable().optional(),
  batch: z.string().optional(),
  expirationDate: expirationDateSchema.optional(),
  baseAttributes: z.record(z.string(), z.unknown()).default({}),
  active: z.boolean().optional().default(true),
});

export const updateProductSchema = z.object({
  name: z.string().min(2).optional(),
  imageUrl: imageUrlSchema.nullable().optional(),
  batch: z.string().optional(),
  expirationDate: expirationDateSchema.optional(),
  baseAttributes: z.record(z.string(), z.unknown()).optional(),
  active: z.boolean().optional(),
});
