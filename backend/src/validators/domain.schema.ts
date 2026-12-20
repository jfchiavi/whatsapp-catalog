import { z } from 'zod';
import { normalizeTenantDomain } from '@/lib/domain';

export const normalizedDomainSchema = z.preprocess(
  (value) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    if (!trimmed) return null;
    return normalizeTenantDomain(trimmed) ?? trimmed.toLowerCase();
  },
  z.union([
    z.null(),
    z
      .string()
      .min(1)
      .max(253)
      .refine((value) => normalizeTenantDomain(value) !== null, {
        message: 'Invalid domain name',
      }),
  ])
);

export const tenantHostResolveSchema = z.object({
  host: z.string().trim().min(1).max(255),
});
