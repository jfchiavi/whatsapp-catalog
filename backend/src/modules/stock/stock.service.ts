import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import { checkLowStock } from '@/modules/notifications/notifications.service';

const notifyLowStock = (tenantId: string) => checkLowStock(tenantId).catch(() => undefined);

export const getStockByVariant = async (variantId: string, tenantId: string) => {
  return prisma.stock.findMany({
    where: { variantId, tenantId },
    include: { branch: true },
  });
};

export const getStockByProduct = async (
  productId: string,
  tenantId: string,
  branchId?: string
) => {
  return prisma.stock.findMany({
    where: {
      branchId,
      variant: { productId, tenantId },
    },
    include: {
      branch: true,
      variant: { include: { product: true } },
    },
    orderBy: [{ branch: { name: 'asc' } }, { variant: { sku: 'asc' } }],
  });
};

export const getStockByBranch = async (branchId: string, tenantId: string) => {
  return prisma.stock.findMany({
    where: { branchId, tenantId },
    include: {
      variant: {
        include: { product: true },
      },
    },
    orderBy: {
      variant: { product: { name: 'asc' } },
    },
  });
};

export const adjustStock = async (
  variantId: string,
  branchId: string,
  quantity: number,
  tenantId: string,
  userId?: string
) => {
  const variant = await prisma.variant.findFirst({
    where: { id: variantId, tenantId },
  });
  if (!variant) {
    throw new AppError('Variant not found', 404, 'NOT_FOUND');
  }

  const branch = await prisma.branch.findFirst({
    where: { id: branchId, tenantId, active: true },
  });
  if (!branch) {
    throw new AppError('Branch not found', 404, 'NOT_FOUND');
  }

  const result = await prisma.$transaction(async (tx) => {
    const stock = await tx.stock.upsert({
      where: {
        tenantId_variantId_branchId: { tenantId, variantId, branchId },
      },
      update: { quantity: { increment: quantity } },
      create: { variantId, branchId, quantity, tenantId },
    });

    if (stock.quantity < 0) {
      throw new AppError('Insufficient stock', 400, 'INSUFFICIENT_STOCK');
    }

    await tx.stockMovement.create({
      data: {
        variantId,
        fromBranchId: branchId,
        toBranchId: branchId,
        quantity,
        type: 'ADJUST',
        status: 'COMPLETED',
        userId,
        tenantId,
      },
    });

    return stock;
  });

  await notifyLowStock(tenantId);
  return result;
};

export const transferStock = async (
  variantId: string,
  fromBranchId: string,
  toBranchId: string,
  quantity: number,
  tenantId: string,
  userId?: string
) => {
  if (fromBranchId === toBranchId) {
    throw new AppError('Cannot transfer to the same branch', 400, 'SAME_BRANCH');
  }

  const variant = await prisma.variant.findFirst({
    where: { id: variantId, tenantId },
  });
  if (!variant) {
    throw new AppError('Variant not found', 404, 'NOT_FOUND');
  }

  const fromBranch = await prisma.branch.findFirst({
    where: { id: fromBranchId, tenantId, active: true },
  });
  if (!fromBranch) {
    throw new AppError('Source branch not found', 404, 'NOT_FOUND');
  }

  const toBranch = await prisma.branch.findFirst({
    where: { id: toBranchId, tenantId, active: true },
  });
  if (!toBranch) {
    throw new AppError('Destination branch not found', 404, 'NOT_FOUND');
  }

  const result = await prisma.$transaction(async (tx) => {
    const stockUpdate = await tx.stock.updateMany({
      where: {
        tenantId,
        variantId,
        branchId: fromBranchId,
        quantity: { gte: quantity },
      },
      data: { quantity: { decrement: quantity } },
    });

    if (stockUpdate.count === 0) {
      throw new AppError('Insufficient stock', 400, 'INSUFFICIENT_STOCK');
    }

    const movement = await tx.stockMovement.create({
      data: {
        variantId,
        fromBranchId,
        toBranchId,
        quantity,
        type: 'TRANSFER',
        status: 'PENDING',
        userId,
        tenantId,
      },
    });

    return movement;
  });

  await notifyLowStock(tenantId);
  return result;
};

