import type { Prisma } from '@prisma/client';

export const publicVariantSelect = {
  id: true,
  productId: true,
  tenantId: true,
  sku: true,
  price: true,
  attributes: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.VariantSelect;
