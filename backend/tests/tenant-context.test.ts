import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { prisma } from '../src/lib/prisma';
import { generateAccessToken } from '../src/lib/auth';
import { POST as createCartPOST } from '../src/app/api/carts/route';
import { GET as getCartGET } from '../src/app/api/carts/[id]/route';

describe('Public tenant context', () => {
  const suffix = Date.now().toString();
  const tenantAId = `ctx-a-${suffix}`;
  const tenantBId = `ctx-b-${suffix}`;

  const postCart = (body: unknown, tenantId?: string) =>
    createCartPOST(
      new NextRequest('http://localhost/api/carts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(tenantId ? { 'X-Tenant-ID': tenantId } : {}),
        },
        body: JSON.stringify(body),
      })
    );

  beforeAll(async () => {
    await prisma.tenant.createMany({
      data: [
        { id: tenantAId, name: 'Context Tenant A', slug: `ctx-a-${suffix}`, countryCode: 'BO' },
        { id: tenantBId, name: 'Context Tenant B', slug: `ctx-b-${suffix}`, countryCode: 'BO' },
      ],
    });
  });

  afterAll(async () => {
    await prisma.cart.deleteMany({ where: { tenantId: { in: [tenantAId, tenantBId] } } });
    await prisma.tenant.deleteMany({ where: { id: { in: [tenantAId, tenantBId] } } });
    await prisma.$disconnect();
  });

  it('rejects a cart creation without a validated tenant context', async () => {
    const response = await postCart({ tenantId: tenantAId, sessionId: `no-ctx-${suffix}` });

    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe('TENANT_REQUIRED');
  });

  it('derives the tenant from the header and ignores tenantId in the body', async () => {
    const response = await postCart(
      { tenantId: tenantAId, sessionId: `ctx-${suffix}` },
      tenantBId
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.tenantId).toBe(tenantBId);
    expect(body.data.tenantId).not.toBe(tenantAId);
  });

  it('prefers the authenticated JWT tenant over the X-Tenant-ID header', async () => {
    const token = generateAccessToken({
      userId: 'ctx-user',
      role: 'SELLER',
      tenantId: tenantAId,
      branchId: null,
    });
    const response = await createCartPOST(
      new NextRequest('http://localhost/api/carts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Tenant-ID': tenantBId,
        },
        body: JSON.stringify({ sessionId: `ctx-jwt-${suffix}` }),
      })
    );

    expect(response.status).toBe(200);
    expect((await response.json()).data.tenantId).toBe(tenantAId);
  });

  it('does not expose a cart of another tenant', async () => {
    const created = await postCart({ sessionId: `ctx-owner-${suffix}` }, tenantAId);
    const cart = (await created.json()).data;

    const foreign = await getCartGET(
      new NextRequest(`http://localhost/api/carts/${cart.id}`, {
        headers: { 'X-Tenant-ID': tenantBId },
      }),
      { params: Promise.resolve({ id: cart.id }) }
    );

    expect(foreign.status).toBe(404);
    expect((await foreign.json()).error.code).toBe('NOT_FOUND');
  });
});
