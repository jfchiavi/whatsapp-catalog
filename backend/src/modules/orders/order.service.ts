import { randomUUID } from 'node:crypto';
import type {
  OrderFulfillmentStatus,
  OrderPaymentStatus,
  PaymentMethod,
  Prisma,
} from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import { roundMoney } from '@/lib/money';
import { logAction } from '@/modules/audit/audit.service';
import { findOrCreateCustomer } from '@/modules/customers/customers.service';
import { getEffectiveTenantContext } from '@/modules/countries/country.service';
import { createNotification } from '@/modules/notifications/notifications.service';
import {
  createPaymentInTransaction,
  calculateOrderPaymentAmounts,
  recalculateOrderPaymentStatus,
} from '@/modules/payments/payment.service';
import {
  finalizeReservedStockInTransaction,
  releaseReservedStockInTransaction,
  reserveStockInTransaction,
  returnStockInTransaction,
  sellStockDirectInTransaction,
} from '@/modules/stock/stock.service';

export type OrderFilters = {
  branchId?: string;
  channel?: 'WEB_CHECKOUT' | 'WHATSAPP' | 'POS_LOCAL';
  paymentStatus?: OrderPaymentStatus;
  fulfillmentStatus?: OrderFulfillmentStatus;
  dateFrom?: string;
  dateTo?: string;
  customer?: string;
};

const orderInclude = {
  branch: true,
  customer: true,
  representative: { select: { id: true, name: true, email: true } },
  createdByUser: { select: { id: true, name: true, email: true } },
  creditDeliveryAuthorizedBy: { select: { id: true, name: true, email: true } },
  items: {
    include: {
      variant: { include: { product: true } },
    },
  },
  payments: {
    include: {
      createdByUser: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: 'asc' },
  },
} satisfies Prisma.OrderInclude;

type OrderWithPayments = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

const enrichOrder = (order: OrderWithPayments) => {
  const amounts = calculateOrderPaymentAmounts(
    order.payments,
    roundMoney(order.totalSnapshot, order.currencyCode)
  );
  return { ...order, ...amounts };
};

const loadOrder = async (tenantId: string, orderId: string, branchId?: string | null) => {
  const order = await prisma.order.findFirst({
    where: { id: orderId, tenantId, ...(branchId ? { branchId } : {}) },
    include: orderInclude,
  });
  if (!order) throw new AppError('Order not found', 404, 'NOT_FOUND');
  return order;
};

export const getOrderById = async (
  tenantId: string,
  orderId: string,
  branchId?: string | null
) => {
  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      tenantId,
      ...(branchId ? { branchId } : {}),
    },
    include: orderInclude,
  });
  return order ? enrichOrder(order) : null;
};

export const getOrders = async (tenantId: string, filters: OrderFilters = {}) => {
  const where: Prisma.OrderWhereInput = { tenantId };
  if (filters.branchId) where.branchId = filters.branchId;
  if (filters.channel) where.channel = filters.channel;
  if (filters.paymentStatus) where.paymentStatus = filters.paymentStatus;
  if (filters.fulfillmentStatus) where.fulfillmentStatus = filters.fulfillmentStatus;
  if (filters.dateFrom || filters.dateTo) {
    where.createdAt = {
      ...(filters.dateFrom ? { gte: new Date(`${filters.dateFrom}T00:00:00.000Z`) } : {}),
      ...(filters.dateTo ? { lte: new Date(`${filters.dateTo}T23:59:59.999Z`) } : {}),
    };
  }
  if (filters.customer) {
    where.OR = [
      { customerName: { contains: filters.customer, mode: 'insensitive' } },
      { customerPhone: { contains: filters.customer, mode: 'insensitive' } },
      { customer: { is: { name: { contains: filters.customer, mode: 'insensitive' } } } },
    ];
  }

  const orders = await prisma.order.findMany({
    where,
    include: orderInclude,
    orderBy: { createdAt: 'desc' },
  });
  return orders.map(enrichOrder);
};

