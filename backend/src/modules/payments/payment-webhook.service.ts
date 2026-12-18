import type { PaymentGatewayType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import { logAction } from '@/modules/audit/audit.service';
import { confirmOrder } from '@/modules/orders/order.service';
import { BillingContext, PaymentContext } from './payment-context';
import { registerBuiltinStrategies } from './builtin-strategies';
import { toOrderContext, type WebhookOrder } from './order-context';
import type { WebhookProcessResult } from './payment-types';

export type WebhookQuery = Record<string, string | undefined>;

export type WebhookRequest = {
  query: WebhookQuery;
  headers?: Record<string, string>;
  body?: unknown;
};

export type WebhookOutcome =
  | {
      accepted: true;
      orderId: string;
      tenantId: string;
      alreadyPaid: boolean;
      billingTask: Promise<void>;
    }
  | {
      accepted: false;
      status: number;
      code: string;
      message: string;
    };

const normalizeGateway = (value: string): string => {
  const normalized = value.toUpperCase().replace(/-/g, '_');
  return normalized === 'MERCADOPAGO' ? 'MERCADO_PAGO' : normalized;
};

const isPaymentGateway = (value: string): value is PaymentGatewayType =>
  value === 'LIBELULA' || value === 'CUCU' || value === 'MERCADO_PAGO';

const bodyRecord = (body: unknown): Record<string, unknown> =>
  body && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : {};

const getBodyValue = (request: WebhookRequest, ...keys: string[]): string | undefined => {
  const body = bodyRecord(request.body);
  for (const key of keys) {
    const value = body[key];
    if (value != null && typeof value !== 'object') return String(value);
  }
  return undefined;
};

const getTransactionId = (request: WebhookRequest): string | undefined => {
  const data = bodyRecord(bodyRecord(request.body).data);
  const candidate =
    request.query.transaction_id ??
    getBodyValue(request, 'transaction_id', 'transactionId') ??
    (data.id == null ? undefined : String(data.id));

  return candidate;
};

const reject = (status: number, code: string, message: string): WebhookOutcome => ({
  accepted: false,
  status,
  code,
  message,
});

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

export const logWebhookFailure = async (
  action: 'CONFIRM_FAILED' | 'BILLING_FAILED',
  tenantId: string,
  orderId: string,
  error: unknown
) => {
  const message = errorMessage(error);
  const code = error instanceof AppError ? error.code : 'UNKNOWN';
  console.error(`[webhook] ${action.toLowerCase()} for order ${orderId} (${code}):`, message);
  await logAction({
    tenantId,
    action,
    entity: 'Order',
    entityId: orderId,
    changes: { code, error: message },
  }).catch(() => undefined);
};

const noopBillingTask = Promise.resolve();

// Reclama el pago de forma idempotente y, si corresponde, confirma la orden
// (stock + Sale) y lanza la facturación asíncrona. Lo usan el webhook y la
// sincronización manual del Slice 11.
export const processPaidOrder = async (
  order: WebhookOrder,
  invoiceId: string | null,
  invoiceUrl: string | null
): Promise<{ claimed: boolean; billingTask: Promise<void> }> => {
  const claim = await prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: order.id, gatewayStatus: { not: 'paid' } },
      data: {
        gatewayStatus: 'paid',
        ...(invoiceId ? { billingInvoiceId: invoiceId } : {}),
        ...(invoiceUrl ? { billingInvoiceUrl: invoiceUrl } : {}),
      },
    });

    if (updated.count === 0) {
      return { claimed: false, nextStatus: order.status };
    }

    let nextStatus = order.status;
    if (order.status === 'pending' || order.status === 'contacted') {
      await tx.order.update({ where: { id: order.id }, data: { status: 'confirmed' } });
      nextStatus = 'confirmed';
    }

    return { claimed: true, nextStatus };
  });

  if (!claim.claimed) {
    return { claimed: false, billingTask: noopBillingTask };
  }

  if (claim.nextStatus === 'confirmed') {
    try {
      await confirmOrder(order.tenantId, order.id, order.representativeId);
    } catch (error) {
      await logWebhookFailure('CONFIRM_FAILED', order.tenantId, order.id, error);
    }
  } else if (claim.nextStatus === 'cancelled') {
    await logWebhookFailure(
      'CONFIRM_FAILED',
      order.tenantId,
      order.id,
      new AppError('Order is paid but was cancelled; confirmation skipped', 400, 'ORDER_CANCELLED')
    );
  }

  const billingTask = (async () => {
    try {
      registerBuiltinStrategies();
      const invoice = await BillingContext.emitInvoice(order.tenantId, toOrderContext(order));
      if (invoice) {
        await prisma.order.update({
          where: { id: order.id },
          data: {
            billingInvoiceId: invoice.invoiceId,
            billingInvoiceUrl: invoice.invoiceUrl,
          },
        });
      }
    } catch (error) {
      await logWebhookFailure('BILLING_FAILED', order.tenantId, order.id, error);
    }
  })();

  return { claimed: true, billingTask };
};

