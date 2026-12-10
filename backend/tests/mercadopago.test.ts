import { createHmac } from 'crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { prisma } from '../src/lib/prisma';
import { savePaymentConfig } from '../src/modules/payments/payment-config.service';
import { MercadoPagoPaymentStrategy } from '../src/modules/payments/mercadopago-payment.strategy';
import { POST as webhookPOST } from '../src/app/api/webhooks/payments/[gateway]/route';
import { POST as checkoutPOST } from '../src/app/api/checkout/route';

describe('MercadoPago Checkout Pro', () => {
  const suffix = Date.now().toString();
  const tenantId = `test-mp-${suffix}`;
  const accessToken = `mp-access-${suffix}`;
  const webhookSecret = `mp-secret-${suffix}`;

  const fetchMock = vi.fn();

  let branchId: string;
  let variantId: string;
  let orderWebhookId: string;
  let orderInvalidSignatureId: string;

  const createOrder = async (txId: string | null, totalSnapshot = 200) => {
    const order = await prisma.order.create({
      data: {
        tenantId,
        branchId,
        customerName: 'Cliente MercadoPago',
        customerPhone: '5491112345678',
        customerEmail: `mp-${suffix}@test.com`,
        status: 'pending',
        currencyCode: 'ARS',
        totalSnapshot,
        whatsappMessage: 'msg',
        whatsappUrl: 'https://wa.me/5491112345678',
        paymentGateway: 'MERCADO_PAGO',
        gatewayStatus: txId ? 'initiated' : null,
        gatewayTransactionId: txId,
        items: {
          create: {
            variantId,
            quantity: 2,
            unitPriceSnapshot: totalSnapshot / 2,
            skuSnapshot: `SKU-MP-${suffix}`,
            attributesSnapshot: {},
            tenantId,
          },
        },
      },
    });
    return order.id;
  };

  const sign = (paymentId: string, requestId: string, ts: string, secret: string) => {
    const manifest = `id:${paymentId};request-id:${requestId};ts:${ts};`;
    return createHmac('sha256', secret).update(manifest).digest('hex');
  };

  const postCheckout = (orderId: string, customerEmail: string) =>
    checkoutPOST(
      new NextRequest('http://localhost/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Tenant-ID': tenantId },
        body: JSON.stringify({ orderId, customerEmail }),
      })
    );

  const postWebhook = (
    paymentId: string,
    {
      secret = webhookSecret,
      requestId = 'request-1',
      ts = '1700000000',
    }: { secret?: string; requestId?: string; ts?: string } = {}
  ) => {
    const signature = sign(paymentId, requestId, ts, secret);
    return webhookPOST(
      new NextRequest(
        `http://localhost/api/webhooks/payments/mercadopago?tenantId=${tenantId}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-signature': `ts=${ts},v1=${signature}`,
            'x-request-id': requestId,
          },
          body: JSON.stringify({
            action: 'payment.updated',
            type: 'payment',
            data: { id: paymentId },
          }),
        }
      ),
      { params: Promise.resolve({ gateway: 'mercadopago' }) }
    );
  };

  beforeAll(async () => {
    process.env.APP_BASE_URL = 'http://localhost:3000';
    vi.stubGlobal('fetch', fetchMock);

    await prisma.tenant.create({
      data: { id: tenantId, name: 'MercadoPago Tenant', slug: `mp-${suffix}`, countryCode: 'AR' },
    });
    await savePaymentConfig(tenantId, {
      gateway: 'MERCADO_PAGO',
      credentials: { accessToken, webhookSecret },
      isActive: true,
    });

    const branch = await prisma.branch.create({
      data: { name: 'Sucursal MercadoPago', type: 'physical', tenantId },
    });
    branchId = branch.id;

    const product = await prisma.product.create({
      data: { name: 'Producto MercadoPago', tenantId },
    });
    const variant = await prisma.variant.create({
      data: { productId: product.id, tenantId, sku: `MP-${suffix}`, price: 100, cost: 40 },
    });
    variantId = variant.id;

    await prisma.stock.create({
      data: { variantId, branchId, tenantId, quantity: 10 },
    });

    orderWebhookId = await createOrder(`pref-${suffix}`);
    orderInvalidSignatureId = await createOrder(`pref-invalid-${suffix}`);
  });

  beforeEach(() => {
    fetchMock.mockReset();
  });

  afterAll(async () => {
    vi.unstubAllGlobals();
    await prisma.auditLog.deleteMany({ where: { tenantId } });
    await prisma.saleItem.deleteMany({ where: { tenantId } });
    await prisma.sale.deleteMany({ where: { tenantId } });
    await prisma.stockMovement.deleteMany({ where: { tenantId } });
    await prisma.order.deleteMany({ where: { tenantId } });
    await prisma.stock.deleteMany({ where: { tenantId } });
    await prisma.variant.deleteMany({ where: { tenantId } });
    await prisma.product.deleteMany({ where: { tenantId } });
    await prisma.branch.deleteMany({ where: { tenantId } });
    await prisma.tenantPaymentConfig.deleteMany({ where: { tenantId } });
    await prisma.tenant.deleteMany({ where: { id: tenantId } });
    await prisma.$disconnect();
  });

  it('creates a Checkout Pro preference with items, currency and tenant notification URL', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        id: `preference-${suffix}`,
        init_point: `https://mercadopago.test/checkout/${suffix}`,
      }),
    });

    const strategy = new MercadoPagoPaymentStrategy();
    const result = await strategy.createPayment(
      {
        id: `order-${suffix}`,
        tenantId,
        totalSnapshot: 200,
        currencyCode: 'ARS',
        customerName: 'Cliente MercadoPago',
        customerPhone: '5491112345678',
        customerEmail: `mp-${suffix}@test.com`,
        lines: [
          { sku: `SKU-MP-${suffix}`, description: 'Producto MercadoPago', quantity: 2, unitPrice: 100 },
        ],
      },
      {
        gateway: 'MERCADO_PAGO',
        credentials: { accessToken, webhookSecret },
      }
    );

    expect(result).toEqual({
      gatewayTransactionId: `preference-${suffix}`,
      qrUrl: null,
      paymentUrl: `https://mercadopago.test/checkout/${suffix}`,
      status: 'initiated',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.mercadopago.com/checkout/preferences');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe(`Bearer ${accessToken}`);

    const payload = JSON.parse(init.body);
    expect(payload).toMatchObject({
      external_reference: `order-${suffix}`,
      notification_url: `http://localhost:3000/api/webhooks/payments/mercadopago?tenantId=${tenantId}`,
      back_urls: {
        success: `http://localhost:3000/?orderId=order-${suffix}&payment=success`,
        failure: `http://localhost:3000/?orderId=order-${suffix}&payment=failure`,
        pending: `http://localhost:3000/?orderId=order-${suffix}&payment=pending`,
      },
      payer: { email: `mp-${suffix}@test.com`, name: 'Cliente MercadoPago' },
      items: [
        {
          id: `SKU-MP-${suffix}`,
          title: 'Producto MercadoPago',
          quantity: 2,
          unit_price: 100,
          currency_id: 'ARS',
        },
      ],
    });
  });

  it('initiates checkout for an AR order and stores the preference as a payment link', async () => {
    const orderId = await createOrder(null);
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        id: `preference-checkout-${suffix}`,
        init_point: `https://mercadopago.test/checkout-${suffix}`,
      }),
    });

    const response = await postCheckout(orderId, `checkout-${suffix}@test.com`);
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.data).toMatchObject({
      orderId,
      gatewayTransactionId: `preference-checkout-${suffix}`,
      qrUrl: null,
      paymentUrl: `https://mercadopago.test/checkout-${suffix}`,
      gatewayStatus: 'initiated',
    });

    const order = await prisma.order.findUnique({ where: { id: orderId } });
    expect(order).toMatchObject({
      paymentGateway: 'MERCADO_PAGO',
      gatewayTransactionId: `preference-checkout-${suffix}`,
      gatewayStatus: 'initiated',
      gatewayQrUrl: null,
      gatewayPaymentUrl: `https://mercadopago.test/checkout-${suffix}`,
    });

    const payload = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(payload.external_reference).toBe(orderId);
    expect(payload.items[0].currency_id).toBe('ARS');
  });

  it('rejects a webhook with an invalid x-signature without querying the payment', async () => {
    const response = await postWebhook(`payment-invalid-${suffix}`, { secret: 'wrong-secret' });

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('INVALID_WEBHOOK_SIGNATURE');
    expect(fetchMock).not.toHaveBeenCalled();

    const order = await prisma.order.findUnique({ where: { id: orderInvalidSignatureId } });
    expect(order?.gatewayStatus).toBe('initiated');
  });

  it('acknowledges pending payments without confirming the order', async () => {
    const paymentId = `payment-pending-${suffix}`;
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        id: paymentId,
        status: 'pending',
        external_reference: orderInvalidSignatureId,
      }),
    });

    const response = await postWebhook(paymentId);
    expect(response.status).toBe(200);

    const order = await prisma.order.findUnique({ where: { id: orderInvalidSignatureId } });
    expect(order?.gatewayStatus).toBe('initiated');
    expect(await prisma.sale.count({ where: { tenantId } })).toBe(0);
  });

  it('confirms an approved payment, deducts stock and creates an ARS sale once', async () => {
    const paymentId = `payment-approved-${suffix}`;
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        id: paymentId,
        status: 'approved',
        external_reference: orderWebhookId,
      }),
    });

    const response = await postWebhook(paymentId);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('OK');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(
      `https://api.mercadopago.com/v1/payments/${paymentId}`
    );
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe(`Bearer ${accessToken}`);

    const order = await prisma.order.findUnique({ where: { id: orderWebhookId } });
    expect(order).toMatchObject({
      paymentGateway: 'MERCADO_PAGO',
      gatewayStatus: 'paid',
      status: 'completed',
    });

    const stock = await prisma.stock.findUnique({
      where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } },
    });
    expect(stock?.quantity).toBe(8);

    const sales = await prisma.sale.findMany({ where: { tenantId } });
    expect(sales).toHaveLength(1);
    expect(sales[0].currencyCode).toBe('ARS');
  });

  it('is idempotent when MercadoPago retries the approved notification', async () => {
    const paymentId = `payment-approved-${suffix}`;
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        id: paymentId,
        status: 'approved',
        external_reference: orderWebhookId,
      }),
    });

    const response = await postWebhook(paymentId, { requestId: 'request-2' });
    expect(response.status).toBe(200);

    const stock = await prisma.stock.findUnique({
      where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } },
    });
    expect(stock?.quantity).toBe(8);
    expect(await prisma.sale.count({ where: { tenantId } })).toBe(1);
    expect(await prisma.stockMovement.count({ where: { tenantId, type: 'SALE' } })).toBe(1);
  });
});
