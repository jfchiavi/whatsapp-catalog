import { z } from 'zod';

const optionalSearchSchema = z
  .string()
  .trim()
  .max(120)
  .optional()
  .transform((value) => value || undefined);

const optionalCountrySchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .optional()
  .transform((value) => value || undefined);

export const marketplaceSortSchema = z.enum(['newest', 'price_asc', 'price_desc']);

export type MarketplaceSort = z.infer<typeof marketplaceSortSchema>;

export const marketplaceProductQuerySchema = z.object({
  search: optionalSearchSchema,
  q: optionalSearchSchema,
  country: optionalCountrySchema,
  tenantSlug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, 'Invalid tenant slug')
    .max(100)
    .optional()
    .transform((value) => value || undefined),
  sort: marketplaceSortSchema.default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const marketplaceTenantQuerySchema = z.object({
  country: optionalCountrySchema,
});

export type MarketplaceProductQuery = z.infer<typeof marketplaceProductQuerySchema>;
export type MarketplaceTenantQuery = z.infer<typeof marketplaceTenantQuerySchema>;
