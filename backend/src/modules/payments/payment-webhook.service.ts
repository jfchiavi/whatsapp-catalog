import type { PaymentGatewayType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import { logAction } from '@/modules/audit/audit.service';
import { finalizeReservedStockInTransaction } from '@/modules/stock/stock.service';
import { PaymentContext } from './payment-context';
import { registerBuiltinStrategies } from './builtin-strategies';
import {
  calculateOrderPaymentAmounts,
  createPaymentInTransaction,
  recalculateOrderPaymentStatus,
} from './payment.service';
import { retryOrderBilling } from './billing.service';

export type WebhookRequest = {
  query: Record<string, string | undefined>;
  headers?: Record<string, string>;
  body?: unknown;
};

export type WebhookOutcome = {
  accepted: boolean;
  status: number;
  code?: string;
  message?: string;
  orderId?: string;
  tenantId?: string;
  alreadyPaid?: boolean;
  billingTask: Promise<void>;
};

const noopBillingTask = Promise.resolve();

const reject = (status: number, code: string, message: string): WebhookOutcome => ({
  accepted: false,
  status,
  code,
  message,
  billingTask: noopBillingTask,
});

const normalizeGateway = (value: string): PaymentGatewayType | null => {
  const normalized = value.trim().toUpperCase();
  if (normalized === 'LIBELULA') return 'LIBELULA';
  if (normalized === 'CUCU') return 'CUCU';
  if (normalized === 'MERCADO_PAGO' || normalized === 'MERCADOPAGO') return 'MERCADO_PAGO';
  return null;
};

const bodyValue = (body: unknown, keys: string[]): string | undefined => {
  if (!body || typeof body !== 'object') return undefined;
  const record = body as Record<string, unknown>;
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' || typeof value === 'number') return String(value);
  }
  const data = record.data;
  if (data && typeof data === 'object') {
    const nested = data as Record<string, unknown>;
    for (const key of keys) {
      const value = nested[key];
      if (typeof value === 'string' || typeof value === 'number') return String(value);
    }
  }
  return undefined;
};

const getTransactionId = (request: WebhookRequest) =>
  request.query.transaction_id ??
  request.query.id ??
  request.query['data.id'] ??
  bodyValue(request.body, ['transaction_id', 'transactionId', 'id']);

const logWebhookFailure = async (
  action: 'CONFIRM_FAILED' | 'BILLING_FAILED',
  tenantId: string,
  orderId: string,
  error: unknown
) => {
  const message = error instanceof Error ? error.message : String(error);
  const code = error instanceof AppError ? error.code : 'UNKNOWN';
  await logAction({
    tenantId,
    action,
    entity: 'Order',
    entityId: orderId,
    changes: { code, error: message },
  }).catch(() => undefined);
};

