import type {
  OrderPaymentStatus,
  PaymentMethod,
  PaymentStatus,
  PaymentGatewayType,
  Prisma,
} from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import { roundMoney } from '@/lib/money';
import { finalizeReservedStockInTransaction } from '@/modules/stock/stock.service';

const money = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export type PaymentAmounts = {
  captured: number;
  refunded: number;
  netPaid: number;
  balanceDue: number;
};

export const calculateOrderPaymentAmounts = (
  payments: Array<{ amount: number; status: PaymentStatus }>,
  totalSnapshot: number
): PaymentAmounts => {
  const captured = money(
    payments
      .filter((payment) => payment.status === 'COMPLETED')
      .reduce((sum, payment) => sum + payment.amount, 0)
  );
  const refunded = money(
    payments
      .filter((payment) => payment.status === 'REFUNDED')
      .reduce((sum, payment) => sum + payment.amount, 0)
  );
  const netPaid = money(Math.max(0, captured - refunded));
  return {
    captured,
    refunded,
    netPaid,
    balanceDue: money(Math.max(0, totalSnapshot - netPaid)),
  };
};

export const deriveOrderPaymentStatus = (
  amounts: PaymentAmounts
): OrderPaymentStatus => {
  if (amounts.captured === 0) return 'PENDING';
  if (amounts.refunded >= amounts.captured) return 'REFUNDED';
  return amounts.balanceDue === 0 ? 'PAID' : amounts.netPaid > 0 ? 'PARTIAL' : 'PENDING';
};

export const recalculateOrderPaymentStatus = async (
  tx: Prisma.TransactionClient,
  orderId: string,
  tenantId: string
) => {
  const order = await tx.order.findFirst({
    where: { id: orderId, tenantId },
    select: { totalSnapshot: true, currencyCode: true, paymentStatus: true },
  });
  if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

  const payments = await tx.payment.findMany({
    where: { orderId, tenantId },
    select: { amount: true, status: true },
  });
  const amounts = calculateOrderPaymentAmounts(
    payments,
    roundMoney(order.totalSnapshot, order.currencyCode)
  );
  const status = deriveOrderPaymentStatus(amounts);

  await tx.order.update({
    where: { id: orderId },
    data: { paymentStatus: status },
  });

  return { ...amounts, status };
};

export type CreatePaymentRecord = {
  tenantId: string;
  branchId: string;
  orderId: string;
  amount: number;
  currencyCode: string;
  method: PaymentMethod;
  status: PaymentStatus;
  reference?: string | null;
  gateway?: PaymentGatewayType | null;
  gatewayTransactionId?: string | null;
  gatewayEventId?: string | null;
  gatewayQrUrl?: string | null;
  gatewayPaymentUrl?: string | null;
  notes?: string | null;
  createdByUserId?: string | null;
  paidAt?: Date | null;
  idempotencyKey?: string | null;
  refundOfPaymentId?: string | null;
};

export const createPaymentInTransaction = async (
  tx: Prisma.TransactionClient,
  data: CreatePaymentRecord
) => {
  return tx.payment.create({
    data: {
      tenantId: data.tenantId,
      branchId: data.branchId,
      orderId: data.orderId,
      amount: roundMoney(data.amount, data.currencyCode),
      currencyCode: data.currencyCode,
      method: data.method,
      status: data.status,
      reference: data.reference ?? null,
      gateway: data.gateway ?? null,
      gatewayTransactionId: data.gatewayTransactionId ?? null,
      gatewayEventId: data.gatewayEventId ?? null,
      gatewayQrUrl: data.gatewayQrUrl ?? null,
      gatewayPaymentUrl: data.gatewayPaymentUrl ?? null,
      notes: data.notes ?? null,
      createdByUserId: data.createdByUserId ?? null,
      paidAt: data.paidAt ?? null,
      idempotencyKey: data.idempotencyKey ?? null,
      refundOfPaymentId: data.refundOfPaymentId ?? null,
    },
  });
};