type InputItem = { variantId: string; quantity: number; unitPrice?: number };

const aggregateItems = (items: InputItem[]) => {
  const map = new Map<string, InputItem>();
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new AppError('Quantity must be a positive integer', 400, 'INVALID_QUANTITY');
    }
    const existing = map.get(item.variantId);
    map.set(item.variantId, {
      variantId: item.variantId,
      quantity: (existing?.quantity ?? 0) + item.quantity,
      unitPrice: existing?.unitPrice ?? item.unitPrice,
    });
  }
  return [...map.values()];
};

const getReturnedQuantities = async (
  tx: Prisma.TransactionClient,
  tenantId: string,
  orderId: string
) => {
  const movements = await tx.stockMovement.findMany({
    where: { tenantId, orderId, type: 'RETURN' },
    select: { variantId: true, quantity: true },
  });
  const returned = new Map<string, number>();
  for (const movement of movements) {
    returned.set(movement.variantId, (returned.get(movement.variantId) ?? 0) + movement.quantity);
  }
  return returned;
};

const prepareItems = async (
  tx: Prisma.TransactionClient,
  tenantId: string,
  items: InputItem[],
  allowCustomPrice = false,
  currencyCode = 'BOB'
) => {
  const aggregated = aggregateItems(items);
  const prepared: Array<{
    variantId: string;
    quantity: number;
    unitPriceSnapshot: number;
    skuSnapshot: string;
    productNameSnapshot: string;
    attributesSnapshot: Prisma.InputJsonValue;
  }> = [];

  for (const item of aggregated) {
    const variant = await tx.variant.findFirst({
      where: { id: item.variantId, tenantId },
      include: { product: true },
    });
    if (!variant || !variant.product.active) {
      throw new AppError('Variant not found or inactive', 400, 'VARIANT_NOT_AVAILABLE');
    }
    const unitPrice = roundMoney(
      allowCustomPrice && item.unitPrice !== undefined ? item.unitPrice : variant.price,
      currencyCode
    );
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      throw new AppError('Invalid item price', 400, 'INVALID_PRICE');
    }
    prepared.push({
      variantId: variant.id,
      quantity: item.quantity,
      unitPriceSnapshot: unitPrice,
      skuSnapshot: variant.sku,
      productNameSnapshot: variant.product.name,
      attributesSnapshot: variant.attributes as Prisma.InputJsonValue,
    });
  }
  return prepared;
};

