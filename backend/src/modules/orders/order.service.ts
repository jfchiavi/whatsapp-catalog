import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import { roundMoney } from '@/lib/money';
import { createNotification } from '@/modules/notifications/notifications.service';

const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  contacted: 'Contactado',
  confirmed: 'Confirmado',
  completed: 'Completado',
  cancelled: 'Cancelado',
};

export type OrderFilters = {
  branchId?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  customer?: string;
};

export const getOrders = async (tenantId: string, filters: OrderFilters = {}) => {
  const where: Prisma.OrderWhereInput = { tenantId };

  if (filters.branchId) {
    where.branchId = filters.branchId;
  }

  if (filters.status) {
    where.status = filters.status;
  }

  if (filters.dateFrom || filters.dateTo) {
    where.createdAt = {
      ...(filters.dateFrom
        ? { gte: new Date(`${filters.dateFrom}T00:00:00.000Z`) }
        : {}),
      ...(filters.dateTo
        ? { lte: new Date(`${filters.dateTo}T23:59:59.999Z`) }
        : {}),
    };
  }

  if (filters.customer) {
    where.OR = [
      { customerName: { contains: filters.customer, mode: 'insensitive' } },
      { customerPhone: { contains: filters.customer, mode: 'insensitive' } },
      {
        customer: {
          is: { name: { contains: filters.customer, mode: 'insensitive' } },
        },
      },
    ];
  }

  return prisma.order.findMany({
    where,
    include: {
      items: {
        include: {
          variant: { include: { product: true } },
        },
      },
      branch: true,
      customer: true,
    },
    orderBy: { createdAt: 'desc' },
  });
};

export const getOrderById = async (
  tenantId: string,
  orderId: string,
  branchId?: string | null
) => {
  return prisma.order.findFirst({
    where: {
      id: orderId,
      tenantId,
      ...(branchId ? { branchId } : {}),
    },
    include: {
      items: {
        include: {
          variant: { include: { product: true } },
        },
      },
      branch: true,
      customer: true,
    },
  });
};

export const updateOrderStatus = async (
  tenantId: string,
  orderId: string,
  status: string,
  branchId?: string | null
) => {
  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      tenantId,
      ...(branchId ? { branchId } : {}),
    },
  });

  if (!order) {
    throw new AppError('Order not found', 404, 'NOT_FOUND');
  }

  const validTransitions: Record<string, string[]> = {
    pending: ['contacted', 'cancelled'],
    contacted: ['confirmed', 'cancelled'],
    confirmed: ['cancelled'],
    completed: [],
    cancelled: [],
  };

  if (!validTransitions[order.status]?.includes(status)) {
    throw new AppError(
      `Cannot transition from ${order.status} to ${status}`,
      400,
      'INVALID_STATUS_TRANSITION'
    );
  }

  const updated = await prisma.order.update({
    where: { id: orderId },
    data: { status },
    include: {
      items: {
        include: {
          variant: { include: { product: true } },
        },
      },
      branch: true,
    },
  });

  await createNotification({
    tenantId,
    type: 'ORDER_UPDATED',
    title: `Pedido #${orderId.slice(0, 8)} actualizado`,
    message: `El pedido de ${order.customerName} pasó de ${
      ORDER_STATUS_LABELS[order.status] ?? order.status
    } a ${ORDER_STATUS_LABELS[status] ?? status}.`,
  }).catch(() => undefined);

  return updated;
};

export const confirmOrder = async (
  tenantId: string,
  orderId: string,
  userId: string | null,
  branchId?: string | null
) => {
  const sale = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: {
        id: orderId,
        tenantId,
        ...(branchId ? { branchId } : {}),
      },
      include: {
        items: true,
      },
    });

    if (!order) {
      throw new AppError('Order not found', 404, 'NOT_FOUND');
    }

    if (order.status === 'completed') {
      throw new AppError('Order has already been processed', 409, 'ORDER_ALREADY_PROCESSED');
    }

    if (order.status !== 'confirmed') {
      throw new AppError('Order must be confirmed before completing', 400, 'ORDER_NOT_CONFIRMED');
    }

    const claim = await tx.order.updateMany({
      where: {
        id: orderId,
        tenantId,
        status: 'confirmed',
        ...(branchId ? { branchId } : {}),
      },
      data: { status: 'completed' },
    });

    if (claim.count === 0) {
      throw new AppError('Order has already been processed', 409, 'ORDER_ALREADY_PROCESSED');
    }

    for (const item of order.items) {
      const stockUpdate = await tx.stock.updateMany({
        where: {
          tenantId,
          variantId: item.variantId,
          branchId: order.branchId,
          quantity: { gte: item.quantity },
        },
        data: { quantity: { decrement: item.quantity } },
      });

      if (stockUpdate.count === 0) {
        throw new AppError(
          `Insufficient stock for variant ${item.variantId}`,
          400,
          'INSUFFICIENT_STOCK'
        );
      }

      await tx.stockMovement.create({
        data: {
          variantId: item.variantId,
          fromBranchId: order.branchId,
          toBranchId: order.branchId,
          quantity: item.quantity,
          type: 'SALE',
          status: 'COMPLETED',
          userId,
          tenantId,
        },
      });
    }

    return tx.sale.create({
      data: {
        userId,
        branchId: order.branchId,
        total: roundMoney(order.totalSnapshot, order.currencyCode),
        currencyCode: order.currencyCode,
        tenantId,
        items: {
          create: order.items.map((item) => ({
            variantId: item.variantId,
            quantity: item.quantity,
            price: roundMoney(item.unitPriceSnapshot, order.currencyCode),
            tenantId,
          })),
        },
      },
      include: {
        branch: true,
        user: { select: { id: true, name: true, email: true, role: true } },
        items: {
          include: {
            variant: { include: { product: true } },
          },
        },
      },
    });
  });

  await createNotification({
    tenantId,
    type: 'ORDER_UPDATED',
    title: `Pedido #${orderId.slice(0, 8)} completado`,
    message: `Se completó el pedido y se creó la venta #${sale.id.slice(0, 8)} con descuento de stock.`,
  }).catch(() => undefined);

  return sale;
};