export const receiveTransfer = async (
  movementId: string,
  receivedQuantity: number,
  tenantId: string,
  userId?: string
) => {
  const movement = await prisma.stockMovement.findFirst({
    where: {
      id: movementId,
      tenantId,
      type: 'TRANSFER',
      status: 'PENDING',
    },
  });

  if (!movement) {
    throw new AppError('Transfer not found or already processed', 404, 'NOT_FOUND');
  }

  if (receivedQuantity < 0) {
    throw new AppError('Received quantity cannot be negative', 400, 'INVALID_QUANTITY');
  }

  if (receivedQuantity > movement.quantity) {
    throw new AppError('Received quantity exceeds transferred quantity', 400, 'QUANTITY_EXCEEDED');
  }

  const toBranchId = movement.toBranchId!;

  const result = await prisma.$transaction(async (tx) => {
    const claimed = await tx.stockMovement.updateMany({
      where: {
        id: movementId,
        tenantId,
        type: 'TRANSFER',
        status: 'PENDING',
      },
      data: {
        status: 'COMPLETED',
        receivedQuantity,
      },
    });

    if (claimed.count === 0) {
      throw new AppError('Transfer not found or already processed', 404, 'NOT_FOUND');
    }

    await tx.stock.upsert({
      where: {
        tenantId_variantId_branchId: {
          tenantId,
          variantId: movement.variantId,
          branchId: toBranchId,
        },
      },
      update: { quantity: { increment: receivedQuantity } },
      create: {
        variantId: movement.variantId,
        branchId: toBranchId,
        quantity: receivedQuantity,
        tenantId,
      },
    });

    return tx.stockMovement.findUniqueOrThrow({ where: { id: movementId } });
  });

  await notifyLowStock(tenantId);
  return result;
};

export const cancelTransfer = async (
  movementId: string,
  tenantId: string
) => {
  const movement = await prisma.stockMovement.findFirst({
    where: {
      id: movementId,
      tenantId,
      type: 'TRANSFER',
      status: 'PENDING',
    },
  });

  if (!movement) {
    throw new AppError('Transfer not found or already processed', 404, 'NOT_FOUND');
  }

  const fromBranchId = movement.fromBranchId!;

  return prisma.$transaction(async (tx) => {
    const claimed = await tx.stockMovement.updateMany({
      where: {
        id: movementId,
        tenantId,
        type: 'TRANSFER',
        status: 'PENDING',
      },
      data: { status: 'CANCELLED' },
    });

    if (claimed.count === 0) {
      throw new AppError('Transfer not found or already processed', 404, 'NOT_FOUND');
    }

    await tx.stock.update({
      where: {
        tenantId_variantId_branchId: {
          tenantId,
          variantId: movement.variantId,
          branchId: fromBranchId,
        },
      },
      data: { quantity: { increment: movement.quantity } },
    });

    return tx.stockMovement.findUniqueOrThrow({ where: { id: movementId } });
  });
};