export const createPosOrder = async (
  tenantId: string,
  actorId: string,
  input: {
    branchId: string;
    customerName?: string;
    customerPhone?: string;
    customerEmail?: string | null;
    customerNotes?: string | null;
    items: InputItem[];
    payments: Array<{
      amount: number;
      method: PaymentMethod;
      reference?: string | null;
      notes?: string | null;
    }>;
    idempotencyKey?: string;
  }
) => {
  if (input.idempotencyKey) {
    const existing = await prisma.order.findFirst({
      where: { tenantId, idempotencyKey: input.idempotencyKey },
    });
    if (existing) return (await getOrderById(tenantId, existing.id))!;
  }
  if (!input.items?.length) throw new AppError('At least one item is required', 400, 'EMPTY_ORDER');
  if (!input.payments?.length) throw new AppError('At least one payment is required', 400, 'PAYMENT_REQUIRED');

  const customer =
    input.customerPhone
      ? await findOrCreateCustomer(tenantId, {
          name: input.customerName?.trim() || 'Cliente POS',
          phone: input.customerPhone.trim(),
          email: input.customerEmail ?? null,
          notes: input.customerNotes ?? null,
        })
      : null;

  const { currencyCode } = await getEffectiveTenantContext(tenantId);
  const order = await prisma.$transaction(async (tx) => {
    const branch = await tx.branch.findFirst({
      where: { id: input.branchId, tenantId, active: true },
    });
    if (!branch) throw new AppError('Branch not found or inactive', 404, 'BRANCH_NOT_FOUND');

    const items = await prepareItems(tx, tenantId, input.items, false, currencyCode);
    const total = roundMoney(
      items.reduce((sum, item) => sum + item.unitPriceSnapshot * item.quantity, 0),
      currencyCode
    );
    const paymentTotal = roundMoney(
      input.payments.reduce((sum, payment) => sum + payment.amount, 0),
      currencyCode
    );
    if (
      input.payments.some((payment) => !Number.isFinite(payment.amount) || payment.amount <= 0) ||
      paymentTotal !== total
    ) {
      throw new AppError(
        'Payments must cover exactly 100% of the order total',
        400,
        'PAYMENT_TOTAL_MISMATCH'
      );
    }

    const orderId = randomUUID();
    const now = new Date();
    const created = await tx.order.create({
      data: {
        id: orderId,
        tenantId,
        channel: 'POS_LOCAL',
        branchId: branch.id,
        customerId: customer?.id ?? null,
        representativeId: actorId,
        createdByUserId: actorId,
        customerName: input.customerName?.trim() || customer?.name || null,
        customerPhone: input.customerPhone?.trim() || null,
        customerEmail: input.customerEmail ?? null,
        customerNotes: input.customerNotes ?? null,
        totalSnapshot: total,
        currencyCode,
        paymentStatus: 'PAID',
        fulfillmentStatus: 'DELIVERED',
        paymentCollectionMode: 'PREPAID',
        finalizedAt: now,
        deliveredAt: now,
        idempotencyKey: input.idempotencyKey ?? null,
        items: {
          create: items.map((item) => ({
            tenantId,
            variantId: item.variantId,
            quantity: item.quantity,
            unitPriceSnapshot: item.unitPriceSnapshot,
            skuSnapshot: item.skuSnapshot,
            productNameSnapshot: item.productNameSnapshot,
            attributesSnapshot: item.attributesSnapshot,
          })),
        },
      },
    });

    for (const payment of input.payments) {
      await createPaymentInTransaction(tx, {
        tenantId,
        branchId: branch.id,
        orderId: created.id,
        amount: payment.amount,
        currencyCode,
        method: payment.method,
        status: 'COMPLETED',
        reference: payment.reference ?? null,
        notes: payment.notes ?? null,
        createdByUserId: actorId,
        paidAt: now,
      });
    }

    await sellStockDirectInTransaction({
      tx,
      tenantId,
      branchId: branch.id,
      orderId: created.id,
      items: items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
      userId: actorId,
    });
    await recalculateOrderPaymentStatus(tx, created.id, tenantId);
    return created;
  });

  const enriched = await getOrderById(tenantId, order.id);
  await createNotification({
    tenantId,
    type: 'ORDER_CREATED',
    title: `Venta POS #${order.id.slice(0, 8)}`,
    message: `Se registró una venta POS por ${input.payments.length} método(s) de pago.`,
  }).catch(() => undefined);
  return enriched!;
};

