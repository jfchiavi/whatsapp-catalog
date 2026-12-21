import { z } from 'zod';
import { imageUrlSchema } from './image-url.schema';

export const createVariantSchema = z.object({
  productId: z.string().min(1),
  sku: z.string().min(3),
  imageUrl: imageUrlSchema.nullable().optional(),
  price: z.number().positive(),
  cost: z.number().nonnegative(),
  codigoProductoSin: z.string().min(1).max(32).nullish(),
  taxMetadata: z.record(z.string(), z.unknown()).nullish(),
  attributes: z.record(z.string(), z.unknown()).default({}),
});

export const updateVariantSchema = z.object({
  sku: z.string().min(3).optional(),
  imageUrl: imageUrlSchema.nullable().optional(),
  price: z.number().positive().optional(),
  cost: z.number().nonnegative().optional(),
  codigoProductoSin: z.string().min(1).max(32).nullish(),
  taxMetadata: z.record(z.string(), z.unknown()).nullish(),
  attributes: z.record(z.string(), z.unknown()).optional(),
});
