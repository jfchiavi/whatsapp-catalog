import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import { roundMoney } from '@/lib/money';
import { assertGatewayAllowed, getEffectiveTenantContext } from '@/modules/countries/country.service';
import { PaymentContext } from './payment-context';
import { getActivePaymentCredentials } from './payment-config.service';
import { registerBuiltinStrategies } from './builtin-strategies';
import {
  calculateOrderPaymentAmounts,
  createPaymentInTransaction,
} from './payment.service';
import type { OrderContext } from './payment-types';

export type CheckoutResult = {
  orderId: string;
  customerEmail: string;
  gatewayTransactionId: string;
  qrUrl: string | null;
  paymentUrl: string | null;
  gatewayStatus: string;
};

export type CheckoutStatusView = {
  orderId: string;
  status: string;
  paymentStatus: string;
  gatewayStatus: string | null;
  qrUrl: string | null;
  paymentUrl: string | null;
  billingInvoiceId: string | null;
  billingInvoiceUrl: string | null;
};

const toGatewayStatus = (
  paymentStatus: string,
  payments: Array<{ status: string }>
): string | null => {
  if (paymentStatus === 'PAID' || paymentStatus === 'REFUNDED') return 'paid';
  if (payments.some((payment) => payment.status === 'PENDING')) return 'initiated';
  if (payments.some((payment) => payment.status === 'FAILED')) return 'failed';
  if (payments.some((payment) => payment.status === 'COMPLETED')) return 'paid';
  return null;
};

export const getCheckoutStatus = async (
  tenantId: string,
  orderId: string
): Promise<CheckoutStatusView> => {
  const order = await prisma.order.findFirst({
    where: { id: orderId, tenantId },
    include: {
      payments: { orderBy: { createdAt: 'desc' } },
    },
  });
  if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

  const latest = order.payments[0] ?? null;
  return {
    orderId: order.id,
    status: order.fulfillmentStatus.toLowerCase(),
    paymentStatus: order.paymentStatus,
    gatewayStatus: toGatewayStatus(order.paymentStatus, order.payments),
    qrUrl: latest?.gatewayQrUrl ?? null,
    paymentUrl: latest?.gatewayPaymentUrl ?? null,
    billingInvoiceId: order.billingInvoiceId,
    billingInvoiceUrl: order.billingInvoiceUrl,
  };
};

const toOrderContext = (
  order: {
    id: string;
    tenantId: string;
    totalSnapshot: number;
    currencyCode: string;
    customerName: string | null;
    customerPhone: string | null;
    items: Array<{
      skuSnapshot: string;
      productNameSnapshot: string | null;
      quantity: number;
      unitPriceSnapshot: number;
      variant: {
        taxMetadata: unknown;
        product: { name: string };
      };
    }>;
  },
  amount: number,
  customerEmail: string,
  customerNit?: string | null
): OrderContext => ({
  id: order.id,
  tenantId: order.tenantId,
  totalSnapshot: amount,
  currencyCode: order.currencyCode,
  customerName: order.customerName ?? 'Cliente',
  customerPhone: order.customerPhone ?? '',
  customerEmail,
  customerNit: customerNit ?? null,
  lines: order.items.map((item) => ({
    sku: item.skuSnapshot,
    description: `${item.productNameSnapshot ?? item.variant.product.name} (${item.skuSnapshot})`,
    quantity: item.quantity,
    unitPrice: item.unitPriceSnapshot,
    taxMetadata:
      item.variant.taxMetadata &&
      typeof item.variant.taxMetadata === 'object' &&
      !Array.isArray(item.variant.taxMetadata)
        ? (item.variant.taxMetadata as Record<string, unknown>)
        : null,
  })),
});

export const initiateCheckout = async (
  tenantId: string,
  orderId: string,
  customerEmail: string,
  customerNit?: string
): Promise<CheckoutResult> => {
  const order = await prisma.order.findFirst({
    where: { id: orderId, tenantId },
    include: {
      items: { include: { variant: { include: { product: true } } } },
      payments: { orderBy: { createdAt: 'desc' } },
    },
  });
  if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
  if (order.paymentStatus === 'PAID' || order.paymentStatus === 'REFUNDED') {
    throw new AppError('Order is already paid', 400, 'ORDER_ALREADY_PAID');
  }
  if (order.fulfillmentStatus === 'CANCELLED' || order.fulfillmentStatus === 'DELIVERED') {
    throw new AppError('Order is not payable in its current status', 400, 'ORDER_NOT_PAYABLE');
  }
  if (order.paymentCollectionMode === 'CASH_ON_DELIVERY') {
    throw new AppError('Cash on delivery orders cannot use online checkout', 400, 'ORDER_NOT_PAYABLE');
  }

  const { country } = await getEffectiveTenantContext(tenantId);
  const activeConfig = await getActivePaymentCredentials(tenantId);
  if (!activeConfig) {
    throw new AppError('No active payment configuration for this tenant', 400, 'PAYMENT_NOT_CONFIGURED');
  }
  assertGatewayAllowed(country, activeConfig.gateway);

  const existingPending = order.payments.find(
    (payment) =>
      payment.status === 'PENDING' &&
      payment.gateway === activeConfig.gateway &&
      payment.gatewayTransactionId
  );
  if (existingPending?.gatewayTransactionId) {
    return {
      orderId: order.id,
      customerEmail,
      gatewayTransactionId: existingPending.gatewayTransactionId,
      qrUrl: existingPending.gatewayQrUrl ?? null,
      paymentUrl: existingPending.gatewayPaymentUrl ?? null,
      gatewayStatus: 'initiated',
    };
  }

  const amounts = calculateOrderPaymentAmounts(
    order.payments,
    roundMoney(order.totalSnapshot, order.currencyCode)
  );
  const amount = amounts.balanceDue > 0 ? amounts.balanceDue : order.totalSnapshot;

  registerBuiltinStrategies();
  const result = await PaymentContext.createPayment(
    tenantId,
    toOrderContext(order, amount, customerEmail, customerNit)
  );

  const payment = await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: order.id },
      data: {
        customerEmail,
        customerNit: customerNit ?? order.customerNit,
      },
    });
    return createPaymentInTransaction(tx, {
      tenantId,
      branchId: order.branchId,
      orderId: order.id,
      amount,
      currencyCode: order.currencyCode,
      method: 'QR_GATEWAY',
      status: 'PENDING',
      gateway: activeConfig.gateway,
      gatewayTransactionId: result.gatewayTransactionId,
      gatewayQrUrl: result.qrUrl ?? null,
      gatewayPaymentUrl: result.paymentUrl ?? null,
    });
  });

  return {
    orderId: order.id,
    customerEmail,
    gatewayTransactionId: payment.gatewayTransactionId!,
    qrUrl: payment.gatewayQrUrl ?? null,
    paymentUrl: payment.gatewayPaymentUrl ?? null,
    gatewayStatus: 'initiated',
  };
};
