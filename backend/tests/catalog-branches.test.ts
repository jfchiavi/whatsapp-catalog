import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { prisma } from '../src/lib/prisma';
import { generateAccessToken } from '../src/lib/auth';
import { deleteProduct } from '../src/modules/products/product.service';
import {
  createVariant,
  deleteVariant,
} from '../src/modules/variants/variant.service';
import { deactivateBranch } from '../src/modules/branches/branch.service';
import { receiveTransfer, transferStock } from '../src/modules/stock/stock.service';
import { createProductSchema } from '../src/validators/product.schema';
import { POST as branchPOST } from '../src/app/api/branches/route';
import { GET as stockBranchGET } from '../src/app/api/stock/branch/[branchId]/route';
import { GET as stockProductGET } from '../src/app/api/stock/product/[productId]/route';

describe('Catalog, branch and stock rules', () => {
  const suffix = Date.now().toString();
  const tenantId = `phase-c-${suffix}`;
  const adminId = `phase-c-admin-${suffix}`;
  const managerId = `phase-c-manager-${suffix}`;
  const sellerId = `phase-c-seller-${suffix}`;
  let branchAId = '';
  let branchBId = '';
  let branchCId = '';
  let branchDId = '';
  let productId = '';
  let variantId = '';

  const tokenFor = (
    userId: string,
    role: 'ADMIN' | 'BRANCH_MANAGER' | 'SELLER',
    branchId: string | null
  ) => generateAccessToken({ userId, role, tenantId, branchId });

  const authRequest = (
    path: string,
    method: string,
    token: string,
    body?: unknown
  ) =>
    new NextRequest(`http://localhost${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  beforeAll(async () => {
    await prisma.tenant.create({
      data: { id: tenantId, name: 'Phase C Tenant', slug: tenantId, countryCode: 'BO' },
    });

    const [branchA, branchB, branchC, branchD] = await Promise.all([
      prisma.branch.create({
        data: { name: 'Phase C A', type: 'physical', tenantId },
      }),
      prisma.branch.create({
        data: { name: 'Phase C B', type: 'physical', tenantId },
      }),
      prisma.branch.create({
        data: { name: 'Phase C C', type: 'physical', tenantId },
      }),
      prisma.branch.create({
        data: { name: 'Phase C D', type: 'physical', tenantId },
      }),
    ]);
    branchAId = branchA.id;
    branchBId = branchB.id;
    branchCId = branchC.id;
    branchDId = branchD.id;

    await prisma.user.createMany({
      data: [
        {
          id: adminId,
          name: 'Phase C Admin',
          email: `phase-c-admin-${suffix}@test.com`,
          password: 'hashed',
          role: 'ADMIN',
          tenantId,
        },
        {
          id: managerId,
          name: 'Phase C Manager',
          email: `phase-c-manager-${suffix}@test.com`,
          password: 'hashed',
          role: 'BRANCH_MANAGER',
          tenantId,
          branchId: branchAId,
        },
        {
          id: sellerId,
          name: 'Phase C Seller',
          email: `phase-c-seller-${suffix}@test.com`,
          password: 'hashed',
          role: 'SELLER',
          tenantId,
          branchId: branchAId,
        },
        {
          id: `phase-c-user-c-${suffix}`,
          name: 'Phase C User C',
          email: `phase-c-userc-${suffix}@test.com`,
          password: 'hashed',
          role: 'SELLER',
          tenantId,
          branchId: branchCId,
        },
      ],
    });

    const product = await prisma.product.create({
      data: { name: 'Phase C Product', tenantId, active: true },
    });
    productId = product.id;
    const variant = await prisma.variant.create({
      data: {
        productId,
        tenantId,
        sku: `PHASE-C-${suffix}`,
        price: 100,
        cost: 40,
      },
    });
    variantId = variant.id;

    await prisma.stock.createMany({
      data: [
        { tenantId, variantId, branchId: branchAId, quantity: 10 },
        { tenantId, variantId, branchId: branchBId, quantity: 2 },
      ],
    });
  });

  afterAll(async () => {
    await prisma.stockMovement.deleteMany({ where: { tenantId } });
    await prisma.stock.deleteMany({ where: { tenantId } });
    await prisma.variant.deleteMany({ where: { tenantId } });
    await prisma.product.deleteMany({ where: { tenantId } });
    await prisma.user.deleteMany({ where: { tenantId } });
    await prisma.branch.deleteMany({ where: { tenantId } });
    await prisma.tenant.deleteMany({ where: { id: tenantId } });
    await prisma.$disconnect();
  });

  it('parses expiration dates from JSON strings', () => {
    const parsed = createProductSchema.parse({
      name: 'Date Product',
      expirationDate: '2026-12-31',
    });
    expect(parsed.expirationDate?.toISOString()).toBe('2026-12-31T00:00:00.000Z');
  });

  it('blocks deleting products with variants and variants with stock or history', async () => {
    await expect(deleteProduct(productId, tenantId)).rejects.toMatchObject({
      code: 'PRODUCT_HAS_VARIANTS',
      statusCode: 409,
    });
    await expect(deleteVariant(variantId, tenantId)).rejects.toMatchObject({
      code: 'VARIANT_IN_USE',
      statusCode: 409,
    });

    const tempProduct = await prisma.product.create({
      data: { name: 'Temp delete product', tenantId },
    });
    const tempVariant = await createVariant({
      productId: tempProduct.id,
      sku: `TEMP-DEL-${suffix}`,
      price: 10,
      cost: 5,
      tenantId,
    });

    await expect(deleteVariant(tempVariant.id, tenantId)).resolves.toBeDefined();
    await expect(deleteProduct(tempProduct.id, tenantId)).resolves.toBeDefined();
  });

  it('restricts branch mutations to the branches permission', async () => {
    const sellerResponse = await branchPOST(
      authRequest('/api/branches', 'POST', tokenFor(sellerId, 'SELLER', branchAId), {
        name: 'Forbidden Branch',
        type: 'virtual',
      })
    );
    expect(sellerResponse.status).toBe(403);

    const adminResponse = await branchPOST(
      authRequest('/api/branches', 'POST', tokenFor(adminId, 'ADMIN', null), {
        name: 'Allowed Branch',
        type: 'virtual',
      })
    );
    expect(adminResponse.status).toBe(201);
    expect((await adminResponse.json()).data.name).toBe('Allowed Branch');
  });

  it('scopes stock branch and product views to the effective branch', async () => {
    const managerToken = tokenFor(managerId, 'BRANCH_MANAGER', branchAId);
    const adminToken = tokenFor(adminId, 'ADMIN', null);

    const ownBranchResponse = await stockBranchGET(
      authRequest(`/api/stock/branch/${branchAId}`, 'GET', managerToken),
      { params: Promise.resolve({ branchId: branchAId }) }
    );
    expect(ownBranchResponse.status).toBe(200);

    const otherBranchResponse = await stockBranchGET(
      authRequest(`/api/stock/branch/${branchBId}`, 'GET', managerToken),
      { params: Promise.resolve({ branchId: branchBId }) }
    );
    expect(otherBranchResponse.status).toBe(403);

    const managerProductStock = await stockProductGET(
      authRequest(`/api/stock/product/${productId}`, 'GET', managerToken),
      { params: Promise.resolve({ productId }) }
    );
    expect(managerProductStock.status).toBe(200);
    const managerRows = (await managerProductStock.json()).data as Array<{ branchId: string }>;
    expect(managerRows.map((row) => row.branchId)).toEqual([branchAId]);

    const adminProductStock = await stockProductGET(
      authRequest(`/api/stock/product/${productId}`, 'GET', adminToken),
      { params: Promise.resolve({ productId }) }
    );
    expect(adminProductStock.status).toBe(200);
    const adminRows = (await adminProductStock.json()).data as Array<{ branchId: string }>;
    expect(adminRows.map((row) => row.branchId)).toEqual(
      expect.arrayContaining([branchAId, branchBId])
    );
  });

  it('blocks branch deactivation with stock or active users and allows an unused branch', async () => {
    await expect(deactivateBranch(branchAId, tenantId)).rejects.toMatchObject({
      code: 'BRANCH_HAS_STOCK',
    });
    await expect(deactivateBranch(branchCId, tenantId)).rejects.toMatchObject({
      code: 'BRANCH_HAS_ACTIVE_USERS',
    });
    const deactivated = await deactivateBranch(branchDId, tenantId);
    expect(deactivated.active).toBe(false);
  });

  it('processes a transfer reception only once under concurrency', async () => {
    const movement = await transferStock(
      variantId,
      branchAId,
      branchBId,
      5,
      tenantId
    );
    expect(movement.status).toBe('PENDING');

    const results = await Promise.allSettled([
      receiveTransfer(movement.id, 5, tenantId),
      receiveTransfer(movement.id, 5, tenantId),
    ]);
    const fulfilled = results.filter((result) => result.status === 'fulfilled');
    const rejected = results.filter((result) => result.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const destinationStock = await prisma.stock.findUnique({
      where: {
        tenantId_variantId_branchId: {
          tenantId,
          variantId,
          branchId: branchBId,
        },
      },
    });
    expect(destinationStock?.quantity).toBe(7);
  });
});
