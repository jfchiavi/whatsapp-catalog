import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { prisma } from '../src/lib/prisma';
import { GET as marketplaceGET } from '../src/app/api/marketplace/products/route';
import { GET as marketplaceTenantsGET } from '../src/app/api/marketplace/tenants/route';
import { GET as tenantConfigGET } from '../src/app/api/tenant/[slug]/config/route';

describe('Country marketplace', () => {
  const suffix = Date.now().toString();
  const boTenantId = `mk-bo-${suffix}`;
  const boSecondTenantId = `mk-bo-two-${suffix}`;
  const arTenantId = `mk-ar-${suffix}`;
  const inactiveTenantId = `mk-off-${suffix}`;
  const productIds: string[] = [];
  const baseAttributeToken = `BaseUnica${suffix}`;
  const variantAttributeToken = `VarianteUnica${suffix}`;

  const getProducts = (query: Record<string, string | number> = {}) =>
    marketplaceGET(
      new NextRequest(
        `http://localhost/api/marketplace/products?${new URLSearchParams(
          Object.entries(query).map(([key, value]) => [key, String(value)])
        )}`
      )
    );

  const getTenants = (query: Record<string, string> = {}) =>
    marketplaceTenantsGET(
      new NextRequest(
        `http://localhost/api/marketplace/tenants?${new URLSearchParams(query)}`
      )
    );

  const getTenantConfig = (slug: string, query = '') =>
    tenantConfigGET(new NextRequest(`http://localhost/api/tenant/${slug}/config${query}`), {
      params: Promise.resolve({ slug }),
    });

  beforeAll(async () => {
    await prisma.tenant.createMany({
      data: [
        {
          id: boTenantId,
          name: 'Marketplace BO',
          slug: `mk-bo-${suffix}`,
          countryCode: 'BO',
          primaryColor: '#123456',
        },
        {
          id: boSecondTenantId,
          name: 'Marketplace BO Dos',
          slug: `mk-bo-two-${suffix}`,
          countryCode: 'BO',
        },
        {
          id: arTenantId,
          name: 'Marketplace AR',
          slug: `mk-ar-${suffix}`,
          countryCode: 'AR',
        },
        {
          id: inactiveTenantId,
          name: 'Marketplace Off',
          slug: `mk-off-${suffix}`,
          countryCode: 'BO',
          active: false,
        },
      ],
    });

    const alpha = await prisma.product.create({
      data: {
        name: `Producto BO Alpha ${suffix}`,
        tenantId: boTenantId,
        baseAttributes: { material: baseAttributeToken },
        createdAt: new Date('2026-01-02T00:00:00.000Z'),
      },
    });
    const beta = await prisma.product.create({
      data: {
        name: `Producto BO Beta ${suffix}`,
        tenantId: boTenantId,
        baseAttributes: { color: 'Rojo' },
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    });
    const gamma = await prisma.product.create({
      data: {
        name: `Producto BO Gamma ${suffix}`,
        tenantId: boTenantId,
        baseAttributes: { material: 'Yeso' },
        createdAt: new Date('2026-01-03T00:00:00.000Z'),
      },
    });
    const secondTenantProduct = await prisma.product.create({
      data: {
        name: `Producto BO Dos ${suffix}`,
        tenantId: boSecondTenantId,
        createdAt: new Date('2026-01-04T00:00:00.000Z'),
      },
    });
    const arProduct = await prisma.product.create({
      data: {
        name: `Producto AR ${suffix}`,
        tenantId: arTenantId,
        createdAt: new Date('2026-01-05T00:00:00.000Z'),
      },
    });
    const inactiveProduct = await prisma.product.create({
      data: {
        name: `Producto BO Inactivo ${suffix}`,
        tenantId: boTenantId,
        active: false,
        createdAt: new Date('2026-01-06T00:00:00.000Z'),
      },
    });
    const inactiveTenantProduct = await prisma.product.create({
      data: {
        name: `Producto Tenant Inactivo ${suffix}`,
        tenantId: inactiveTenantId,
      },
    });

    productIds.push(
      alpha.id,
      beta.id,
      gamma.id,
      secondTenantProduct.id,
      arProduct.id,
      inactiveProduct.id,
      inactiveTenantProduct.id
    );

    await prisma.tenantPaymentConfig.create({
      data: {
        tenantId: arTenantId,
        gateway: 'MERCADO_PAGO',
        credentialsEncrypted: { accessToken: 'encrypted-test-token' },
        isActive: true,
      },
    });

    await prisma.variant.createMany({
      data: [
        {
          tenantId: boTenantId,
          productId: alpha.id,
          sku: `alpha-high-${suffix}`,
          price: 100,
          cost: 50,
        },
        {
          tenantId: boTenantId,
          productId: alpha.id,
          sku: `alpha-low-${suffix}`,
          price: 80,
          cost: 40,
          attributes: { acabado: variantAttributeToken },
        },
        {
          tenantId: boTenantId,
          productId: beta.id,
          sku: `beta-${suffix}`,
          price: 50,
          cost: 20,
        },
        {
          tenantId: arTenantId,
          productId: arProduct.id,
          sku: `ar-${suffix}`,
          price: 25,
          cost: 10,
        },
      ],
    });
  });

  afterAll(async () => {
    await prisma.variant.deleteMany({ where: { productId: { in: productIds } } });
    await prisma.product.deleteMany({ where: { id: { in: productIds } } });
    await prisma.tenant.deleteMany({
      where: { id: { in: [boTenantId, boSecondTenantId, arTenantId, inactiveTenantId] } },
    });
    await prisma.$disconnect();
  });

  it('searches names case-insensitively and preserves q as a compatibility alias', async () => {
    const response = await getProducts({ search: suffix.toLowerCase(), country: 'bo' });
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.data.map((product: { name: string }) => product.name)).toContain(
      `Producto BO Alpha ${suffix}`
    );

    const legacyResponse = await getProducts({ q: suffix, country: 'bo' });
    expect((await legacyResponse.json()).meta.total).toBeGreaterThan(0);
  });

  it('searches product base attributes and variant attributes', async () => {
    const baseResponse = await getProducts({ search: baseAttributeToken, country: 'bo' });
    const baseBody = await baseResponse.json();
    expect(baseBody.data).toHaveLength(1);
    expect(baseBody.data[0].name).toBe(`Producto BO Alpha ${suffix}`);

    const variantResponse = await getProducts({
      search: variantAttributeToken,
      country: 'bo',
    });
    const variantBody = await variantResponse.json();
    expect(variantBody.data).toHaveLength(1);
    expect(variantBody.data[0].id).toBeDefined();
    expect(variantBody.data[0].variants[0].price).toBe(80);
  });

  it('filters by tenant slug and excludes inactive products and tenants', async () => {
    const response = await getProducts({
      search: suffix,
      country: 'bo',
      tenantSlug: `mk-bo-${suffix}`,
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.meta.total).toBe(3);
    expect(body.data.every((product: { tenant: { slug: string } }) => product.tenant.slug === `mk-bo-${suffix}`)).toBe(true);
    expect(body.data.some((product: { name: string }) => product.name.includes('Inactivo'))).toBe(false);
    expect(body.data.some((product: { tenant: { slug: string } }) => product.tenant.slug === `mk-off-${suffix}`)).toBe(false);
  });

  it('sorts by newest and by minimum variant price with variant-less products last', async () => {
    const newest = await getProducts({
      search: suffix,
      country: 'bo',
      tenantSlug: `mk-bo-${suffix}`,
      sort: 'newest',
    });
    const newestBody = await newest.json();
    expect(newestBody.data.map((product: { name: string }) => product.name)).toEqual([
      `Producto BO Gamma ${suffix}`,
      `Producto BO Alpha ${suffix}`,
      `Producto BO Beta ${suffix}`,
    ]);

    const ascending = await getProducts({
      search: suffix,
      country: 'bo',
      tenantSlug: `mk-bo-${suffix}`,
      sort: 'price_asc',
    });
    const ascendingBody = await ascending.json();
    expect(ascendingBody.data.map((product: { name: string }) => product.name)).toEqual([
      `Producto BO Beta ${suffix}`,
      `Producto BO Alpha ${suffix}`,
      `Producto BO Gamma ${suffix}`,
    ]);
    expect(ascendingBody.data[1].variants[0].price).toBe(80);

    const descending = await getProducts({
      search: suffix,
      country: 'bo',
      tenantSlug: `mk-bo-${suffix}`,
      sort: 'price_desc',
    });
    const descendingBody = await descending.json();
    expect(descendingBody.data.map((product: { name: string }) => product.name)).toEqual([
      `Producto BO Alpha ${suffix}`,
      `Producto BO Beta ${suffix}`,
      `Producto BO Gamma ${suffix}`,
    ]);
  });

  it('paginates without duplicates and reports the real total', async () => {
    const first = await getProducts({
      search: suffix,
      country: 'bo',
      tenantSlug: `mk-bo-${suffix}`,
      page: 1,
      pageSize: 2,
      sort: 'newest',
    });
    const firstBody = await first.json();
    expect(firstBody.data).toHaveLength(2);
    expect(firstBody.meta).toEqual({ page: 1, pageSize: 2, total: 3 });

    const second = await getProducts({
      search: suffix,
      country: 'bo',
      tenantSlug: `mk-bo-${suffix}`,
      page: 2,
      pageSize: 2,
      sort: 'newest',
    });
    const secondBody = await second.json();
    expect(secondBody.data).toHaveLength(1);
    expect(secondBody.meta).toEqual({ page: 2, pageSize: 2, total: 3 });

    const firstIds = firstBody.data.map((product: { id: string }) => product.id);
    const secondIds = secondBody.data.map((product: { id: string }) => product.id);
    expect(firstIds.some((id: string) => secondIds.includes(id))).toBe(false);
  });

  it('rejects invalid query parameters with the validation envelope', async () => {
    const invalidQueries: Record<string, string | number>[] = [
      { page: 0 },
      { page: 'abc' },
      { pageSize: 101 },
      { sort: 'invalid' },
      { tenantSlug: 'Bad_Slug' },
    ];

    for (const query of invalidQueries) {
      const response = await getProducts(query);
      const body = await response.json();
      expect(response.status).toBe(400);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('lists active country tenants independently of product pagination', async () => {
    const response = await getTenants({ country: 'bo' });
    const body = await response.json();

    expect(response.status).toBe(200);
    const first = body.data.find((tenant: { slug: string }) => tenant.slug === `mk-bo-${suffix}`);
    const second = body.data.find((tenant: { slug: string }) => tenant.slug === `mk-bo-two-${suffix}`);

    expect(first).toMatchObject({
      id: boTenantId,
      primaryColor: '#123456',
      productCount: 3,
    });
    expect(second).toMatchObject({ productCount: 1 });
    expect(body.data.some((tenant: { slug: string }) => tenant.slug === `mk-ar-${suffix}`)).toBe(false);
    expect(body.data.some((tenant: { slug: string }) => tenant.slug === `mk-off-${suffix}`)).toBe(false);
  });

  it('returns an empty page for another country while keeping tenant config country-aware', async () => {
    const empty = await getProducts({ search: suffix, country: 'zz' });
    const emptyBody = await empty.json();
    expect(empty.status).toBe(200);
    expect(emptyBody.data).toHaveLength(0);
    expect(emptyBody.meta.total).toBe(0);

    const response = await getTenantConfig(`mk-ar-${suffix}`, '?country=ar');
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.slug).toBe(`mk-ar-${suffix}`);
    expect(body.data.countryCode).toBe('AR');
    expect(body.data.currencyCode).toBe('ARS');
    expect(body.data.hasOnlinePayments).toBe(true);

    const boResponse = await getTenantConfig(`mk-bo-${suffix}`, '?country=bo');
    expect(boResponse.status).toBe(200);
    expect((await boResponse.json()).data.hasOnlinePayments).toBe(false);
  });

  it('rejects tenant configs outside the country or inactive tenants', async () => {
    const wrongCountry = await getTenantConfig(`mk-ar-${suffix}`, '?country=bo');
    expect(wrongCountry.status).toBe(404);
    expect((await wrongCountry.json()).error.code).toBe('TENANT_NOT_FOUND');

    const inactive = await getTenantConfig(`mk-off-${suffix}`, '?country=bo');
    expect(inactive.status).toBe(404);
  });
});
