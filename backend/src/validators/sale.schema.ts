import { z } from 'zod';

export const createSaleSchema = z
  .object({
    branchId: z.string().uuid().nullish(),
    items: z
      .array(
        z.object({
          variantId: z.string().uuid(),
          quantity: z.number().int().positive(),
        })
      )
      .min(1),
  })
  .superRefine((data, context) => {
    const variantIds = new Set<string>();
    for (const [index, item] of data.items.entries()) {
      if (variantIds.has(item.variantId)) {
        context.addIssue({
          code: 'custom',
          path: ['items', index, 'variantId'],
          message: 'Duplicate variants are not allowed',
        });
      }
      variantIds.add(item.variantId);
    }
  });