export const createWhatsappOrder = async (
  tenantId: string,
  actorId: string,
  input: {
    branchId: string;
    customerName: string;
    customerPhone: string;
    message: string;
    items: InputItem[];
    idempotencyKey?: string;
  }
) => {
  if (input.idempotencyKey) {
    const existing = await prisma.order.findFirst({
      where: { tenantId, idempotencyKey: input.idempotencyKey },
    });
    if (existing) return (await getOrderById(tenantId, existing.id))!;
  }
  if (!input.items?.length) throw new AppError('At least one item is required', 400, 'EMPTY_ORDER');
  const customer = await findOrCreateCustomer(tenantId, {
    name: input.customerName.trim(),
    phone: input.customerPhone.trim(),
    notes: input.message,
  });
  const { currencyCode } = await getEffectiveTenantContext(tenantId);
  const order = await prisma.$transaction(async (tx) => {
    const branch = await tx.branch.findFirst({
      where: { id: input.branchId, tenantId, active: true },
    });
    if (!branch) throw new AppError('Branch not found or inactive', 404, 'BRANCH_NOT_FOUND');
    const items = await prepareItems(tx, tenantId, input.items, true, currencyCode);
    const total = roundMoney(
      items.reduce((sum, item) => sum + item.unitPriceSnapshot * item.quantity, 0),
      currencyCode
    );
    const orderId = randomUUID();
    const created = await tx.order.create({
      data: {
        id: orderId,
        tenantId,
        channel: 'WHATSAPP',
        branchId: branch.id,
        customerId: customer.id,
        representativeId: actorId,
        createdByUserId: actorId,
        customerName: input.customerName.trim(),
        customerPhone: input.customerPhone.trim(),
        customerNotes: input.message,
        whatsappMessage: input.message,
        totalSnapshot: total,
        currencyCode,
        paymentStatus: 'PENDING',
        fulfillmentStatus: 'PENDING',
        idempotencyKey: input.idempotencyKey ?? null,
        items: {
          create: items.map((item) => ({
            tenantId,
            variantId: item.variantId,
            quantity: item.quantity,
            unitPriceSnapshot: item.unitPriceSnapshot,
            skuSnapshot: item.skuSnapshot,
            productNameSnapshot: item.productNameSnapshot,
            attributesSnapshot: item.attributesSnapshot,
          })),
        },
      },
    });
    await reserveStockInTransaction({
      tx,
      tenantId,
      branchId: branch.id,
      orderId,
      items: items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
      userId: actorId,
    });
    return created;
  });
  return (await getOrderById(tenantId, order.id))!;
};

export const updateWhatsappOrderItems = async (
  tenantId: string,
  orderId: string,
  actorId: string,
  items: InputItem[],
  branchId?: string | null
) => {
  if (!items?.length) throw new AppError('At least one item is required', 400, 'EMPTY_ORDER');
  const order = await loadOrder(tenantId, orderId, branchId);
  if (order.channel !== 'WHATSAPP') {
    throw new AppError('Only WhatsApp orders can edit their quote items', 400, 'WHATSAPP_ONLY');
  }
  if (order.fulfillmentStatus !== 'PENDING' || order.finalizedAt) {
    throw new AppError('Items can only be edited while the order is pending', 400, 'ORDER_NOT_EDITABLE');
  }
  if (order.payments.some((payment) => payment.status === 'COMPLETED')) {
    throw new AppError('Items cannot be edited after receiving payments', 400, 'ORDER_HAS_PAYMENTS');
  }

  await prisma.$transaction(async (tx) => {
    for (const oldItem of order.items) {
      const released = await tx.$executeRaw`
        UPDATE "Stock" SET "reservedQuantity" = "reservedQuantity" - ${oldItem.quantity}
        WHERE "tenantId" = ${tenantId} AND "variantId" = ${oldItem.variantId}
          AND "branchId" = ${order.branchId} AND "reservedQuantity" >= ${oldItem.quantity}
      `;
      if (released === 0) throw new AppError('Unable to release stock reservation', 400, 'RESERVATION_NOT_FOUND');
      await tx.stockMovement.create({
        data: {
          variantId: oldItem.variantId, fromBranchId: order.branchId, toBranchId: order.branchId,
          quantity: oldItem.quantity, type: 'RESERVATION_RELEASE', status: 'COMPLETED', orderId,
          operationKey: `edit-release:${orderId}:${oldItem.variantId}:${randomUUID()}`,
          userId: actorId, tenantId,
        },
      });
    }

    await tx.orderItem.deleteMany({ where: { orderId, tenantId } });
    const prepared = await prepareItems(tx, tenantId, items, true, order.currencyCode);
    const total = roundMoney(
      prepared.reduce((sum, item) => sum + item.unitPriceSnapshot * item.quantity, 0), order.currencyCode
    );
    await tx.orderItem.createMany({
      data: prepared.map((item) => ({
        orderId, variantId: item.variantId, quantity: item.quantity,
        unitPriceSnapshot: item.unitPriceSnapshot, skuSnapshot: item.skuSnapshot,
        productNameSnapshot: item.productNameSnapshot, attributesSnapshot: item.attributesSnapshot,
        tenantId,
      })),
    });
    for (const item of prepared) {
      const reserved = await tx.$executeRaw`
        UPDATE "Stock" SET "reservedQuantity" = "reservedQuantity" + ${item.quantity}
        WHERE "tenantId" = ${tenantId} AND "variantId" = ${item.variantId}
          AND "branchId" = ${order.branchId} AND ("quantity" - "reservedQuantity") >= ${item.quantity}
      `;
      if (reserved === 0) throw new AppError('Insufficient available stock', 400, 'INSUFFICIENT_STOCK');
      await tx.stockMovement.create({
        data: {
          variantId: item.variantId, fromBranchId: order.branchId, toBranchId: order.branchId,
          quantity: item.quantity, type: 'RESERVATION', status: 'COMPLETED', orderId,
          operationKey: `edit-reserve:${orderId}:${item.variantId}:${randomUUID()}`,
          userId: actorId, tenantId,
        },
      });
    }
    await tx.order.update({ where: { id: orderId }, data: { totalSnapshot: total } });
    await recalculateOrderPaymentStatus(tx, orderId, tenantId);
  });

  return (await getOrderById(tenantId, orderId))!;
};

