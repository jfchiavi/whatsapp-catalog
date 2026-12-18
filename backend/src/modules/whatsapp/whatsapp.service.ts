import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import { getEffectiveTenantContext } from '@/modules/countries/country.service';
import { createSaleInTransaction } from '@/modules/sales/sale.service';

export const createWhatsappOrder = async (data: {
  customerName: string;
  customerPhone: string;
  message: string;
  total: number;
  tenantId: string;
}) => {
  return prisma.whatsappOrder.create({
    data: {
      customerName: data.customerName,
      customerPhone: data.customerPhone,
      message: data.message,
      total: data.total,
      status: 'pending',
      tenantId: data.tenantId,
    },
  });
};

export const getWhatsappOrders = async (tenantId: string) => {
  return prisma.whatsappOrder.findMany({
    where: { tenantId },
    orderBy: { createdAt: 'desc' },
  });
};

export const updateWhatsappStatus = async (
  id: string,
  tenantId: string,
  status: string
) => {
  const order = await prisma.whatsappOrder.findFirst({
    where: { id, tenantId },
  });

  if (!order) {
    throw new AppError('WhatsApp order not found', 404, 'NOT_FOUND');
  }

  if (order.status === 'completed') {
    throw new AppError(
      'Completed WhatsApp orders cannot change status',
      409,
      'ORDER_ALREADY_CONVERTED'
    );
  }

  if (status === 'completed') {
    throw new AppError(
      'Use convert-to-sale to complete a WhatsApp order',
      400,
      'INVALID_STATUS_TRANSITION'
    );
  }

  return prisma.whatsappOrder.update({
    where: { id: order.id },
    data: { status },
  });
};

export const convertWhatsappToSale = async (
  orderId: string,
  userId: string,
  branchId: string,
  tenantId: string,
  items: { variantId: string; quantity: number }[]
) => {
  const { currencyCode } = await getEffectiveTenantContext(tenantId);

  return prisma.$transaction(async (tx) => {
    const order = await tx.whatsappOrder.findFirst({
      where: { id: orderId, tenantId },
    });

    if (!order) {
      throw new AppError('WhatsApp order not found', 404, 'NOT_FOUND');
    }

    if (order.status === 'completed') {
      throw new AppError(
        'WhatsApp order has already been converted to a sale',
        409,
        'ORDER_ALREADY_CONVERTED'
      );
    }

    const sale = await createSaleInTransaction(tx, {
      userId,
      branchId,
      tenantId,
      currencyCode,
      items,
    });

    await tx.whatsappOrder.update({
      where: { id: order.id },
      data: { status: 'completed' },
    });

    return sale;
  });
};
