import { z } from 'zod';
import { Role } from '@prisma/client';

export const createUserSchema = z.object({
  name: z.string().trim().min(2),
  email: z.email(),
  password: z.string().min(6),
  role: z.enum(Role),
  branchId: z.string().uuid().optional(),
  active: z.boolean().optional().default(true),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).optional(),
  email: z.email().optional(),
  password: z.string().min(6).optional(),
  role: z.enum(Role).optional(),
  branchId: z.string().uuid().nullable().optional(),
  active: z.boolean().optional(),
});

export const userQuerySchema = z.object({
  role: z.enum(Role).optional(),
  branchId: z.string().uuid().optional(),
  search: z.string().trim().min(1).max(120).optional(),
  active: z
    .union([z.literal('true'), z.literal('false')])
    .optional()
    .transform((value) =>
      value === undefined ? undefined : value === 'true'
    ),
});