const handleMercadoPagoWebhook = async (request: WebhookRequest): Promise<WebhookOutcome> => {
  const tenantId = request.query.tenantId;
  if (!tenantId) {
    return reject(400, 'TENANT_REQUIRED', 'tenantId is required in the notification URL');
  }

  registerBuiltinStrategies();

  let result;
  try {
    result = await PaymentContext.processWebhook(tenantId, 'MERCADO_PAGO', request);
  } catch (error) {
    if (error instanceof AppError) {
      return reject(error.statusCode, error.code, error.message);
    }
    throw error;
  }

  if (!result.processed) {
    if (result.orderId) {
      return {
        accepted: true,
        orderId: result.orderId,
        tenantId,
        alreadyPaid: true,
        billingTask: noopBillingTask,
      };
    }
    return reject(400, 'PAYMENT_NOT_APPROVED', 'The MercadoPago payment is not approved');
  }

  if (!result.orderId) {
    return reject(400, 'PAYMENT_NOT_APPROVED', 'The MercadoPago payment has no external reference');
  }

  const order = await prisma.order.findFirst({
    where: { id: result.orderId, tenantId, paymentGateway: 'MERCADO_PAGO' },
    include: {
      tenant: { select: { active: true } },
      items: {
        include: {
          variant: {
            select: {
              codigoProductoSin: true,
              taxMetadata: true,
              product: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  if (!order) {
    return reject(400, 'ORDER_NOT_FOUND', 'No order matches the MercadoPago payment');
  }

  if (!order.tenant.active) {
    return reject(400, 'TENANT_INACTIVE', 'The tenant for this order is inactive');
  }

  if (order.gatewayStatus === 'paid') {
    return {
      accepted: true,
      orderId: order.id,
      tenantId: order.tenantId,
      alreadyPaid: true,
      billingTask: noopBillingTask,
    };
  }

  const processed = await processPaidOrder(order, null, null);

  return {
    accepted: true,
    orderId: order.id,
    tenantId: order.tenantId,
    alreadyPaid: !processed.claimed,
    billingTask: processed.billingTask,
  };
};

export const handlePaymentWebhook = async (
  gatewayParam: string,
  request: WebhookRequest
): Promise<WebhookOutcome> => {
  const gateway = normalizeGateway(gatewayParam);
  if (!isPaymentGateway(gateway)) {
    return reject(400, 'INVALID_GATEWAY', `Unknown payment gateway ${gatewayParam}`);
  }

  const { query } = request;
  const transactionId = getTransactionId(request);
  if (!transactionId) {
    return reject(400, 'INVALID_WEBHOOK_PAYLOAD', 'transaction_id is required');
  }

  if (gateway === 'MERCADO_PAGO') {
    return handleMercadoPagoWebhook(request);
  }

  const order = await prisma.order.findFirst({
    where: { gatewayTransactionId: transactionId, paymentGateway: gateway },
    include: {
      tenant: { select: { active: true } },
      items: {
        include: {
          variant: {
            select: {
              codigoProductoSin: true,
              taxMetadata: true,
              product: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  if (!order) {
    return reject(400, 'ORDER_NOT_FOUND', 'No order matches the provided transaction_id');
  }

  if (!order.tenant.active) {
    return reject(400, 'TENANT_INACTIVE', 'The tenant for this order is inactive');
  }

  if (order.gatewayStatus === 'paid') {
    return {
      accepted: true,
      orderId: order.id,
      tenantId: order.tenantId,
      alreadyPaid: true,
      billingTask: noopBillingTask,
    };
  }

  registerBuiltinStrategies();

  let verification: WebhookProcessResult;
  try {
    verification = await PaymentContext.processWebhook(order.tenantId, gateway, {
      query: {
        ...query,
        transaction_id: transactionId,
        identificador_deuda: order.id,
      },
      headers: request.headers,
      body: request.body,
    });
  } catch (error) {
    if (error instanceof AppError) {
      return reject(
        error.statusCode >= 500 ? 502 : error.statusCode,
        error.code,
        error.message
      );
    }
    return reject(502, 'PAYMENT_VERIFICATION_FAILED', 'Could not verify payment with gateway');
  }

  if (!verification.processed || verification.status !== 'paid') {
    return reject(400, 'PAYMENT_NOT_APPROVED', 'The gateway has not confirmed this payment');
  }

  const invoiceId = query.invoice_id ?? getBodyValue(request, 'invoice_id', 'invoiceId') ?? null;
  const invoiceUrl = query.invoice_url ?? getBodyValue(request, 'invoice_url', 'invoiceUrl') ?? null;

  const result = await processPaidOrder(order, invoiceId, invoiceUrl);

  if (!result.claimed) {
    return {
      accepted: true,
      orderId: order.id,
      tenantId: order.tenantId,
      alreadyPaid: true,
      billingTask: noopBillingTask,
    };
  }

  return {
    accepted: true,
    orderId: order.id,
    tenantId: order.tenantId,
    alreadyPaid: false,
    billingTask: result.billingTask,
  };
};
