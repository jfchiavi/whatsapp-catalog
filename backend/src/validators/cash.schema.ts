import { z } from 'zod';

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Invalid calendar date');

const optional = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((value) => (value === '' || value === undefined ? undefined : value), schema.optional());

const currencySchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z]{3}$/, 'Currency must use ISO 4217 format')
  .transform((value) => value.toUpperCase());

export const cashQuerySchema = z
  .object({
    from: optional(isoDateSchema),
    to: optional(isoDateSchema),
    branchId: optional(z.string().uuid()),
    method: optional(z.enum(['CASH', 'TRANSFER', 'CARD', 'QR_GATEWAY', 'OTHER'])),
    currencyCode: optional(currencySchema),
    page: optional(z.coerce.number().int().min(1)),
    pageSize: optional(z.coerce.number().int().min(1).max(100)),
  })
  .refine(
    ({ from, to }) => !from || !to || new Date(`${from}T00:00:00.000Z`) <= new Date(`${to}T23:59:59.999Z`),
    { message: 'Invalid date range: to must be on or after from', path: ['to'] }
  );

export const cashExportQuerySchema = z
  .object({
    from: optional(isoDateSchema),
    to: optional(isoDateSchema),
    branchId: optional(z.string().uuid()),
    method: optional(z.enum(['CASH', 'TRANSFER', 'CARD', 'QR_GATEWAY', 'OTHER'])),
    currencyCode: optional(currencySchema),
  })
  .refine(
    ({ from, to }) => !from || !to || new Date(`${from}T00:00:00.000Z`) <= new Date(`${to}T23:59:59.999Z`),
    { message: 'Invalid date range: to must be on or after from', path: ['to'] }
  );

export const cashDateRange = (from?: string, to?: string) => ({
  from: from ? new Date(`${from}T00:00:00.000Z`) : undefined,
  to: to ? new Date(`${to}T23:59:59.999Z`) : undefined,
});
