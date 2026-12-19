import { z } from 'zod';

const parseBoundary = (value: string, endOfDay: boolean) => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`);
  }
  return new Date(value);
};

export const reportQuerySchema = z
  .object({
    from: z.string().min(1),
    to: z.string().min(1),
  })
  .transform(({ from, to }) => ({
    from: parseBoundary(from, false),
    to: parseBoundary(to, true),
  }))
  .refine(
    ({ from, to }) =>
      !Number.isNaN(from.getTime()) &&
      !Number.isNaN(to.getTime()) &&
      to.getTime() >= from.getTime(),
    {
      message: 'Invalid date range: to must be on or after from',
      path: ['to'],
    }
  );
