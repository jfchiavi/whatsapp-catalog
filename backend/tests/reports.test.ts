import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { prisma } from '../src/lib/prisma';
import { generateAccessToken } from '../src/lib/auth';
import {
  getBranchComparison,
  getInventoryReport,
  getProductsReport,
  getSalesReport,
} from '../src/modules/reports/report.service';
import { GET as salesReportGET } from '../src/app/api/reports/sales/route';

describe('Reports service', () => {
  const suffix = Date.now().toString();
  const tenantId = `test-reports-${suffix}`;
  let branchAId = '';
  let branchBId = '';
  let productId = '';
  let variantId = '';

  const rangeFrom = new Date('2026-01-01T00:00:00.000Z');
  const rangeTo = new Date('2026-01-31T23:59:59.999Z');

  beforeAll(async () => {
    await prisma.tenant.create({
      data: { id: tenantId, name: 'Reports Tenant', slug: tenantId, countryCode: 'BO' },
    });
    const [branchA, branchB] = await Promise.all([
      prisma.branch.create({
        data: { name: 'Reports Branch A', type: 'physical', tenantId },
      }),
      prisma.branch.create({
        data: { name: 'Reports Branch B', type: 'physical', tenantId },
      }),
    ]);
    branchAId = branchA.id;
    branchBId = branchB.id;

    const product = await prisma.product.create({
      data: { name: 'Historical Product', tenantId },
    });
    productId = product.id;
    const variant = await prisma.variant.create({
      data: {
        productId,
        tenantId,
        sku: `REPORT-${suffix}`,
        price: 999,
        cost: 40,
      },
    });
    variantId = variant.id;

    await prisma.sale.create({
      data: {
        tenantId,
        branchId: branchAId,
        total: 200,
        currencyCode: 'BOB',
        createdAt: new Date('2026-01-31T23:59:59.000Z'),
        items: {
          create: {
            tenantId,
            variantId,
            quantity: 2,
            price: 100,
          },
        },
      },
    });

    await prisma.sale.create({
      data: {
        tenantId,
        branchId: branchBId,
        total: 500,
        currencyCode: 'BOB',
        createdAt: new Date('2026-02-01T10:00:00.000Z'),
        items: {
          create: {
            tenantId,
            variantId,
            quantity: 2,
            price: 250,
          },
        },
      },
    });

    await prisma.stock.create({
      data: { tenantId, variantId, branchId: branchAId, quantity: 15 },
    });
    await prisma.stockMovement.create({
      data: {
        tenantId,
        variantId,
        fromBranchId: branchAId,
        toBranchId: branchAId,
        quantity: 5,
        type: 'ADJUST',
        status: 'COMPLETED',
        createdAt: new Date('2026-02-10T10:00:00.000Z'),
      },
    });
  });

  afterAll(async () => {
    await prisma.saleItem.deleteMany({ where: { tenantId } });
    await prisma.sale.deleteMany({ where: { tenantId } });
    await prisma.stockMovement.deleteMany({ where: { tenantId } });
    await prisma.stock.deleteMany({ where: { tenantId } });
    await prisma.variant.deleteMany({ where: { tenantId } });
    await prisma.product.deleteMany({ where: { tenantId } });
    await prisma.branch.deleteMany({ where: { tenantId } });
    await prisma.tenant.deleteMany({ where: { id: tenantId } });
    await prisma.$disconnect();
  });

  it('uses SaleItem.price for historical revenue even when the variant price changes', async () => {
    const products = await getProductsReport(tenantId, rangeFrom, rangeTo);
    const product = products.find((item) => item.productId === productId);

    expect(product?.quantitySold).toBe(2);
    expect(product?.totalRevenue).toBe(200);
  });

  it('filters sales and branch comparison by the same date range', async () => {
    const sales = await getSalesReport(tenantId, rangeFrom, rangeTo);
    expect(sales).toHaveLength(1);
    expect(sales[0]).toMatchObject({ totalSales: 1, totalAmount: 200 });

    const branches = await getBranchComparison(tenantId, rangeFrom, rangeTo);
    expect(branches).toHaveLength(1);
    expect(branches[0]).toMatchObject({
      branchId: branchAId,
      totalSales: 1,
      totalAmount: 200,
    });
  });

  it('valua inventario a la fecha de cierre revirtiendo movimientos posteriores', async () => {
    const inventory = await getInventoryReport(tenantId, rangeTo);
    expect(inventory).toEqual([
      {
        productId,
        name: 'Historical Product',
        totalStock: 10,
        inventoryValue: 400,
      },
    ]);
  });

  it('includes the full final day when the report route receives a date-only range', async () => {
    const token = generateAccessToken({
      userId: `report-user-${suffix}`,
      role: 'ADMIN',
      tenantId,
      branchId: null,
    });
    const response = await salesReportGET(
      new NextRequest(
        'http://localhost/api/reports/sales?from=2026-01-31&to=2026-01-31',
        { headers: { Authorization: `Bearer ${token}` } }
      )
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0]).toMatchObject({ totalSales: 1, totalAmount: 200 });
  });
});