export const processPaidOrder = async (input: {
  orderId: string;
  tenantId: string;
  gateway: PaymentGatewayType;
  gatewayTransactionId: string;
  gatewayEventId?: string | null;
  amount?: number | null;
  paidAt?: Date | null;
  invoiceId?: string | null;
  invoiceUrl?: string | null;
}): Promise<{ claimed: boolean; orderId: string; billingTask: Promise<void> }> => {
  const result = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: input.orderId, tenantId: input.tenantId },
      include: {
        tenant: { select: { active: true } },
        items: true,
        payments: true,
      },
    });
    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    if (!order.tenant.active) throw new AppError('Tenant is inactive', 400, 'TENANT_INACTIVE');
    if (order.fulfillmentStatus === 'CANCELLED') {
      throw new AppError('Order is cancelled', 400, 'ORDER_CANCELLED');
    }

    const existingPayment = order.payments.find(
      (payment) =>
        payment.gateway === input.gateway &&
        payment.gatewayTransactionId === input.gatewayTransactionId
    ) ?? order.payments.find(
      (payment) => payment.gateway === input.gateway && payment.status === 'PENDING'
    );

    if (existingPayment?.status === 'COMPLETED' && order.paymentStatus === 'PAID') {
      return { claimed: false, billingNeeded: false };
    }

    if (existingPayment) {
      await tx.payment.update({
        where: { id: existingPayment.id },
        data: {
          status: 'COMPLETED',
          amount: input.amount !== undefined && input.amount !== null ? input.amount : existingPayment.amount,
          gatewayTransactionId: input.gatewayTransactionId,
          gatewayEventId: input.gatewayEventId ?? existingPayment.gatewayEventId,
          paidAt: input.paidAt ?? new Date(),
        },
      });
    } else {
      await createPaymentInTransaction(tx, {
        tenantId: order.tenantId,
        branchId: order.branchId,
        orderId: order.id,
        amount: input.amount ?? order.totalSnapshot,
        currencyCode: order.currencyCode,
        method: 'QR_GATEWAY',
        status: 'COMPLETED',
        gateway: input.gateway,
        gatewayTransactionId: input.gatewayTransactionId,
        gatewayEventId: input.gatewayEventId ?? null,
        reference: input.gatewayTransactionId,
        paidAt: input.paidAt ?? new Date(),
      });
    }

    const totals = await recalculateOrderPaymentStatus(tx, order.id, order.tenantId);

    if (totals.status === 'PAID' && !order.finalizedAt && order.channel !== 'POS_LOCAL') {
      await finalizeReservedStockInTransaction({
        tx,
        tenantId: order.tenantId,
        branchId: order.branchId,
        orderId: order.id,
        items: order.items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
        userId: order.representativeId,
      });
      await tx.order.update({
        where: { id: order.id },
        data: {
          finalizedAt: new Date(),
          ...(order.fulfillmentStatus === 'PENDING' ? { fulfillmentStatus: 'CONFIRMED' } : {}),
          ...(input.invoiceId ? { billingInvoiceId: input.invoiceId } : {}),
          ...(input.invoiceUrl ? { billingInvoiceUrl: input.invoiceUrl } : {}),
        },
      });
    } else if (input.invoiceId || input.invoiceUrl) {
      await tx.order.update({
        where: { id: order.id },
        data: {
          ...(input.invoiceId ? { billingInvoiceId: input.invoiceId } : {}),
          ...(input.invoiceUrl ? { billingInvoiceUrl: input.invoiceUrl } : {}),
        },
      });
    }

    return {
      claimed: true,
      billingNeeded: totals.status === 'PAID' && !order.billingInvoiceId && !input.invoiceId,
    };
  });

  const billingTask = (async () => {
    if (!result.billingNeeded) return;
    try {
      await retryOrderBilling(input.tenantId, input.orderId);
    } catch (error) {
      await logWebhookFailure('BILLING_FAILED', input.tenantId, input.orderId, error);
    }
  })();

  return { claimed: result.claimed, orderId: input.orderId, billingTask };
};

const handleMercadoPagoWebhook = async (request: WebhookRequest): Promise<WebhookOutcome> => {
  const tenantId = request.query.tenantId;
  if (!tenantId) return reject(400, 'TENANT_REQUIRED', 'tenantId is required in the notification URL');

  registerBuiltinStrategies();
  let processed;
  try {
    processed = await PaymentContext.processWebhook(tenantId, 'MERCADO_PAGO', request);
  } catch (error) {
    if (error instanceof AppError) return reject(error.statusCode, error.code, error.message);
    return reject(502, 'PAYMENT_VERIFICATION_FAILED', 'Could not verify MercadoPago payment');
  }

  if (!processed.processed) {
    if (processed.orderId) {
      return { accepted: true, status: 200, orderId: processed.orderId, tenantId, alreadyPaid: true, billingTask: noopBillingTask };
    }
    return reject(400, 'PAYMENT_NOT_APPROVED', 'The MercadoPago payment is not approved');
  }
  if (!processed.orderId) {
    return reject(400, 'PAYMENT_NOT_APPROVED', 'The MercadoPago payment has no external reference');
  }

  try {
    const paymentResult = await processPaidOrder({
      orderId: processed.orderId,
      tenantId,
      gateway: 'MERCADO_PAGO',
      gatewayTransactionId: processed.gatewayTransactionId ?? getTransactionId(request) ?? processed.orderId,
      gatewayEventId: getTransactionId(request),
      amount: null,
      invoiceId: processed.invoiceId ?? null,
      invoiceUrl: processed.invoiceUrl ?? null,
    });
    return {
      accepted: true,
      status: 200,
      orderId: paymentResult.orderId,
      tenantId,
      alreadyPaid: !paymentResult.claimed,
      billingTask: paymentResult.billingTask,
    };
  } catch (error) {
    if (error instanceof AppError) return reject(error.statusCode, error.code, error.message);
    return reject(500, 'INTERNAL_ERROR', 'Could not process MercadoPago payment');
  }
};

