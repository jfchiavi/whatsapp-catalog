import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { prisma } from '../src/lib/prisma';
import { generateAccessToken } from '../src/lib/auth';
import { GET as cashGET } from '../src/app/api/reports/cash/route';
import {
  addToCart, getOrCreateCart, setCartBranch, submitCart,
} from '../src/modules/cart/cart.service';
import {
  authorizeCreditDelivery, cancelOrder, createPosOrder, createWhatsappOrder, getOrderById,
  returnOrder, revokeCreditDelivery, transitionOrderFulfillment, updateWhatsappOrderItems,
} from '../src/modules/orders/order.service';
import { initiateCheckout, getCheckoutStatus } from '../src/modules/payments/checkout.service';
import { handlePaymentWebhook, processPaidOrder } from '../src/modules/payments/payment-webhook.service';
import { retryOrderBilling } from '../src/modules/payments/billing.service';
import { PaymentContext } from '../src/modules/payments/payment-context';
import { BillingContext } from '../src/modules/payments/payment-context';
import { savePaymentConfig } from '../src/modules/payments/payment-config.service';
import { recordManualPayment, refundOrderPayment } from '../src/modules/payments/payment.service';

describe('Unified checkout, webhooks and billing', () => {
  const suffix = Date.now().toString();
  const tenantId = `payflow-${suffix}`;
  const userId = `payflow-user-${suffix}`;
  let branchId = '';
  let productId = '';
  let variantId = '';

  const createWebOrder = async (session: string, qty = 1) => {
    const cart = await getOrCreateCart(tenantId, `${session}-${suffix}`);
    await addToCart(tenantId, cart.id, variantId, qty);
    await setCartBranch(tenantId, cart.id, branchId);
    return submitCart(tenantId, cart.id, 'Web Customer', '59170000555');
  };

  beforeAll(async () => {
    await prisma.country.upsert({
      where: { code: 'BO' },
      update: {
        slug: 'bo', phonePrefix: '+591',
        supportedPaymentGateways: ['LIBELULA', 'CUCU'],
        supportedBillingProviders: ['FACTELEC', 'LIBELULA_NATIVE'],
      },
      create: {
        code: 'BO', slug: 'bo', name: 'Bolivia', defaultCurrencyCode: 'BOB',
        supportedCurrencies: ['BOB'], locale: 'es-BO', timezone: 'America/La_Paz', phonePrefix: '+591',
        supportedPaymentGateways: ['LIBELULA', 'CUCU'], supportedBillingProviders: ['FACTELEC', 'LIBELULA_NATIVE'],
      },
    });
    await prisma.tenant.create({ data: { id: tenantId, name: 'Payflow Tenant', slug: tenantId, countryCode: 'BO' } });
    const branch = await prisma.branch.create({ data: { name: 'Payflow Branch', type: 'physical', tenantId } });
    branchId = branch.id;
    await prisma.user.create({ data: { id: userId, name: 'Payflow Admin', email: `payflow-${suffix}@test.com`, password: 'hash', role: 'ADMIN', tenantId } });
    const product = await prisma.product.create({ data: { name: 'Payflow Product', tenantId } });
    productId = product.id;
    const variant = await prisma.variant.create({ data: { productId, tenantId, sku: `PAY-${suffix}`, price: 100, cost: 40 } });
    variantId = variant.id;
    await prisma.stock.create({ data: { tenantId, variantId, branchId, quantity: 20 } });
    await savePaymentConfig(tenantId, { gateway: 'LIBELULA', appkey: 'test-appkey', isActive: true });
  });

  beforeEach(async () => {
    await prisma.auditLog.deleteMany({ where: { tenantId } });
    await prisma.stockMovement.deleteMany({ where: { tenantId } });
    await prisma.payment.deleteMany({ where: { tenantId } });
    await prisma.order.deleteMany({ where: { tenantId } });
    await prisma.cart.deleteMany({ where: { tenantId } });
    await prisma.notification.deleteMany({ where: { tenantId } });
    await prisma.customer.deleteMany({ where: { tenantId } });
    await prisma.stock.update({
      where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } },
      data: { quantity: 20, reservedQuantity: 0 },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { tenantId } });
    await prisma.stockMovement.deleteMany({ where: { tenantId } });
    await prisma.payment.deleteMany({ where: { tenantId } });
    await prisma.order.deleteMany({ where: { tenantId } });
    await prisma.cart.deleteMany({ where: { tenantId } });
    await prisma.notification.deleteMany({ where: { tenantId } });
    await prisma.customer.deleteMany({ where: { tenantId } });
    await prisma.tenantPaymentConfig.deleteMany({ where: { tenantId } });
    await prisma.tenantBillingConfig.deleteMany({ where: { tenantId } });
    await prisma.stock.deleteMany({ where: { tenantId } });
    await prisma.variant.deleteMany({ where: { tenantId } });
    await prisma.product.deleteMany({ where: { tenantId } });
    await prisma.user.deleteMany({ where: { tenantId } });
    await prisma.branch.deleteMany({ where: { tenantId } });
    await prisma.tenant.deleteMany({ where: { id: tenantId } });
    await prisma.$disconnect();
  });

  it('initiates checkout creating a PENDING payment and reuses the pending intent', async () => {
    const order = await createWebOrder('checkout');
    const createSpy = vi.spyOn(PaymentContext, 'createPayment').mockResolvedValue({
      gatewayTransactionId: `tx-${suffix}`,
      qrUrl: 'https://qr.test/1',
      paymentUrl: null,
      status: 'initiated',
    });

    const first = await initiateCheckout(tenantId, order.id, 'customer@test.com');
    expect(first.gatewayStatus).toBe('initiated');
    expect(first.gatewayTransactionId).toBe(`tx-${suffix}`);
    expect(createSpy).toHaveBeenCalledTimes(1);

    const second = await initiateCheckout(tenantId, order.id, 'customer@test.com');
    expect(second.gatewayTransactionId).toBe(first.gatewayTransactionId);
    expect(createSpy).toHaveBeenCalledTimes(1);

    const status = await getCheckoutStatus(tenantId, order.id);
    expect(status.gatewayStatus).toBe('initiated');
    expect(status.qrUrl).toBe('https://qr.test/1');
    const payments = await prisma.payment.findMany({ where: { orderId: order.id, tenantId } });
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({ status: 'PENDING', method: 'QR_GATEWAY', gateway: 'LIBELULA' });
  });

  it('completes a Libélula webhook idempotently and finalizes stock once', async () => {
    const order = await createWebOrder('libelula');
    vi.spyOn(PaymentContext, 'createPayment').mockResolvedValue({
      gatewayTransactionId: `lib-${suffix}`, qrUrl: 'https://qr.test/lib', paymentUrl: null, status: 'initiated',
    });
    await initiateCheckout(tenantId, order.id, 'customer@test.com');

    vi.spyOn(PaymentContext, 'processWebhook').mockResolvedValue({
      processed: true, status: 'paid', orderId: order.id, gatewayTransactionId: `lib-${suffix}`,
    });

    const outcome = await handlePaymentWebhook('libelula', {
      query: { transaction_id: `lib-${suffix}`, identificador_deuda: order.id },
    });
    expect(outcome.accepted).toBe(true);
    await outcome.billingTask;

    const stored = await prisma.order.findUnique({ where: { id: order.id } });
    expect(stored?.paymentStatus).toBe('PAID');
    expect(stored?.fulfillmentStatus).toBe('CONFIRMED');
    expect(stored?.finalizedAt).not.toBeNull();
    const payments = await prisma.payment.findMany({ where: { orderId: order.id, tenantId } });
    expect(payments).toHaveLength(1);
    expect(payments[0].status).toBe('COMPLETED');
    let stock = await prisma.stock.findUnique({ where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } } });
    expect(stock?.reservedQuantity).toBe(0);

    const duplicate = await handlePaymentWebhook('libelula', {
      query: { transaction_id: `lib-${suffix}`, identificador_deuda: order.id },
    });
    expect(duplicate.alreadyPaid).toBe(true);
    await duplicate.billingTask;
    expect(await prisma.payment.count({ where: { orderId: order.id, tenantId } })).toBe(1);
    stock = await prisma.stock.findUnique({ where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } } });
    expect(stock?.quantity).toBe(19);
  });

  it('processes a MercadoPago webhook and records the payment', async () => {
    const order = await createWebOrder('mp');
    vi.spyOn(PaymentContext, 'processWebhook').mockResolvedValue({
      processed: true, status: 'paid', orderId: order.id, gatewayTransactionId: 'mp-payment-1',
    });

    const outcome = await handlePaymentWebhook('mercado_pago', {
      query: { tenantId },
      body: { data: { id: 'mp-payment-1' } },
    });
    expect(outcome.accepted).toBe(true);
    await outcome.billingTask;

    const stored = await prisma.order.findUnique({ where: { id: order.id } });
    expect(stored?.paymentStatus).toBe('PAID');
    const payment = await prisma.payment.findFirst({ where: { orderId: order.id, tenantId, gateway: 'MERCADO_PAGO' } });
    expect(payment?.status).toBe('COMPLETED');
    expect(payment?.gatewayTransactionId).toBe('mp-payment-1');
  });

  it('retries billing only for paid orders and stores the invoice idempotently', async () => {
    const order = await createPosOrder(tenantId, userId, {
      branchId,
      items: [{ variantId, quantity: 1 }],
      payments: [{ amount: 100, method: 'CASH' }],
    });
    vi.spyOn(BillingContext, 'emitInvoice').mockResolvedValue({
      invoiceId: 'inv-123', invoiceUrl: 'https://invoice.test/123',
    });

    const invoice = await retryOrderBilling(tenantId, order.id);
    expect(invoice.invoiceId).toBe('inv-123');
    const stored = await prisma.order.findUnique({ where: { id: order.id } });
    expect(stored?.billingInvoiceId).toBe('inv-123');
    await expect(retryOrderBilling(tenantId, order.id)).rejects.toMatchObject({ code: 'BILLING_ALREADY_EMITTED' });
  });

  it('finalizes partial and full gateway payments without double effects', async () => {
    const order = await createWebOrder('partial', 2);
    const first = await processPaidOrder({
      orderId: order.id, tenantId, gateway: 'LIBELULA', gatewayTransactionId: 'partial-1', amount: 100,
    });
    expect(first.claimed).toBe(true);
    await first.billingTask;
    let stored = await prisma.order.findUnique({ where: { id: order.id } });
    expect(stored?.paymentStatus).toBe('PARTIAL');
    expect(stored?.finalizedAt).toBeNull();

    const second = await processPaidOrder({
      orderId: order.id, tenantId, gateway: 'LIBELULA', gatewayTransactionId: 'partial-2', amount: 100,
    });
    expect(second.claimed).toBe(true);
    await second.billingTask;
    stored = await prisma.order.findUnique({ where: { id: order.id } });
    expect(stored?.paymentStatus).toBe('PAID');
    expect(stored?.finalizedAt).not.toBeNull();

    const duplicate = await processPaidOrder({
      orderId: order.id, tenantId, gateway: 'LIBELULA', gatewayTransactionId: 'partial-2', amount: 100,
    });
    expect(duplicate.claimed).toBe(false);
    expect(await prisma.payment.count({ where: { orderId: order.id, tenantId } })).toBe(2);
  });

  it('edits WhatsApp items and custom prices keeping stock reservations atomic', async () => {
    const order = await createWhatsappOrder(tenantId, userId, {
      branchId,
      customerName: 'WhatsApp Editor',
      customerPhone: '59170000444',
      message: 'Editar pedido',
      items: [{ variantId, quantity: 2 }],
    });
    expect(order.totalSnapshot).toBe(200);
    let stock = await prisma.stock.findUnique({ where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } } });
    expect(stock).toMatchObject({ quantity: 20, reservedQuantity: 2 });

    const updated = await updateWhatsappOrderItems(tenantId, order.id, userId, [
      { variantId, quantity: 3, unitPrice: 80 },
    ]);
    expect(updated.totalSnapshot).toBe(240);
    expect(updated.items).toHaveLength(1);
    expect(updated.items[0].unitPriceSnapshot).toBe(80);
    stock = await prisma.stock.findUnique({ where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } } });
    expect(stock).toMatchObject({ quantity: 20, reservedQuantity: 3 });

    await expect(
      updateWhatsappOrderItems(tenantId, order.id, userId, [{ variantId, quantity: 21, unitPrice: 80 }])
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_STOCK' });
    const afterRollback = await prisma.order.findUnique({ where: { id: order.id } });
    expect(afterRollback?.totalSnapshot).toBe(240);
    stock = await prisma.stock.findUnique({ where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } } });
    expect(stock?.reservedQuantity).toBe(3);

    await recordManualPayment(tenantId, order.id, { amount: 10, method: 'CASH', createdByUserId: userId });
    await expect(
      updateWhatsappOrderItems(tenantId, order.id, userId, [{ variantId, quantity: 1, unitPrice: 80 }])
    ).rejects.toMatchObject({ code: 'ORDER_HAS_PAYMENTS' });
  });

  it('keeps COD stock reserved until PREPARING even when paid before dispatch', async () => {
    const cart = await getOrCreateCart(tenantId, `cod-paid-${suffix}`);
    await addToCart(tenantId, cart.id, variantId, 1);
    await setCartBranch(tenantId, cart.id, branchId);
    const order = await submitCart(tenantId, cart.id, 'COD Paid', '59170000556', undefined, 'CASH_ON_DELIVERY');

    await recordManualPayment(tenantId, order.id, { amount: 100, method: 'CASH', createdByUserId: userId });
    let stored = await prisma.order.findUnique({ where: { id: order.id } });
    expect(stored?.paymentStatus).toBe('PAID');
    expect(stored?.finalizedAt).toBeNull();
    let stock = await prisma.stock.findUnique({ where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } } });
    expect(stock).toMatchObject({ quantity: 20, reservedQuantity: 1 });

    await transitionOrderFulfillment(tenantId, order.id, 'CONFIRMED', userId);
    await transitionOrderFulfillment(tenantId, order.id, 'PREPARING', userId);
    stored = await prisma.order.findUnique({ where: { id: order.id } });
    expect(stored?.finalizedAt).not.toBeNull();
    stock = await prisma.stock.findUnique({ where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } } });
    expect(stock).toMatchObject({ quantity: 19, reservedQuantity: 0 });
  });

  it('validates cumulative partial returns and partial refunds without moving stock twice', async () => {
    const order = await createPosOrder(tenantId, userId, {
      branchId,
      items: [{ variantId, quantity: 2 }],
      payments: [{ amount: 200, method: 'CASH' }],
    });
    let stock = await prisma.stock.findUnique({ where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } } });
    expect(stock?.quantity).toBe(18);

    await returnOrder(tenantId, order.id, { items: [{ variantId, quantity: 1 }], actorId: userId });
    stock = await prisma.stock.findUnique({ where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } } });
    expect(stock?.quantity).toBe(19);
    await returnOrder(tenantId, order.id, { items: [{ variantId, quantity: 1 }], actorId: userId });
    stock = await prisma.stock.findUnique({ where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } } });
    expect(stock?.quantity).toBe(20);
    await expect(
      returnOrder(tenantId, order.id, { items: [{ variantId, quantity: 1 }], actorId: userId })
    ).rejects.toMatchObject({ code: 'RETURN_QUANTITY_EXCEEDED' });

    const paymentId = order.payments[0].id;
    const firstRefund = await refundOrderPayment(tenantId, order.id, paymentId, {
      amount: 50,
      createdByUserId: userId,
    });
    expect(firstRefund.status).toBe('PARTIAL');
    const secondRefund = await refundOrderPayment(tenantId, order.id, paymentId, {
      amount: 150,
      createdByUserId: userId,
    });
    expect(secondRefund.status).toBe('REFUNDED');
    stock = await prisma.stock.findUnique({ where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } } });
    expect(stock?.quantity).toBe(20);
  });

  it('enforces payment balance limits and order branch scope', async () => {
    const order = await createWhatsappOrder(tenantId, userId, {
      branchId,
      customerName: 'Balance Customer',
      customerPhone: '59170000666',
      message: 'Pago',
      items: [{ variantId, quantity: 1 }],
    });
    await recordManualPayment(tenantId, order.id, { amount: 60, method: 'CASH', createdByUserId: userId });
    await expect(
      recordManualPayment(tenantId, order.id, { amount: 50, method: 'CASH', createdByUserId: userId })
    ).rejects.toMatchObject({ code: 'PAYMENT_EXCEEDS_BALANCE' });
    await recordManualPayment(tenantId, order.id, { amount: 40, method: 'CARD', createdByUserId: userId });
    await expect(
      recordManualPayment(tenantId, order.id, { amount: 1, method: 'CASH', createdByUserId: userId })
    ).rejects.toMatchObject({ code: 'ORDER_ALREADY_PAID' });

    const otherBranchId = '00000000-0000-4000-8000-000000000000';
    expect(await getOrderById(tenantId, order.id, otherBranchId)).toBeNull();
    await expect(
      updateWhatsappOrderItems(tenantId, order.id, userId, [{ variantId, quantity: 1 }], otherBranchId)
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(cancelOrder(tenantId, order.id, userId, otherBranchId)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('blocks WhatsApp delivery after revoking credit authorization', async () => {
    const order = await createWhatsappOrder(tenantId, userId, {
      branchId,
      customerName: 'Credit Customer',
      customerPhone: '59170000777',
      message: 'Credito',
      items: [{ variantId, quantity: 1 }],
    });
    await authorizeCreditDelivery(tenantId, order.id, userId, 'Autorizado inicialmente');
    const revoked = await revokeCreditDelivery(tenantId, order.id, null, userId);
    expect(revoked.allowCreditDelivery).toBe(false);
    expect(revoked.creditDeliveryNote).toBeNull();
    const auditLogs = await prisma.auditLog.findMany({
      where: { tenantId, entity: 'Order', entityId: order.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(auditLogs).toHaveLength(2);
    expect(auditLogs.map((entry) => (entry.changes as { operation?: string })?.operation)).toEqual([
      'CREDIT_DELIVERY_AUTHORIZE',
      'CREDIT_DELIVERY_REVOKE',
    ]);
    expect(auditLogs.every((entry) => entry.userId === userId)).toBe(true);

    await transitionOrderFulfillment(tenantId, order.id, 'CONFIRMED', userId);
    await transitionOrderFulfillment(tenantId, order.id, 'PREPARING', userId);
    await transitionOrderFulfillment(tenantId, order.id, 'SHIPPED', userId);
    await expect(
      transitionOrderFulfillment(tenantId, order.id, 'DELIVERED', userId)
    ).rejects.toMatchObject({ code: 'CREDIT_DELIVERY_NOT_AUTHORIZED' });
  });

  it('cash report separates summary by currency and includes pending payments', async () => {
    const order = await createWhatsappOrder(tenantId, userId, {
      branchId,
      customerName: 'Cash Currency Customer',
      customerPhone: '59170000888',
      message: 'Caja multimoneda',
      items: [{ variantId, quantity: 1 }],
    });
    await recordManualPayment(tenantId, order.id, { amount: 40, method: 'CASH', createdByUserId: userId });
    await recordManualPayment(tenantId, order.id, {
      amount: 10,
      method: 'TRANSFER',
      status: 'PENDING',
      createdByUserId: userId,
    });
    await prisma.payment.create({
      data: {
        tenantId,
        branchId,
        orderId: order.id,
        amount: 25,
        currencyCode: 'USD',
        method: 'CASH',
        status: 'COMPLETED',
        paidAt: new Date(),
      },
    });

    const token = generateAccessToken({ userId, role: 'ADMIN', tenantId, branchId: null });
    const headers = { Authorization: `Bearer ${token}` };
    const response = await cashGET(
      new NextRequest('http://localhost/api/reports/cash', { headers })
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.summary.byCurrency).toEqual([
      { currencyCode: 'BOB', captured: 40, refunded: 0, net: 40, pending: 10 },
      { currencyCode: 'USD', captured: 25, refunded: 0, net: 25, pending: 0 },
    ]);

    const filtered = await cashGET(
      new NextRequest('http://localhost/api/reports/cash?currencyCode=bob', { headers })
    );
    expect(filtered.status).toBe(200);
    const filteredBody = await filtered.json();
    expect(filteredBody.data.summary).toMatchObject({
      currencyCode: 'BOB',
      captured: 40,
      refunded: 0,
      net: 40,
      pending: 10,
    });
    expect(filteredBody.data.summary.byCurrency).toHaveLength(1);
  });
});
