import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '../src/lib/prisma';
import {
  getOrCreateCart,
  addToCart,
  updateCartItem,
  removeCartItem,
  setCartBranch,
  submitCart,
} from '../src/modules/cart/cart.service';
import { confirmOrder, updateOrderStatus } from '../src/modules/orders/order.service';
import { AppError } from '../src/lib/errors';

const TEST_TENANT_ID = '0b95f160-f948-5ac3-921a-56029e130fa9';
const BRANCH_CENTRAL = '1075ea0b-a199-5f89-ad10-bcb83627b8a6';
const VARIANT_REM_S = 'a9fbfe58-6361-557b-90c0-7dadf311090d';
const TEST_SESSION_ID = 'test-session-123';
const TEST_USER_ID = '3446d34c-deb5-58ef-8822-2b94fb6f5842'; // Admin Demo

describe('Cart service', () => {
  let cartId: string;

  beforeAll(async () => {
    // Clean up any existing test data
    await prisma.order.deleteMany({ where: { tenantId: TEST_TENANT_ID, customerName: { in: ['Test Customer', 'Confirm Test Customer'] } } });
    await prisma.cart.deleteMany({ where: { tenantId: TEST_TENANT_ID, sessionId: { in: [TEST_SESSION_ID, 'confirm-test-session', 'empty-session-unique'] } } });
  });

  afterAll(async () => {
    await prisma.order.deleteMany({ where: { tenantId: TEST_TENANT_ID, customerName: { in: ['Test Customer', 'Confirm Test Customer'] } } });
    await prisma.cart.deleteMany({ where: { tenantId: TEST_TENANT_ID, sessionId: { in: [TEST_SESSION_ID, 'confirm-test-session', 'empty-session-unique'] } } });
    await prisma.$disconnect();
  });

  it('creates or gets a cart', async () => {
    const cart = await getOrCreateCart(TEST_TENANT_ID, TEST_SESSION_ID);
    expect(cart).toBeDefined();
    expect(cart.tenantId).toBe(TEST_TENANT_ID);
    expect(cart.sessionId).toBe(TEST_SESSION_ID);
    expect(cart.status).toBe('active');
    cartId = cart.id;
  });

  it('returns same cart on second call', async () => {
    const cart2 = await getOrCreateCart(TEST_TENANT_ID, TEST_SESSION_ID);
    expect(cart2.id).toBe(cartId);
  });

  it('adds item to cart', async () => {
    const item = await addToCart(TEST_TENANT_ID, cartId, VARIANT_REM_S, 2);
    expect(item).toBeDefined();
    expect(item.quantity).toBe(2);
    expect(item.variantId).toBe(VARIANT_REM_S);
  });

  it('increments quantity for existing item', async () => {
    const item = await addToCart(TEST_TENANT_ID, cartId, VARIANT_REM_S, 3);
    expect(item.quantity).toBe(5);
  });

  it('updates cart item quantity', async () => {
    const cart = await getOrCreateCart(TEST_TENANT_ID, TEST_SESSION_ID);
    const itemId = cart.items[0].id;
    const updated = await updateCartItem(TEST_TENANT_ID, cartId, itemId, 1);
    expect(updated.quantity).toBe(1);
  });

  it('sets cart branch', async () => {
    const cart = await setCartBranch(TEST_TENANT_ID, cartId, BRANCH_CENTRAL);
    expect(cart.branchId).toBe(BRANCH_CENTRAL);
    expect(cart.branch).toBeDefined();
  });

  it('submits cart as order', async () => {
    const order = await submitCart(
      TEST_TENANT_ID,
      cartId,
      'Test Customer',
      '+5491112345678',
      'Test notes'
    );

    expect(order).toBeDefined();
    expect(order.customerName).toBe('Test Customer');
    expect(order.customerPhone).toBe('+5491112345678');
    expect(order.status).toBe('pending');
    expect(order.currencyCode).toBe('BOB');
    expect(order.whatsappMessage).toContain('Test Customer');
    expect(order.whatsappMessage).toContain('Total:');
    expect(order.whatsappMessage).toContain('Bs');
    expect(order.whatsappUrl).toContain('wa.me/');
    expect(order.items.length).toBeGreaterThan(0);
  });

  it('rejects submit on empty cart', async () => {
    const emptyCart = await getOrCreateCart(TEST_TENANT_ID, 'empty-session-unique');
    await expect(
      submitCart(TEST_TENANT_ID, emptyCart.id, 'Test', '+5491112345678')
    ).rejects.toThrow(AppError);
  });

  describe('Order confirmation', () => {
    let orderId: string;

    beforeAll(async () => {
      const cart = await getOrCreateCart(TEST_TENANT_ID, 'confirm-test-session');
      await addToCart(TEST_TENANT_ID, cart.id, VARIANT_REM_S, 2);
      await setCartBranch(TEST_TENANT_ID, cart.id, BRANCH_CENTRAL);
      const order = await submitCart(
        TEST_TENANT_ID,
        cart.id,
        'Confirm Test Customer',
        '+5491112345678'
      );
      orderId = order.id;
    });

    it('transitions order to contacted then confirmed', async () => {
      await updateOrderStatus(TEST_TENANT_ID, orderId, 'contacted');
      const order = await prisma.order.findUnique({ where: { id: orderId } });
      expect(order?.status).toBe('contacted');

      await updateOrderStatus(TEST_TENANT_ID, orderId, 'confirmed');
      const order2 = await prisma.order.findUnique({ where: { id: orderId } });
      expect(order2?.status).toBe('confirmed');
    });

    it('confirms order and deducts stock, creates sale', async () => {
      const stockBefore = await prisma.stock.findUnique({
        where: {
          tenantId_variantId_branchId: {
            tenantId: TEST_TENANT_ID,
            variantId: VARIANT_REM_S,
            branchId: BRANCH_CENTRAL,
          },
        },
      });

      const sale = await confirmOrder(TEST_TENANT_ID, orderId, TEST_USER_ID);

      expect(sale).toBeDefined();
      expect(sale.total).toBeGreaterThan(0);
      expect(sale.currencyCode).toBe('BOB');
      expect(sale.items.length).toBeGreaterThan(0);

      const stockAfter = await prisma.stock.findUnique({
        where: {
          tenantId_variantId_branchId: {
            tenantId: TEST_TENANT_ID,
            variantId: VARIANT_REM_S,
            branchId: BRANCH_CENTRAL,
          },
        },
      });

      expect(stockAfter!.quantity).toBe(stockBefore!.quantity - 2);

      const order = await prisma.order.findUnique({ where: { id: orderId } });
      expect(order?.status).toBe('completed');

      const movement = await prisma.stockMovement.findFirst({
        where: {
          tenantId: TEST_TENANT_ID,
          variantId: VARIANT_REM_S,
          type: 'SALE',
        },
        orderBy: { createdAt: 'desc' },
      });
      expect(movement).toBeDefined();
      expect(movement?.quantity).toBe(2);
    });
  });
});

