import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import { assertGatewayAllowed, getEffectiveTenantContext } from '@/modules/countries/country.service';
import { PaymentContext } from './payment-context';
import { getActivePaymentCredentials } from './payment-config.service';
import { registerBuiltinStrategies } from './builtin-strategies';
import type { OrderContext } from './payment-types';

const PAYABLE_ORDER_STATUSES = ['pending', 'contacted', 'confirmed'];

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
  gatewayStatus: string | null;
  qrUrl: string | null;
  paymentUrl: string | null;
  billingInvoiceId: string | null;
  billingInvoiceUrl: string | null;
};

export const getCheckoutStatus = async (
  tenantId: string,
  orderId: string
): Promise<CheckoutStatusView> => {
  const order = await prisma.order.findFirst({
    where: { id: orderId, tenantId },
    select: {
      id: true,
      status: true,
      gatewayStatus: true,
      gatewayQrUrl: true,
      gatewayPaymentUrl: true,
      billingInvoiceId: true,
      billingInvoiceUrl: true,
    },
  });

  if (!order) {
    throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
  }

  return {
    orderId: order.id,
    status: order.status,
    gatewayStatus: order.gatewayStatus,
    qrUrl: order.gatewayQrUrl,
    paymentUrl: order.gatewayPaymentUrl,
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
    customerName: string;
    customerPhone: string;
    items: Array<{
      skuSnapshot: string;
      quantity: number;
      unitPriceSnapshot: number;
      variant: {
        taxMetadata: unknown;
        product: { name: string };
      };
    }>;
  },
  customerEmail: string,
  customerNit?: string | null
): OrderContext => ({
  id: order.id,
  tenantId: order.tenantId,
  totalSnapshot: order.totalSnapshot,
  currencyCode: order.currencyCode,
  customerName: order.customerName,
  customerPhone: order.customerPhone,
  customerEmail,
  customerNit: customerNit ?? null,
  lines: order.items.map((item) => ({
    sku: item.skuSnapshot,
    description: `${item.variant.product.name} (${item.skuSnapshot})`,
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
      items: {
        include: { variant: { include: { product: true } } },
      },
    },
  });

  if (!order) {
    throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
  }

  if (order.gatewayStatus === 'paid') {
    throw new AppError('Order is already paid', 400, 'ORDER_ALREADY_PAID');
  }

  if (!PAYABLE_ORDER_STATUSES.includes(order.status)) {
    throw new AppError(
      'Order is not payable in its current status',
      400,
      'ORDER_NOT_PAYABLE'
    );
  }

  const { country } = await getEffectiveTenantContext(tenantId);
  const activeConfig = await getActivePaymentCredentials(tenantId);

  if (!activeConfig) {
    throw new AppError(
      'No active payment configuration for this tenant',
      400,
      'PAYMENT_NOT_CONFIGURED'
    );
  }

  assertGatewayAllowed(country, activeConfig.gateway);

  if (order.paymentGateway && order.paymentGateway !== activeConfig.gateway) {
    throw new AppError(
      'Order payment gateway does not match the active payment configuration',
      400,
      'PAYMENT_GATEWAY_MISMATCH'
    );
  }

  if (order.gatewayStatus === 'initiated' && order.gatewayTransactionId) {
    if (!order.paymentGateway) {
      await prisma.order.update({
        where: { id: order.id },
        data: { paymentGateway: activeConfig.gateway },
      });
    }

    return {
      orderId: order.id,
      customerEmail,
      gatewayTransactionId: order.gatewayTransactionId,
      qrUrl: order.gatewayQrUrl ?? null,
      paymentUrl: order.gatewayPaymentUrl ?? null,
      gatewayStatus: 'initiated',
    };
  }

  registerBuiltinStrategies();

  const result = await PaymentContext.createPayment(
    tenantId,
    toOrderContext(order, customerEmail, customerNit)
  );

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: {
      customerEmail,
      customerNit: customerNit ?? order.customerNit,
      paymentGateway: activeConfig.gateway,
      gatewayTransactionId: result.gatewayTransactionId,
      gatewayStatus: 'initiated',
      gatewayQrUrl: result.qrUrl ?? null,
      gatewayPaymentUrl: result.paymentUrl ?? null,
    },
  });

  return {
    orderId: updated.id,
    customerEmail,
    gatewayTransactionId: updated.gatewayTransactionId!,
    qrUrl: updated.gatewayQrUrl ?? null,
    paymentUrl: updated.gatewayPaymentUrl ?? null,
    gatewayStatus: updated.gatewayStatus ?? 'initiated',
  };
};
