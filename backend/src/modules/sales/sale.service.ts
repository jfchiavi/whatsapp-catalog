import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import { roundMoney } from '@/lib/money';
import { getEffectiveTenantContext } from '@/modules/countries/country.service';

export type SaleItemInput = {
  variantId: string;
  quantity: number;
};

type SaleTransactionInput = {
  userId: string;
  branchId: string;
  tenantId: string;
  currencyCode: string;
  items: SaleItemInput[];
};

const saleInclude = {
  branch: true,
  user: { select: { id: true, name: true, email: true, role: true } },
  items: {
    include: {
      variant: {
        include: {
          product: true,
        },
      },
    },
  },
} satisfies Prisma.SaleInclude;

export async function getSales(tenantId: string, branchId?: string) {
  return prisma.sale.findMany({
    where: {
      tenantId,
      branchId,
    },
    orderBy: {
      createdAt: 'desc',
    },
    include: saleInclude,
  });
}

export const createSaleInTransaction = async (
  tx: Prisma.TransactionClient,
  { userId, branchId, tenantId, currencyCode, items }: SaleTransactionInput
) => {
  let total = 0;
  const itemData: { variantId: string; quantity: number; price: number }[] = [];

  const branch = await tx.branch.findFirst({
    where: { id: branchId, tenantId, active: true },
  });

  if (!branch) {
    throw new AppError('Branch not found or inactive', 404, 'BRANCH_NOT_FOUND');
  }

  for (const item of items) {
    const variant = await tx.variant.findFirst({
      where: { id: item.variantId, tenantId },
      include: { product: true },
    });

    if (!variant || !variant.product.active) {
      throw new AppError('Variant not found or inactive', 400, 'VARIANT_NOT_AVAILABLE');
    }

    const stockUpdate = await tx.stock.updateMany({
      where: {
        tenantId,
        variantId: item.variantId,
        branchId,
        quantity: { gte: item.quantity },
      },
      data: { quantity: { decrement: item.quantity } },
    });

    if (stockUpdate.count === 0) {
      throw new AppError(
        `Insufficient stock for variant ${variant.sku}`,
        400,
        'INSUFFICIENT_STOCK'
      );
    }

    const itemPrice = roundMoney(variant.price, currencyCode);
    total += itemPrice * item.quantity;
    itemData.push({ variantId: item.variantId, quantity: item.quantity, price: itemPrice });

    await tx.stockMovement.create({
      data: {
        variantId: item.variantId,
        fromBranchId: branchId,
        toBranchId: branchId,
        quantity: item.quantity,
        type: 'SALE',
        userId,
        tenantId,
      },
    });
  }

  return tx.sale.create({
    data: {
      userId,
      branchId,
      total: roundMoney(total, currencyCode),
      currencyCode,
      tenantId,
      items: {
        create: itemData.map((item) => ({
          quantity: item.quantity,
          price: item.price,
          tenant: { connect: { id: tenantId } },
          variant: { connect: { id: item.variantId } },
        })),
      },
    },
    include: saleInclude,
  });
};

export const createSale = async (
  userId: string,
  branchId: string,
  tenantId: string,
  items: SaleItemInput[]
) => {
  const { currencyCode } = await getEffectiveTenantContext(tenantId);

  return prisma.$transaction((tx) =>
    createSaleInTransaction(tx, {
      userId,
      branchId,
      tenantId,
      currencyCode,
      items,
    })
  );
};
