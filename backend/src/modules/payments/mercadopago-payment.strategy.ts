import { createHmac, timingSafeEqual } from 'crypto';
import { AppError } from '@/lib/errors';
import type { IPaymentStrategy } from './payment-strategy';
import type {
  CreatePaymentResult,
  OrderContext,
  PaymentGatewayCredentials,
  WebhookParams,
  WebhookProcessResult,
} from './payment-types';

const MERCADOPAGO_PREFERENCES_URL = 'https://api.mercadopago.com/checkout/preferences';
const MERCADOPAGO_PAYMENTS_URL = 'https://api.mercadopago.com/v1/payments';

type MercadoPagoPreferenceResponse = {
  id?: string | number;
  init_point?: string;
  message?: string;
};

type MercadoPagoPaymentResponse = {
  id?: string | number;
  status?: string;
  external_reference?: string | null;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const getAppBaseUrl = (): string => {
  const baseUrl = process.env.APP_BASE_URL;
  if (!baseUrl) {
    throw new AppError('APP_BASE_URL is not configured', 500, 'APP_BASE_URL_MISSING');
  }
  return baseUrl.replace(/\/$/, '');
};

const requireCredential = (
  config: PaymentGatewayCredentials,
  key: string
): string => {
  const value = config.credentials[key];
  if (!value) {
    throw new AppError(
      `MercadoPago credential ${key} is not configured`,
      500,
      'PAYMENT_CREDENTIALS_MISSING'
    );
  }
  return value;
};

const getPaymentId = (params: WebhookParams): string | undefined => {
  const body = isRecord(params.body) ? params.body : {};
  const data = isRecord(body.data) ? body.data : {};
  const candidate = params.query['data.id'] ?? data.id;
  return candidate == null ? undefined : String(candidate);
};

const getHeader = (params: WebhookParams, name: string): string | undefined => {
  const headers = params.headers ?? {};
  return headers[name] ?? headers[name.toLowerCase()];
};

const verifySignature = (
  params: WebhookParams,
  paymentId: string,
  webhookSecret: string
): void => {
  const signature = getHeader(params, 'x-signature');
  const requestId = getHeader(params, 'x-request-id');

  if (!signature || !requestId) {
    throw new AppError('Invalid webhook signature', 400, 'INVALID_WEBHOOK_SIGNATURE');
  }

  const parts = Object.fromEntries(
    signature
      .split(',')
      .map((part) => part.trim().split('='))
      .filter((entry) => entry.length === 2)
  );
  const ts = parts.ts;
  const receivedHash = parts.v1;

  if (!ts || !receivedHash) {
    throw new AppError('Invalid webhook signature', 400, 'INVALID_WEBHOOK_SIGNATURE');
  }

  const manifest = `id:${paymentId};request-id:${requestId};ts:${ts};`;
  const expectedHash = createHmac('sha256', webhookSecret).update(manifest).digest('hex');
  const expected = Buffer.from(expectedHash, 'hex');
  const received = Buffer.from(receivedHash, 'hex');

  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    throw new AppError('Invalid webhook signature', 400, 'INVALID_WEBHOOK_SIGNATURE');
  }
};

const fetchPayment = async (
  accessToken: string,
  paymentId: string
): Promise<MercadoPagoPaymentResponse> => {
  let response: Response;
  try {
    response = await fetch(`${MERCADOPAGO_PAYMENTS_URL}/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  } catch {
    throw new AppError('Payment gateway is unreachable', 502, 'GATEWAY_UNREACHABLE');
  }

  if (!response.ok) {
    throw new AppError(
      `Payment gateway responded with status ${response.status}`,
      502,
      'GATEWAY_ERROR'
    );
  }

  return (await response.json()) as MercadoPagoPaymentResponse;
};

export class MercadoPagoPaymentStrategy implements IPaymentStrategy {
  async createPayment(
    order: OrderContext,
    config: PaymentGatewayCredentials
  ): Promise<CreatePaymentResult> {
    const accessToken = requireCredential(config, 'accessToken');
    const baseUrl = getAppBaseUrl();
    const currencyCode = order.currencyCode ?? 'ARS';
    const paymentResultUrl = `${baseUrl}/?orderId=${encodeURIComponent(order.id)}`;

    const payload = {
      items: order.lines.map((line) => ({
        id: line.sku,
        title: line.description,
        quantity: line.quantity,
        unit_price: line.unitPrice,
        currency_id: currencyCode,
      })),
      external_reference: order.id,
      notification_url: `${baseUrl}/api/webhooks/payments/mercadopago?tenantId=${encodeURIComponent(order.tenantId)}`,
      back_urls: {
        success: `${paymentResultUrl}&payment=success`,
        failure: `${paymentResultUrl}&payment=failure`,
        pending: `${paymentResultUrl}&payment=pending`,
      },
      auto_return: 'approved',
      ...(order.customerEmail
        ? { payer: { email: order.customerEmail, name: order.customerName } }
        : {}),
    };

    let response: Response;
    try {
      response = await fetch(MERCADOPAGO_PREFERENCES_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
    } catch {
      throw new AppError('Payment gateway is unreachable', 502, 'GATEWAY_UNREACHABLE');
    }

    if (!response.ok) {
      throw new AppError(
        `Payment gateway responded with status ${response.status}`,
        502,
        'GATEWAY_ERROR'
      );
    }

    const data = (await response.json()) as MercadoPagoPreferenceResponse;

    if (data.id == null || !data.init_point) {
      console.error('[mercadopago] preference rejected:', data.message ?? 'unknown error');
      throw new AppError('Payment gateway rejected the preference', 502, 'GATEWAY_ERROR');
    }

    return {
      gatewayTransactionId: String(data.id),
      qrUrl: null,
      paymentUrl: data.init_point,
      status: 'initiated',
    };
  }

  async processWebhook(
    params: WebhookParams,
    config: PaymentGatewayCredentials
  ): Promise<WebhookProcessResult> {
    const paymentId = getPaymentId(params);
    if (!paymentId) {
      return { processed: false, status: 'failed' };
    }

    const webhookSecret = requireCredential(config, 'webhookSecret');
    verifySignature(params, paymentId, webhookSecret);

    const accessToken = requireCredential(config, 'accessToken');
    const payment = await fetchPayment(accessToken, paymentId);
    const gatewayTransactionId = String(payment.id ?? paymentId);

    if (payment.status !== 'approved') {
      return {
        processed: false,
        status: payment.status === 'rejected' ? 'failed' : 'initiated',
        orderId: payment.external_reference ?? undefined,
        gatewayTransactionId,
        raw: payment,
      };
    }

    if (!payment.external_reference) {
      return { processed: false, status: 'failed', gatewayTransactionId, raw: payment };
    }

    return {
      processed: true,
      status: 'paid',
      orderId: payment.external_reference,
      gatewayTransactionId,
      raw: payment,
    };
  }
}