export const handlePaymentWebhook = async (
  gatewayParam: string,
  request: WebhookRequest
): Promise<WebhookOutcome> => {
  const gateway = normalizeGateway(gatewayParam);
  if (!gateway) return reject(400, 'INVALID_GATEWAY', `Unknown payment gateway ${gatewayParam}`);
  if (gateway === 'MERCADO_PAGO') return handleMercadoPagoWebhook(request);

  const transactionId = getTransactionId(request);
  if (!transactionId) return reject(400, 'INVALID_WEBHOOK_PAYLOAD', 'transaction_id is required');

  const payment = await prisma.payment.findFirst({
    where: { gateway, gatewayTransactionId: transactionId },
    include: { order: { select: { id: true, tenantId: true } } },
  });

  let orderId = payment?.orderId;
  let tenantId = payment?.order.tenantId;
  if (!orderId) {
    const identifier = request.query.identificador_deuda ?? bodyValue(request.body, ['identificador_deuda']);
    if (identifier) {
      const order = await prisma.order.findFirst({ where: { id: identifier }, select: { id: true, tenantId: true } });
      orderId = order?.id;
      tenantId = order?.tenantId;
    }
  }
  if (!orderId || !tenantId) return reject(400, 'ORDER_NOT_FOUND', 'No order matches the provided transaction_id');

  registerBuiltinStrategies();
  let verification;
  try {
    verification = await PaymentContext.processWebhook(tenantId, gateway, {
      query: { ...request.query, transaction_id: transactionId, identificador_deuda: orderId },
      headers: request.headers,
      body: request.body,
    });
  } catch (error) {
    if (error instanceof AppError) {
      return reject(error.statusCode >= 500 ? 502 : error.statusCode, error.code, error.message);
    }
    return reject(502, 'PAYMENT_VERIFICATION_FAILED', 'Could not verify payment with gateway');
  }

  if (!verification.processed || verification.status !== 'paid') {
    return reject(400, 'PAYMENT_NOT_APPROVED', 'The gateway has not confirmed this payment');
  }

  const invoiceId = request.query.invoice_id ?? bodyValue(request.body, ['invoice_id', 'invoiceId']) ?? null;
  const invoiceUrl = request.query.invoice_url ?? bodyValue(request.body, ['invoice_url', 'invoiceUrl']) ?? null;

  try {
    const result = await processPaidOrder({
      orderId,
      tenantId,
      gateway,
      gatewayTransactionId: transactionId,
      gatewayEventId: bodyValue(request.body, ['event_id', 'eventId']) ?? null,
      amount: null,
      paidAt: null,
      invoiceId,
      invoiceUrl,
    });
    return {
      accepted: true,
      status: 200,
      orderId,
      tenantId,
      alreadyPaid: !result.claimed,
      billingTask: result.billingTask,
    };
  } catch (error) {
    if (error instanceof AppError) return reject(error.statusCode, error.code, error.message);
    return reject(500, 'INTERNAL_ERROR', 'Could not process payment');
  }
};