export const getPendingTransfers = async (tenantId: string, branchId?: string) => {
  const where: Record<string, unknown> = {
    tenantId,
    type: 'TRANSFER',
    status: 'PENDING',
  };

  if (branchId) {
    where.OR = [{ fromBranchId: branchId }, { toBranchId: branchId }];
  }

  return prisma.stockMovement.findMany({
    where,
    include: {
      variant: { include: { product: true } },
      fromBranch: true,
      toBranch: true,
      user: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
};

export const getStockHistory = async (
  variantId: string,
  tenantId: string,
  branchId?: string
) => {
  const where: Record<string, unknown> = {
    variantId,
    tenantId,
  };

  if (branchId) {
    where.OR = [{ fromBranchId: branchId }, { toBranchId: branchId }];
  }

  return prisma.stockMovement.findMany({
    where,
    include: {
      fromBranch: { select: { id: true, name: true } },
      toBranch: { select: { id: true, name: true } },
      user: { select: { id: true, name: true } },
      variant: {
        select: {
          id: true,
          sku: true,
          product: { select: { name: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
};


type StockLine = { variantId: string; quantity: number };

type StockTxInput = {
  tx: Prisma.TransactionClient;
  tenantId: string;
  branchId: string;
  orderId: string;
  items: StockLine[];
  userId?: string | null;
};

export const reserveStockInTransaction = async ({
  tx,
  tenantId,
  branchId,
  orderId,
  items,
  userId,
}: StockTxInput) => {
  for (const item of items) {
    const updated = await tx.$executeRaw`
      UPDATE "Stock"
      SET "reservedQuantity" = "reservedQuantity" + ${item.quantity}
      WHERE "tenantId" = ${tenantId}
        AND "variantId" = ${item.variantId}
        AND "branchId" = ${branchId}
        AND ("quantity" - "reservedQuantity") >= ${item.quantity}
    `;
    if (updated === 0) {
      throw new AppError('Insufficient available stock', 400, 'INSUFFICIENT_STOCK');
    }
    await tx.stockMovement.create({
      data: {
        variantId: item.variantId,
        fromBranchId: branchId,
        toBranchId: branchId,
        quantity: item.quantity,
        type: 'RESERVATION',
        status: 'COMPLETED',
        orderId,
        operationKey: `reserve:${orderId}:${item.variantId}`,
        userId,
        tenantId,
      },
    });
  }
};

export const finalizeReservedStockInTransaction = async ({
  tx,
  tenantId,
  branchId,
  orderId,
  items,
  userId,
}: StockTxInput) => {
  for (const item of items) {
    const updated = await tx.$executeRaw`
      UPDATE "Stock"
      SET "quantity" = "quantity" - ${item.quantity},
          "reservedQuantity" = "reservedQuantity" - ${item.quantity}
      WHERE "tenantId" = ${tenantId}
        AND "variantId" = ${item.variantId}
        AND "branchId" = ${branchId}
        AND "quantity" >= ${item.quantity}
        AND "reservedQuantity" >= ${item.quantity}
    `;
    if (updated === 0) {
      throw new AppError('Unable to finalize reserved stock', 400, 'INSUFFICIENT_STOCK');
    }
    await tx.stockMovement.create({
      data: {
        variantId: item.variantId,
        fromBranchId: branchId,
        toBranchId: branchId,
        quantity: item.quantity,
        type: 'SALE_OUT',
        status: 'COMPLETED',
        orderId,
        operationKey: `sale-out:${orderId}:${item.variantId}`,
        userId,
        tenantId,
      },
    });
  }
};

export const releaseReservedStockInTransaction = async ({
  tx,
  tenantId,
  branchId,
  orderId,
  items,
  userId,
}: StockTxInput) => {
  for (const item of items) {
    const updated = await tx.$executeRaw`
      UPDATE "Stock"
      SET "reservedQuantity" = "reservedQuantity" - ${item.quantity}
      WHERE "tenantId" = ${tenantId}
        AND "variantId" = ${item.variantId}
        AND "branchId" = ${branchId}
        AND "reservedQuantity" >= ${item.quantity}
    `;
    if (updated === 0) {
      throw new AppError('Unable to release stock reservation', 400, 'RESERVATION_NOT_FOUND');
    }
    await tx.stockMovement.create({
      data: {
        variantId: item.variantId,
        fromBranchId: branchId,
        toBranchId: branchId,
        quantity: item.quantity,
        type: 'RESERVATION_RELEASE',
        status: 'COMPLETED',
        orderId,
        operationKey: `release:${orderId}:${item.variantId}`,
        userId,
        tenantId,
      },
    });
  }
};

export const sellStockDirectInTransaction = async ({
  tx,
  tenantId,
  branchId,
  orderId,
  items,
  userId,
}: StockTxInput) => {
  for (const item of items) {
    const updated = await tx.$executeRaw`
      UPDATE "Stock"
      SET "quantity" = "quantity" - ${item.quantity}
      WHERE "tenantId" = ${tenantId}
        AND "variantId" = ${item.variantId}
        AND "branchId" = ${branchId}
        AND "quantity" >= ${item.quantity}
    `;
    if (updated === 0) {
      throw new AppError('Insufficient stock', 400, 'INSUFFICIENT_STOCK');
    }
    await tx.stockMovement.create({
      data: {
        variantId: item.variantId,
        fromBranchId: branchId,
        toBranchId: branchId,
        quantity: item.quantity,
        type: 'SALE_OUT',
        status: 'COMPLETED',
        orderId,
        operationKey: `sale-out:${orderId}:${item.variantId}`,
        userId,
        tenantId,
      },
    });
  }
};

export const returnStockInTransaction = async ({
  tx,
  tenantId,
  branchId,
  orderId,
  items,
  userId,
  operationKeyPrefix,
}: StockTxInput & { operationKeyPrefix: string }) => {
  for (const item of items) {
    await tx.stock.upsert({
      where: { tenantId_variantId_branchId: { tenantId, variantId: item.variantId, branchId } },
      update: { quantity: { increment: item.quantity } },
      create: { tenantId, variantId: item.variantId, branchId, quantity: item.quantity },
    });
    await tx.stockMovement.create({
      data: {
        variantId: item.variantId,
        fromBranchId: branchId,
        toBranchId: branchId,
        quantity: item.quantity,
        type: 'RETURN',
        status: 'COMPLETED',
        orderId,
        operationKey: `${operationKeyPrefix}:${item.variantId}`,
        userId,
        tenantId,
      },
    });
  }
};
