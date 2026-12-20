import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma';
import {
  addToCart, getOrCreateCart, setCartBranch, submitCart,
} from '../src/modules/cart/cart.service';
import {
  createPosOrder, createWhatsappOrder, transitionOrderFulfillment,
  authorizeCreditDelivery, cancelOrder,
} from '../src/modules/orders/order.service';
import { recordManualPayment, refundOrderPayment } from '../src/modules/payments/payment.service';

describe('Omnicanal unified order flow', () => {
  const suffix = Date.now().toString();
  const tenantId = `omni-${suffix}`;
  const userId = `omni-user-${suffix}`;
  let branchId = '';
  let productId = '';
  let variantId = '';

  beforeAll(async () => {
    await prisma.country.upsert({
      where: { code: 'BO' },
      update: {},
      create: {
        code: 'BO', slug: 'bolivia', name: 'Bolivia', defaultCurrencyCode: 'BOB',
        supportedCurrencies: ['BOB'], locale: 'es-BO', timezone: 'America/La_Paz', phonePrefix: '591',
        supportedPaymentGateways: [], supportedBillingProviders: [],
      },
    });
    await prisma.tenant.create({ data: { id: tenantId, name: 'Omni Tenant', slug: tenantId, countryCode: 'BO' } });
    const branch = await prisma.branch.create({ data: { name: 'Omni Branch', type: 'physical', tenantId } });
    branchId = branch.id;
    await prisma.user.create({ data: { id: userId, name: 'Omni Admin', email: `omni-${suffix}@test.com`, password: 'hash', role: 'ADMIN', tenantId } });
    const product = await prisma.product.create({ data: { name: 'Omni Product', tenantId } });
    productId = product.id;
    const variant = await prisma.variant.create({ data: { productId, tenantId, sku: `OMNI-${suffix}`, price: 100, cost: 40 } });
    variantId = variant.id;
    await prisma.stock.create({ data: { tenantId, variantId, branchId, quantity: 10 } });
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { tenantId } });
    await prisma.payment.deleteMany({ where: { tenantId } });
    await prisma.stockMovement.deleteMany({ where: { tenantId } });
    await prisma.order.deleteMany({ where: { tenantId } });
    await prisma.cart.deleteMany({ where: { tenantId } });
    await prisma.notification.deleteMany({ where: { tenantId } });
    await prisma.customer.deleteMany({ where: { tenantId } });
    await prisma.stock.deleteMany({ where: { tenantId } });
    await prisma.discount.deleteMany({ where: { tenantId } });
    await prisma.variant.deleteMany({ where: { tenantId } });
    await prisma.product.deleteMany({ where: { tenantId } });
    await prisma.user.deleteMany({ where: { tenantId } });
    await prisma.branch.deleteMany({ where: { tenantId } });
    await prisma.tenant.deleteMany({ where: { id: tenantId } });
    await prisma.$disconnect();
  });

  it('creates POS order with mixed exact payments and immediate stock out', async () => {
    const order = await createPosOrder(tenantId, userId, {
      branchId,
      items: [{ variantId, quantity: 2 }],
      payments: [
        { amount: 100, method: 'CASH' },
        { amount: 100, method: 'TRANSFER' },
      ],
    });
    expect(order.channel).toBe('POS_LOCAL');
    expect(order.paymentStatus).toBe('PAID');
    expect(order.fulfillmentStatus).toBe('DELIVERED');
    expect(order.payments).toHaveLength(2);
    const stock = await prisma.stock.findUnique({ where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } } });
    expect(stock?.quantity).toBe(8);

    await expect(createPosOrder(tenantId, userId, {
      branchId,
      items: [{ variantId, quantity: 1 }],
      payments: [{ amount: 99, method: 'CASH' }],
    })).rejects.toMatchObject({ code: 'PAYMENT_TOTAL_MISMATCH' });
  });

  it('reserves web stock, finalizes on full payment and supports refunds', async () => {
    const cart = await getOrCreateCart(tenantId, `web-${suffix}`);
    await addToCart(tenantId, cart.id, variantId, 2);
    await setCartBranch(tenantId, cart.id, branchId);
    const order = await submitCart(tenantId, cart.id, 'Web Customer', '59170000111');
    expect(order.paymentStatus).toBe('PENDING');
    expect(order.fulfillmentStatus).toBe('PENDING');
    let stock = await prisma.stock.findUnique({ where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } } });
    expect(stock?.quantity).toBe(8);
    expect(stock?.reservedQuantity).toBe(2);

    await recordManualPayment(tenantId, order.id, { amount: 100, method: 'CASH', createdByUserId: userId });
    const partial = await prisma.order.findUnique({ where: { id: order.id } });
    expect(partial?.paymentStatus).toBe('PARTIAL');

    const full = await recordManualPayment(tenantId, order.id, { amount: 100, method: 'CARD', createdByUserId: userId });
    expect(full.status).toBe('PAID');
    const finalOrder = await prisma.order.findUnique({ where: { id: order.id } });
    expect(finalOrder?.paymentStatus).toBe('PAID');
    expect(finalOrder?.finalizedAt).not.toBeNull();
    stock = await prisma.stock.findUnique({ where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } } });
    expect(stock?.quantity).toBe(6);
    expect(stock?.reservedQuantity).toBe(0);

    await refundOrderPayment(tenantId, order.id, full.payment.id, { createdByUserId: userId });
    const refunded = await prisma.order.findUnique({ where: { id: order.id } });
    expect(refunded?.paymentStatus).toBe('PARTIAL');
  });

  it('handles WhatsApp partial payments, credit delivery and stock finalization', async () => {
    const order = await createWhatsappOrder(tenantId, userId, {
      branchId,
      customerName: 'WhatsApp Customer',
      customerPhone: '59170000222',
      message: 'Quiero un producto',
      items: [{ variantId, quantity: 1 }],
    });
    expect(order.channel).toBe('WHATSAPP');
    await recordManualPayment(tenantId, order.id, { amount: 40, method: 'CASH', createdByUserId: userId });
    await transitionOrderFulfillment(tenantId, order.id, 'CONFIRMED', userId);
    await transitionOrderFulfillment(tenantId, order.id, 'PREPARING', userId);
    await expect(transitionOrderFulfillment(tenantId, order.id, 'SHIPPED', userId)).resolves.toMatchObject({ fulfillmentStatus: 'SHIPPED' });
    await expect(transitionOrderFulfillment(tenantId, order.id, 'DELIVERED', userId)).rejects.toMatchObject({ code: 'CREDIT_DELIVERY_NOT_AUTHORIZED' });
    await authorizeCreditDelivery(tenantId, order.id, userId, 'Cliente con crédito aprobado');
    const delivered = await transitionOrderFulfillment(tenantId, order.id, 'DELIVERED', userId);
    expect(delivered.fulfillmentStatus).toBe('DELIVERED');
    const stock = await prisma.stock.findUnique({ where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } } });
    expect(stock?.quantity).toBe(5);
    expect(stock?.reservedQuantity).toBe(0);
  });

  it('handles web COD stock finalization at PREPARING and release on cancel', async () => {
    const cart = await getOrCreateCart(tenantId, `cod-${suffix}`);
    await addToCart(tenantId, cart.id, variantId, 1);
    await setCartBranch(tenantId, cart.id, branchId);
    const order = await submitCart(tenantId, cart.id, 'COD Customer', '59170000333', undefined, 'CASH_ON_DELIVERY');
    let stock = await prisma.stock.findUnique({ where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } } });
    expect(stock?.reservedQuantity).toBe(1);
    await transitionOrderFulfillment(tenantId, order.id, 'CONFIRMED', userId);
    await transitionOrderFulfillment(tenantId, order.id, 'PREPARING', userId);
    stock = await prisma.stock.findUnique({ where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } } });
    expect(stock?.quantity).toBe(4);
    expect(stock?.reservedQuantity).toBe(0);
    const cancelled = await cancelOrder(tenantId, order.id, userId);
    expect(cancelled.fulfillmentStatus).toBe('CANCELLED');
    stock = await prisma.stock.findUnique({ where: { tenantId_variantId_branchId: { tenantId, variantId, branchId } } });
    expect(stock?.quantity).toBe(5);
  });
});