describe('getOrCreateCart lifecycle (expired and submitted carts)', () => {
  const expiredSession = `expired-session-${Date.now()}`;
  const submittedSession = `submitted-session-${Date.now()}`;

  afterAll(async () => {
    await prisma.cart.deleteMany({
      where: { tenantId: TEST_TENANT_ID, sessionId: { in: [expiredSession, submittedSession] } },
    });
    await prisma.$disconnect();
  });

  it('reactivates an expired active cart instead of failing with a unique violation', async () => {
    const cart = await getOrCreateCart(TEST_TENANT_ID, expiredSession);
    expect(cart.status).toBe('active');

    await prisma.cart.update({
      where: { id: cart.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const reactivated = await getOrCreateCart(TEST_TENANT_ID, expiredSession);
    expect(reactivated.id).toBe(cart.id);
    expect(reactivated.status).toBe('active');
    expect(reactivated.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('creates a fresh cart after the previous one was submitted', async () => {
    const cart = await getOrCreateCart(TEST_TENANT_ID, submittedSession);
    await prisma.cart.update({ where: { id: cart.id }, data: { status: 'submitted' } });

    const fresh = await getOrCreateCart(TEST_TENANT_ID, submittedSession);
    expect(fresh.id).not.toBe(cart.id);
    expect(fresh.status).toBe('active');
    expect(fresh.items).toHaveLength(0);

    const old = await prisma.cart.findUnique({ where: { id: cart.id } });
    expect(old).toBeNull();
  });

  it('tolerates concurrent creation for the same session', async () => {
    const session = `race-session-${Date.now()}`;
    const results = await Promise.all([
      getOrCreateCart(TEST_TENANT_ID, session),
      getOrCreateCart(TEST_TENANT_ID, session),
      getOrCreateCart(TEST_TENANT_ID, session),
    ]);

    const ids = new Set(results.map((cart) => cart.id));
    expect(ids.size).toBe(1);

    await prisma.cart.deleteMany({ where: { tenantId: TEST_TENANT_ID, sessionId: session } });
  });
});
