import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { prisma } from '../src/lib/prisma';
import { GET as marketplaceGET } from '../src/app/api/marketplace/products/route';
import { GET as tenantConfigGET } from '../src/app/api/tenant/[slug]/config/route';

describe('Country marketplace', () => {
  const suffix = Date.now().toString();
  const boTenantId = `mk-bo-${suffix}`;
  const arTenantId = `mk-ar-${suffix}`;
  const inactiveTenantId = `mk-off-${suffix}`;
  const productIds: string[] = [];

  const getProducts = (query: string) =>
    marketplaceGET(new NextRequest(`http://localhost/api/marketplace/products?${query}`));

  const getTenantConfig = (slug: string, query = '') =>
    tenantConfigGET(new NextRequest(`http://localhost/api/tenant/${slug}/config${query}`), {
      params: Promise.resolve({ slug }),
    });

  beforeAll(async () => {
    const tenants = await prisma.tenant.createMany({
      data: [
        { id: boTenantId, name: 'Marketplace BO', slug: `mk-bo-${suffix}`, countryCode: 'BO' },
        { id: arTenantId, name: 'Marketplace AR', slug: `mk-ar-${suffix}`, countryCode: 'AR' },
        { id: inactiveTenantId, name: 'Marketplace Off', slug: `mk-off-${suffix}`, countryCode: 'BO', active: false },
      ],
    });
    expect(tenants.count).toBe(3);

    const products = await prisma.product.createMany({
      data: [
        { name: `Producto BO ${suffix}`, tenantId: boTenantId },
        { name: `Producto AR ${suffix}`, tenantId: arTenantId },
        { name: `Producto Inactivo ${suffix}`, tenantId: inactiveTenantId },
      ],
    });
    expect(products.count).toBe(3);

    const created = await prisma.product.findMany({
      where: { name: { contains: suffix } },
      select: { id: true },
    });
    productIds.push(...created.map((product) => product.id));
  });

  afterAll(async () => {
    await prisma.product.deleteMany({ where: { id: { in: productIds } } });
    await prisma.tenant.deleteMany({
      where: { id: { in: [boTenantId, arTenantId, inactiveTenantId] } },
    });
    await prisma.$disconnect();
  });

  it('returns only active tenants when no country is requested', async () => {
    const response = await getProducts(`q=${suffix}`);
    expect(response.status).toBe(200);

    const body = await response.json();
    const slugs = body.data.map((product: { tenant: { slug: string } }) => product.tenant.slug);

    expect(slugs).toContain(`mk-bo-${suffix}`);
    expect(slugs).toContain(`mk-ar-${suffix}`);
    expect(slugs).not.toContain(`mk-off-${suffix}`);
  });

  it('filters products by country slug', async () => {
    const response = await getProducts(`q=${suffix}&country=ar`);
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].tenant.slug).toBe(`mk-ar-${suffix}`);
    expect(body.data[0].tenant.country.slug).toBe('ar');
    expect(body.meta.total).toBe(1);
  });

  it('accepts a country code as well as a slug', async () => {
    const response = await getProducts(`q=${suffix}&country=BO`);
    const body = await response.json();

    expect(body.data).toHaveLength(1);
    expect(body.data[0].tenant.slug).toBe(`mk-bo-${suffix}`);
    expect(body.data[0].tenant.country.code).toBe('BO');
  });

  it('returns no products for a country without matching tenants', async () => {
    const response = await getProducts(`q=${suffix}&country=zz`);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data).toHaveLength(0);
    expect(body.meta.total).toBe(0);
  });

  it('resolves a tenant config scoped to its country', async () => {
    const response = await getTenantConfig(`mk-ar-${suffix}`, '?country=ar');
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.data.slug).toBe(`mk-ar-${suffix}`);
    expect(body.data.countryCode).toBe('AR');
    expect(body.data.currencyCode).toBe('ARS');
  });

  it('rejects a tenant that does not belong to the country in the URL', async () => {
    const response = await getTenantConfig(`mk-ar-${suffix}`, '?country=bo');
    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe('TENANT_NOT_FOUND');
  });

  it('rejects an inactive tenant even with the right country', async () => {
    const response = await getTenantConfig(`mk-off-${suffix}`, '?country=bo');
    expect(response.status).toBe(404);
  });
});