const TRANSITIONS: Record<OrderFulfillmentStatus, OrderFulfillmentStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY_FOR_PICKUP', 'SHIPPED', 'CANCELLED'],
  READY_FOR_PICKUP: ['DELIVERED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

export const transitionOrderFulfillment = async (
  tenantId: string,
  orderId: string,
  nextStatus: OrderFulfillmentStatus,
  actorId?: string | null,
  branchId?: string | null
) => {
  const order = await loadOrder(tenantId, orderId, branchId);
  if (!TRANSITIONS[order.fulfillmentStatus].includes(nextStatus)) {
    throw new AppError(
      `Cannot transition from ${order.fulfillmentStatus} to ${nextStatus}`,
      400,
      'INVALID_STATUS_TRANSITION'
    );
  }

  await prisma.$transaction(async (tx) => {
    const now = new Date();
    const data: Prisma.OrderUpdateInput = { fulfillmentStatus: nextStatus };

    if (nextStatus === 'PREPARING' && !order.finalizedAt) {
      if (order.channel === 'WEB_CHECKOUT' && order.paymentCollectionMode === 'CASH_ON_DELIVERY') {
        await finalizeReservedStockInTransaction({
          tx,
          tenantId,
          branchId: order.branchId,
          orderId,
          items: order.items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
          userId: actorId,
        });
        data.finalizedAt = now;
      }
    }

    if (nextStatus === 'DELIVERED') {
      const isCreditAuthorized =
        order.channel === 'WHATSAPP' &&
        order.paymentStatus !== 'PAID' &&
        order.allowCreditDelivery;
      const requiresPayment =
        order.paymentStatus !== 'PAID' &&
        !(order.channel === 'WEB_CHECKOUT' && order.paymentCollectionMode === 'CASH_ON_DELIVERY') &&
        !isCreditAuthorized;

      if (requiresPayment) {
        throw new AppError(
          'Order must be paid before delivery',
          400,
          order.channel === 'WHATSAPP' ? 'CREDIT_DELIVERY_NOT_AUTHORIZED' : 'PAYMENT_REQUIRED_FOR_DELIVERY'
        );
      }
      if (!order.finalizedAt) {
        await finalizeReservedStockInTransaction({
          tx,
          tenantId,
          branchId: order.branchId,
          orderId,
          items: order.items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
          userId: actorId,
        });
        data.finalizedAt = now;
      }
      data.deliveredAt = now;
    }

    await tx.order.update({ where: { id: orderId }, data });

    if (order.channel === 'WEB_CHECKOUT' && nextStatus === 'CONFIRMED') {
      await createNotification({
        tenantId,
        type: 'ORDER_UPDATED',
        title: `Pedido #${orderId.slice(0, 8)} actualizado`,
        message: `El pedido de ${order.customerName ?? 'cliente'} pasó a CONFIRMED.`,
      }).catch(() => undefined);
    }
  });

  return (await getOrderById(tenantId, orderId))!;
};

export const cancelOrder = async (
  tenantId: string,
  orderId: string,
  actorId?: string | null,
  branchId?: string | null
) => {
  const order = await loadOrder(tenantId, orderId, branchId);
  if (order.fulfillmentStatus === 'CANCELLED') return enrichOrder(order);
  if (order.fulfillmentStatus === 'DELIVERED') {
    throw new AppError('Delivered orders require a return instead of cancellation', 400, 'ORDER_DELIVERED');
  }

  await prisma.$transaction(async (tx) => {
    const items = order.items.map((item) => ({ variantId: item.variantId, quantity: item.quantity }));
    if (order.finalizedAt) {
      const returned = await getReturnedQuantities(tx, tenantId, orderId);
      const ordered = new Map<string, number>();
      for (const item of order.items) {
        ordered.set(item.variantId, (ordered.get(item.variantId) ?? 0) + item.quantity);
      }
      const pendingReturn = [...ordered.entries()]
        .map(([variantId, quantity]) => ({ variantId, quantity: quantity - (returned.get(variantId) ?? 0) }))
        .filter((item) => item.quantity > 0);
      if (pendingReturn.length > 0) {
        await returnStockInTransaction({
          tx,
          tenantId,
          branchId: order.branchId,
          orderId,
          items: pendingReturn,
          userId: actorId,
          operationKeyPrefix: `return:cancel:${orderId}:${randomUUID()}`,
        });
      }
    } else if (order.channel !== 'POS_LOCAL') {
      await releaseReservedStockInTransaction({
        tx,
        tenantId,
        branchId: order.branchId,
        orderId,
        items,
        userId: actorId,
      });
    }
    await tx.payment.updateMany({
      where: { orderId, tenantId, status: 'PENDING' },
      data: { status: 'FAILED' },
    });
    await tx.order.update({
      where: { id: orderId },
      data: { fulfillmentStatus: 'CANCELLED', cancelledAt: new Date() },
    });
  });

  return (await getOrderById(tenantId, orderId))!;
};

export const returnOrder = async (
  tenantId: string,
  orderId: string,
  input: { items: InputItem[]; actorId?: string | null; note?: string | null; branchId?: string | null }
) => {
  const order = await loadOrder(tenantId, orderId, input.branchId);
  if (!order.finalizedAt) {
    throw new AppError('Order has no finalized stock to return', 400, 'ORDER_NOT_FINALIZED');
  }
  const aggregated = aggregateItems(input.items);
  await prisma.$transaction(async (tx) => {
    const returned = await getReturnedQuantities(tx, tenantId, orderId);
    for (const item of aggregated) {
      const orderedQty = order.items
        .filter((orderItem) => orderItem.variantId === item.variantId)
        .reduce((sum, orderItem) => sum + orderItem.quantity, 0);
      const alreadyReturned = returned.get(item.variantId) ?? 0;
      if (item.quantity > orderedQty - alreadyReturned) {
        throw new AppError('Return quantity exceeds ordered quantity', 400, 'RETURN_QUANTITY_EXCEEDED');
      }
    }
    await returnStockInTransaction({
      tx,
      tenantId,
      branchId: order.branchId,
      orderId,
      items: aggregated,
      userId: input.actorId,
      operationKeyPrefix: `return:${orderId}:${randomUUID()}`,
    });
  });
  return (await getOrderById(tenantId, orderId))!;
};

export const authorizeCreditDelivery = async (
  tenantId: string,
  orderId: string,
  actorId: string,
  note: string,
  branchId?: string | null
) => {
  const order = await loadOrder(tenantId, orderId, branchId);
  if (order.channel !== 'WHATSAPP') {
    throw new AppError('Credit delivery is only supported for WhatsApp orders', 400, 'CREDIT_DELIVERY_NOT_SUPPORTED');
  }
  if (order.fulfillmentStatus === 'DELIVERED' || order.fulfillmentStatus === 'CANCELLED') {
    throw new AppError('Credit delivery cannot be authorized for a closed order', 400, 'ORDER_NOT_EDITABLE');
  }
  if (!note.trim()) throw new AppError('A note is required to authorize credit delivery', 400, 'NOTE_REQUIRED');
  await prisma.order.update({
    where: { id: orderId },
    data: {
      allowCreditDelivery: true,
      creditDeliveryAuthorizedByUserId: actorId,
      creditDeliveryAuthorizedAt: new Date(),
      creditDeliveryNote: note.trim(),
    },
  });
  await logAction({
    tenantId,
    userId: actorId,
    action: 'UPDATE',
    entity: 'Order',
    entityId: orderId,
    changes: {
      operation: 'CREDIT_DELIVERY_AUTHORIZE',
      allowCreditDelivery: true,
      previousAllowCreditDelivery: order.allowCreditDelivery,
      note: note.trim(),
    },
  }).catch(() => undefined);
  return (await getOrderById(tenantId, orderId))!;
};

export const revokeCreditDelivery = async (
  tenantId: string,
  orderId: string,
  branchId?: string | null,
  actorId?: string | null
) => {
  const order = await loadOrder(tenantId, orderId, branchId);
  if (order.fulfillmentStatus === 'DELIVERED') {
    throw new AppError('Credit delivery cannot be revoked after delivery', 400, 'ORDER_DELIVERED');
  }
  await prisma.order.update({
    where: { id: orderId },
    data: {
      allowCreditDelivery: false,
      creditDeliveryAuthorizedByUserId: null,
      creditDeliveryAuthorizedAt: null,
      creditDeliveryNote: null,
    },
  });
  await logAction({
    tenantId,
    userId: actorId ?? null,
    action: 'UPDATE',
    entity: 'Order',
    entityId: orderId,
    changes: {
      operation: 'CREDIT_DELIVERY_REVOKE',
      allowCreditDelivery: false,
      previousAllowCreditDelivery: order.allowCreditDelivery,
      previousNote: order.creditDeliveryNote ?? null,
    },
  }).catch(() => undefined);
  return (await getOrderById(tenantId, orderId))!;
};

export const finalizePaidWebOrderIfNeeded = async (
  tx: Prisma.TransactionClient,
  orderId: string,
  tenantId: string,
  actorId?: string | null
) => {
  const order = await tx.order.findFirst({
    where: { id: orderId, tenantId },
    include: { items: true, payments: true },
  });
  if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
  const amounts = calculateOrderPaymentAmounts(
    order.payments,
    roundMoney(order.totalSnapshot, order.currencyCode)
  );
  if (
    amounts.balanceDue === 0 &&
    !order.finalizedAt &&
    (order.channel === 'WHATSAPP' ||
      (order.channel === 'WEB_CHECKOUT' && order.paymentCollectionMode !== 'CASH_ON_DELIVERY'))
  ) {
    await finalizeReservedStockInTransaction({
      tx,
      tenantId,
      branchId: order.branchId,
      orderId,
      items: order.items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
      userId: actorId,
    });
    await tx.order.update({
      where: { id: orderId },
      data: { finalizedAt: new Date() },
    });
  }
};
