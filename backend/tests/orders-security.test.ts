import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { prisma } from '../src/lib/prisma';
import { generateAccessToken } from '../src/lib/auth';
import { GET as ordersGET } from '../src/app/api/orders/route';
import { GET as orderGET } from '../src/app/api/orders/[id]/route';
import { PATCH as orderStatusPATCH } from '../src/app/api/orders/[id]/status/route';
import { POST as orderConfirmPOST } from '../src/app/api/orders/[id]/confirm/route';

describe('Order administration security', () => {
  const suffix = Date.now().toString();
  const tenantId = `orders-sec-${suffix}`;
  const sellerId = `orders-seller-${suffix}`;
  const adminId = `orders-admin-${suffix}`;
  let branchAId = '';
  let branchBId = '';
  let variantId = '';
  let orderAId = '';
  let orderBId = '';
  let orderPendingId = '';

  const tokenFor = (userId: string, role: 'SELLER' | 'ADMIN', branchId: string | null) =>
    generateAccessToken({ userId, role, tenantId, branchId });

  const sellerToken = () => tokenFor(sellerId, 'SELLER', branchAId);
  const adminToken = () => tokenFor(adminId, 'ADMIN', null);

  const authHeaders = (token: string, extraBranchId?: string) => ({
    Authorization: `Bearer ${token}`,
    ...(extraBranchId ? { 'X-Tenant-ID': extraBranchId } : {}),
  });

  beforeAll(async () => {
    await prisma.tenant.create({
      data: {
        id: tenantId,
        name: 'Orders Security Tenant',
        slug: tenantId,
        countryCode: 'BO',
      },
    });

    const branchA = await prisma.branch.create({
      data: { name: 'Sucursal A', type: 'physical', tenantId },
    });
    const branchB = await prisma.branch.create({
      data: { name: 'Sucursal B', type: 'physical', tenantId },
    });
    branchAId = branchA.id;
    branchBId = branchB.id;

    await prisma.user.createMany({
      data: [
        {
          id: sellerId,
          name: 'Seller A',
          email: `seller-${suffix}@test.com`,
          password: 'hashed',
          role: 'SELLER',
          tenantId,
          branchId: branchAId,
        },
        {
          id: adminId,
          name: 'Admin',
          email: `admin-${suffix}@test.com`,
          password: 'hashed',
          role: 'ADMIN',
          tenantId,
        },
      ],
    });

    const product = await prisma.product.create({
      data: { name: `Order product ${suffix}`, tenantId },
    });
    const variant = await prisma.variant.create({
      data: {
        productId: product.id,
        tenantId,
        sku: `ORDERS-SEC-${suffix}`,
        price: 50,
        cost: 20,
      },
    });
    variantId = variant.id;
    await prisma.stock.create({
      data: { tenantId, variantId, branchId: branchAId, quantity: 10 },
    });

    const createOrder = async (
      branchId: string,
      options: { status?: string; customerName?: string } = {}
    ) => {
      const order = await prisma.order.create({
        data: {
          tenantId,
          branchId,
          customerName: options.customerName ?? 'Security Customer',
          customerPhone: `7${suffix.slice(-7)}`,
          totalSnapshot: 50,
          currencyCode: 'BOB',
          status: options.status ?? 'confirmed',
          whatsappMessage: 'msg',
          whatsappUrl: 'https://wa.me/59170000000',
          items: {
            create: {
              tenantId,
              variantId,
              quantity: 1,
              unitPriceSnapshot: 50,
              skuSnapshot: `ORDERS-SEC-${suffix}`,
              attributesSnapshot: {},
            },
          },
        },
      });
      return order.id;
    };

    orderAId = await createOrder(branchAId);
    orderBId = await createOrder(branchBId, { customerName: 'Other Customer' });
    orderPendingId = await createOrder(branchBId, {
      status: 'pending',
      customerName: 'Pending Client',
    });
  });

  afterAll(async () => {
    await prisma.saleItem.deleteMany({ where: { tenantId } });
    await prisma.sale.deleteMany({ where: { tenantId } });
    await prisma.stockMovement.deleteMany({ where: { tenantId } });
    await prisma.order.deleteMany({ where: { tenantId } });
    await prisma.stock.deleteMany({ where: { tenantId } });
    await prisma.variant.deleteMany({ where: { tenantId } });
    await prisma.product.deleteMany({ where: { tenantId } });
    await prisma.user.deleteMany({ where: { tenantId } });
    await prisma.branch.deleteMany({ where: { tenantId } });
    await prisma.tenant.deleteMany({ where: { id: tenantId } });
    await prisma.$disconnect();
  });

  it('requires JWT authentication for order administration', async () => {
    const response = await ordersGET(new NextRequest('http://localhost/api/orders'));
    expect(response.status).toBe(401);
  });

  it('scopes branch-bound sellers to their own branch even if another branchId is sent', async () => {
    const response = await ordersGET(
      new NextRequest(`http://localhost/api/orders?branchId=${branchBId}`, {
        headers: authHeaders(sellerToken(), tenantId),
      })
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.map((order: { id: string }) => order.id)).toEqual([orderAId]);
  });

  it('allows tenant admins to inspect all branches', async () => {
    const response = await ordersGET(
      new NextRequest('http://localhost/api/orders', {
        headers: authHeaders(adminToken()),
      })
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    const ids = body.data.map((order: { id: string }) => order.id);
    expect(ids).toEqual(expect.arrayContaining([orderAId, orderBId]));
  });

  it('filters orders by status and customer and rejects invalid dates', async () => {
    const statusResponse = await ordersGET(
      new NextRequest('http://localhost/api/orders?status=pending', {
        headers: authHeaders(adminToken()),
      })
    );
    expect(statusResponse.status).toBe(200);
    const statusBody = await statusResponse.json();
    expect(statusBody.data.map((order: { id: string }) => order.id)).toEqual([orderPendingId]);

    const customerResponse = await ordersGET(
      new NextRequest('http://localhost/api/orders?customer=Pending%20Client', {
        headers: authHeaders(adminToken()),
      })
    );
    expect(customerResponse.status).toBe(200);
    const customerBody = await customerResponse.json();
    expect(customerBody.data.map((order: { id: string }) => order.id)).toContain(orderPendingId);

    const invalidDateResponse = await ordersGET(
      new NextRequest('http://localhost/api/orders?dateFrom=2026-13-40', {
        headers: authHeaders(adminToken()),
      })
    );
    expect(invalidDateResponse.status).toBe(400);
    expect((await invalidDateResponse.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('does not expose another branch order to a branch-bound seller', async () => {
    const response = await orderGET(
      new NextRequest(`http://localhost/api/orders/${orderBId}`, {
        headers: authHeaders(sellerToken()),
      }),
      { params: Promise.resolve({ id: orderBId }) }
    );
    expect(response.status).toBe(404);
  });

  it('does not allow completing an order through the status endpoint', async () => {
    const response = await orderStatusPATCH(
      new NextRequest(`http://localhost/api/orders/${orderAId}/status`, {
        method: 'PATCH',
        headers: {
          ...authHeaders(sellerToken()),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: 'completed' }),
      }),
      { params: Promise.resolve({ id: orderAId }) }
    );
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('INVALID_STATUS_TRANSITION');
  });

  it('derives the confirming user from the JWT and ignores a forged userId body', async () => {
    const response = await orderConfirmPOST(
      new NextRequest(`http://localhost/api/orders/${orderAId}/confirm`, {
        method: 'POST',
        headers: {
          ...authHeaders(sellerToken()),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userId: 'forged-user-id' }),
      }),
      { params: Promise.resolve({ id: orderAId }) }
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.userId).toBe(sellerId);
    expect(body.data.userId).not.toBe('forged-user-id');

    const duplicate = await orderConfirmPOST(
      new NextRequest(`http://localhost/api/orders/${orderAId}/confirm`, {
        method: 'POST',
        headers: authHeaders(sellerToken()),
      }),
      { params: Promise.resolve({ id: orderAId }) }
    );
    expect(duplicate.status).toBe(409);
    expect((await duplicate.json()).error.code).toBe('ORDER_ALREADY_PROCESSED');

    const sales = await prisma.sale.findMany({ where: { tenantId, branchId: branchAId } });
    expect(sales).toHaveLength(1);
    const stock = await prisma.stock.findUnique({
      where: {
        tenantId_variantId_branchId: { tenantId, variantId, branchId: branchAId },
      },
    });
    expect(stock?.quantity).toBe(9);
  });
});
