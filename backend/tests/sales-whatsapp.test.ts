import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { prisma } from '../src/lib/prisma';
import { generateAccessToken } from '../src/lib/auth';
import { POST as saleCreatePOST } from '../src/app/api/sales/route';
import { GET as saleGET } from '../src/app/api/sales/[id]/route';
import { PUT as whatsappStatusPUT } from '../src/app/api/whatsapp/orders/[id]/status/route';
import { POST as whatsappConvertPOST } from '../src/app/api/whatsapp/orders/[id]/convert-to-sale/route';

describe('Sales creation and WhatsApp conversion flow', () => {
  const suffix = Date.now().toString();
  const tenantId = `sales-flow-${suffix}`;
  const adminId = `sales-admin-${suffix}`;
  const sellerId = `sales-seller-${suffix}`;
  let branchAId = '';
  let branchBId = '';
  let variantId = '';
  let inactiveVariantId = '';
  let saleAId = '';

  const authHeaders = (token: string) => ({
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  });

  const adminToken = () =>
    generateAccessToken({ userId: adminId, role: 'ADMIN', tenantId, branchId: null });
  const sellerToken = () =>
    generateAccessToken({ userId: sellerId, role: 'SELLER', tenantId, branchId: branchAId });

  const request = (
    path: string,
    method: string,
    token: string,
    body?: unknown
  ) =>
    new NextRequest(`http://localhost${path}`, {
      method,
      headers: authHeaders(token),
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  beforeAll(async () => {
    await prisma.tenant.create({
      data: { id: tenantId, name: 'Sales Flow Tenant', slug: tenantId, countryCode: 'BO' },
    });

    const branchA = await prisma.branch.create({
      data: { name: 'Sales Branch A', type: 'physical', tenantId },
    });
    const branchB = await prisma.branch.create({
      data: { name: 'Sales Branch B', type: 'physical', tenantId },
    });
    branchAId = branchA.id;
    branchBId = branchB.id;

    await prisma.user.createMany({
      data: [
        {
          id: adminId,
          name: 'Sales Admin',
          email: `sales-admin-${suffix}@test.com`,
          password: 'hashed',
          role: 'ADMIN',
          tenantId,
        },
        {
          id: sellerId,
          name: 'Sales Seller',
          email: `sales-seller-${suffix}@test.com`,
          password: 'hashed',
          role: 'SELLER',
          tenantId,
          branchId: branchAId,
        },
      ],
    });

    const activeProduct = await prisma.product.create({
      data: { name: `Active Product ${suffix}`, tenantId, active: true },
    });
    const activeVariant = await prisma.variant.create({
      data: {
        productId: activeProduct.id,
        tenantId,
        sku: `SALE-ACTIVE-${suffix}`,
        price: 100,
        cost: 40,
      },
    });
    variantId = activeVariant.id;

    const inactiveProduct = await prisma.product.create({
      data: { name: `Inactive Product ${suffix}`, tenantId, active: false },
    });
    const inactiveVariant = await prisma.variant.create({
      data: {
        productId: inactiveProduct.id,
        tenantId,
        sku: `SALE-INACTIVE-${suffix}`,
        price: 50,
        cost: 20,
      },
    });
    inactiveVariantId = inactiveVariant.id;

    await prisma.stock.createMany({
      data: [
        { tenantId, variantId, branchId: branchAId, quantity: 5 },
        { tenantId, variantId, branchId: branchBId, quantity: 2 },
        { tenantId, variantId: inactiveVariantId, branchId: branchAId, quantity: 10 },
      ],
    });
  });

  afterAll(async () => {
    await prisma.saleItem.deleteMany({ where: { tenantId } });
    await prisma.sale.deleteMany({ where: { tenantId } });
    await prisma.stockMovement.deleteMany({ where: { tenantId } });
    await prisma.whatsappOrder.deleteMany({ where: { tenantId } });
    await prisma.stock.deleteMany({ where: { tenantId } });
    await prisma.variant.deleteMany({ where: { tenantId } });
    await prisma.product.deleteMany({ where: { tenantId } });
    await prisma.user.deleteMany({ where: { tenantId } });
    await prisma.branch.deleteMany({ where: { tenantId } });
    await prisma.tenant.deleteMany({ where: { id: tenantId } });
    await prisma.$disconnect();
  });

  it('requires a branch for unbound admins and rejects cross-branch sellers', async () => {
    const adminResponse = await saleCreatePOST(
      request('/api/sales', 'POST', adminToken(), {
        items: [{ variantId, quantity: 1 }],
      })
    );
    expect(adminResponse.status).toBe(400);
    expect((await adminResponse.json()).error.code).toBe('BRANCH_REQUIRED');

    const sellerResponse = await saleCreatePOST(
      request('/api/sales', 'POST', sellerToken(), {
        branchId: branchBId,
        items: [{ variantId, quantity: 1 }],
      })
    );
    expect(sellerResponse.status).toBe(403);
    expect((await sellerResponse.json()).error.code).toBe('BRANCH_FORBIDDEN');
  });

  it('rejects duplicate variants, inactive products and insufficient stock without side effects', async () => {
    const duplicateResponse = await saleCreatePOST(
      request('/api/sales', 'POST', sellerToken(), {
        items: [
          { variantId, quantity: 1 },
          { variantId, quantity: 1 },
        ],
      })
    );
    expect(duplicateResponse.status).toBe(400);
    expect((await duplicateResponse.json()).error.code).toBe('VALIDATION_ERROR');

    const inactiveResponse = await saleCreatePOST(
      request('/api/sales', 'POST', sellerToken(), {
        items: [{ variantId: inactiveVariantId, quantity: 1 }],
      })
    );
    expect(inactiveResponse.status).toBe(400);
    expect((await inactiveResponse.json()).error.code).toBe('VARIANT_NOT_AVAILABLE');

    const stockResponse = await saleCreatePOST(
      request('/api/sales', 'POST', adminToken(), {
        branchId: branchAId,
        items: [{ variantId, quantity: 99 }],
      })
    );
    expect(stockResponse.status).toBe(400);
    expect((await stockResponse.json()).error.code).toBe('INSUFFICIENT_STOCK');

    expect(await prisma.sale.count({ where: { tenantId } })).toBe(0);
    const stock = await prisma.stock.findUnique({
      where: {
        tenantId_variantId_branchId: { tenantId, variantId, branchId: branchAId },
      },
    });
    expect(stock?.quantity).toBe(5);
  });

  it('creates a manual sale with atomic stock and returns its detail contract', async () => {
    const response = await saleCreatePOST(
      request('/api/sales', 'POST', sellerToken(), {
        branchId: branchAId,
        items: [{ variantId, quantity: 2 }],
      })
    );
    expect(response.status).toBe(201);
    const body = await response.json();
    saleAId = body.data.id;
    expect(body.data.userId).toBe(sellerId);
    expect(body.data.total).toBe(200);
    expect(body.data.items[0].price).toBe(100);
    expect(body.data.items[0].variant.product.name).toContain('Active Product');

    const stock = await prisma.stock.findUnique({
      where: {
        tenantId_variantId_branchId: { tenantId, variantId, branchId: branchAId },
      },
    });
    expect(stock?.quantity).toBe(3);

    const detailResponse = await saleGET(
      request(`/api/sales/${saleAId}`, 'GET', sellerToken()),
      { params: Promise.resolve({ id: saleAId }) }
    );
    expect(detailResponse.status).toBe(200);
    const detailBody = await detailResponse.json();
    expect(detailBody.data.items[0].variant.product.name).toContain('Active Product');
    expect(detailBody.data.user.password).toBeUndefined();
  });

  it('converts a WhatsApp order to one sale atomically and rolls back on failure', async () => {
    const order = await prisma.whatsappOrder.create({
      data: {
        customerName: 'WhatsApp Customer',
        customerPhone: '59170000000',
        message: 'Quiero un producto',
        total: 100,
        status: 'pending',
        tenantId,
      },
    });

    const cosmeticComplete = await whatsappStatusPUT(
      request(`/api/whatsapp/orders/${order.id}/status`, 'PUT', sellerToken(), {
        status: 'completed',
      }),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(cosmeticComplete.status).toBe(400);
    expect((await cosmeticComplete.json()).error.code).toBe('VALIDATION_ERROR');

    const convertResponse = await whatsappConvertPOST(
      request(`/api/whatsapp/orders/${order.id}/convert-to-sale`, 'POST', sellerToken(), {
        items: [{ variantId, quantity: 1 }],
      }),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(convertResponse.status).toBe(200);
    const convertBody = await convertResponse.json();
    expect(convertBody.data.total).toBe(100);
    expect(
      (await prisma.whatsappOrder.findUnique({ where: { id: order.id } }))?.status
    ).toBe('completed');

    const duplicate = await whatsappConvertPOST(
      request(`/api/whatsapp/orders/${order.id}/convert-to-sale`, 'POST', sellerToken(), {
        items: [{ variantId, quantity: 1 }],
      }),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(duplicate.status).toBe(409);
    expect((await duplicate.json()).error.code).toBe('ORDER_ALREADY_CONVERTED');

    const failingOrder = await prisma.whatsappOrder.create({
      data: {
        customerName: 'No Stock Customer',
        customerPhone: '59171111111',
        message: 'Sin stock',
        total: 100,
        status: 'pending',
        tenantId,
      },
    });
    const failedConvert = await whatsappConvertPOST(
      request(
        `/api/whatsapp/orders/${failingOrder.id}/convert-to-sale`,
        'POST',
        sellerToken(),
        { items: [{ variantId, quantity: 99 }] }
      ),
      { params: Promise.resolve({ id: failingOrder.id }) }
    );
    expect(failedConvert.status).toBe(400);
    expect((await failedConvert.json()).error.code).toBe('INSUFFICIENT_STOCK');
    expect(
      (await prisma.whatsappOrder.findUnique({ where: { id: failingOrder.id } }))?.status
    ).toBe('pending');

    expect(await prisma.sale.count({ where: { tenantId } })).toBe(2);
    const stock = await prisma.stock.findUnique({
      where: {
        tenantId_variantId_branchId: { tenantId, variantId, branchId: branchAId },
      },
    });
    expect(stock?.quantity).toBe(2);
  });
});