export const recordManualPayment = async (
  tenantId: string,
  orderId: string,
  input: {
    amount: number;
    method: PaymentMethod;
    reference?: string | null;
    notes?: string | null;
    createdByUserId?: string | null;
    idempotencyKey?: string | null;
    status?: 'COMPLETED' | 'PENDING' | 'FAILED';
    branchId?: string | null;
  }
) => {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, tenantId, ...(input.branchId ? { branchId: input.branchId } : {}) },
      select: {
        id: true,
        branchId: true,
        channel: true,
        currencyCode: true,
        paymentStatus: true,
        fulfillmentStatus: true,
        paymentCollectionMode: true,
        totalSnapshot: true,
        payments: { select: { amount: true, status: true } },
      },
    });
    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    if (order.fulfillmentStatus === 'CANCELLED') {
      throw new AppError('Cancelled orders cannot receive payments', 400, 'ORDER_CANCELLED');
    }
    if (order.paymentStatus === 'REFUNDED') {
      throw new AppError('Refunded orders cannot receive new payments', 400, 'ORDER_REFUNDED');
    }
    if (order.paymentStatus === 'PAID') {
      throw new AppError('Order is already fully paid', 400, 'ORDER_ALREADY_PAID');
    }
    if (order.channel === 'POS_LOCAL') {
      throw new AppError('POS orders do not accept additional payments', 400, 'PAYMENT_NOT_ALLOWED');
    }
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new AppError('Payment amount must be positive', 400, 'INVALID_PAYMENT_AMOUNT');
    }

    const status = input.status ?? 'COMPLETED';
    if (status === 'COMPLETED') {
      const currentAmounts = calculateOrderPaymentAmounts(
        order.payments,
        roundMoney(order.totalSnapshot, order.currencyCode)
      );
      if (money(input.amount) > currentAmounts.balanceDue) {
        throw new AppError(
          'Payment amount exceeds the outstanding balance',
          400,
          'PAYMENT_EXCEEDS_BALANCE'
        );
      }
    }

    const payment = await createPaymentInTransaction(tx, {
      tenantId,
      branchId: order.branchId,
      orderId: order.id,
      amount: input.amount,
      currencyCode: order.currencyCode,
      method: input.method,
      status,
      reference: input.reference ?? null,
      notes: input.notes ?? null,
      createdByUserId: input.createdByUserId ?? null,
      idempotencyKey: input.idempotencyKey ?? null,
      paidAt: status === 'COMPLETED' ? new Date() : null,
    });

    const totals = await recalculateOrderPaymentStatus(tx, orderId, tenantId);
    if (totals.status === 'PAID') {
      const fullOrder = await tx.order.findFirst({ where: { id: orderId, tenantId }, include: { items: true } });
      const finalizesOnPayment =
        fullOrder &&
        (fullOrder.channel === 'WHATSAPP' ||
          (fullOrder.channel === 'WEB_CHECKOUT' && fullOrder.paymentCollectionMode !== 'CASH_ON_DELIVERY'));
      if (fullOrder && !fullOrder.finalizedAt && finalizesOnPayment) {
        await finalizeReservedStockInTransaction({
          tx, tenantId, branchId: fullOrder.branchId, orderId,
          items: fullOrder.items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
          userId: input.createdByUserId ?? null,
        });
        await tx.order.update({ where: { id: orderId }, data: { finalizedAt: new Date(), ...(fullOrder.fulfillmentStatus === 'PENDING' ? { fulfillmentStatus: 'CONFIRMED' } : {}) } });
      }
    }
    return { payment, ...totals };
  });
};

export const refundOrderPayment = async (
  tenantId: string,
  orderId: string,
  paymentId: string,
  input: {
    amount?: number;
    notes?: string | null;
    createdByUserId?: string | null;
    idempotencyKey?: string | null;
    branchId?: string | null;
  } = {}
) => {
  return prisma.$transaction(async (tx) => {
    const original = await tx.payment.findFirst({
      where: {
        id: paymentId,
        orderId,
        tenantId,
        ...(input.branchId ? { branchId: input.branchId } : {}),
      },
    });
    if (!original) throw new AppError('Payment not found', 404, 'PAYMENT_NOT_FOUND');
    if (original.status !== 'COMPLETED' || original.refundOfPaymentId) {
      throw new AppError('Payment cannot be refunded', 400, 'PAYMENT_NOT_REFUNDABLE');
    }

    const refunds = await tx.payment.findMany({
      where: { tenantId, refundOfPaymentId: paymentId, status: 'REFUNDED' },
      select: { amount: true },
    });
    const alreadyRefunded = money(refunds.reduce((sum, item) => sum + item.amount, 0));
    const remaining = money(Math.max(0, original.amount - alreadyRefunded));
    if (remaining <= 0) {
      throw new AppError('Payment is already fully refunded', 400, 'PAYMENT_ALREADY_REFUNDED');
    }

    const amount = input.amount === undefined ? remaining : money(input.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > remaining) {
      throw new AppError('Invalid refund amount', 400, 'INVALID_REFUND_AMOUNT');
    }

    const refund = await createPaymentInTransaction(tx, {
      tenantId,
      branchId: original.branchId,
      orderId,
      amount,
      currencyCode: original.currencyCode,
      method: original.method,
      status: 'REFUNDED',
      reference: original.reference,
      gateway: original.gateway,
      notes: input.notes ?? null,
      createdByUserId: input.createdByUserId ?? null,
      paidAt: new Date(),
      idempotencyKey: input.idempotencyKey ?? null,
      refundOfPaymentId: original.id,
    });

    const totals = await recalculateOrderPaymentStatus(tx, orderId, tenantId);
    return { refund, ...totals };
  });
};

export const getOrderPayments = async (
  tenantId: string,
  orderId: string,
  branchId?: string | null
) => {
  return prisma.payment.findMany({
    where: { tenantId, orderId, ...(branchId ? { branchId } : {}) },
    include: {
      createdByUser: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
};
