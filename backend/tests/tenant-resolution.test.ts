import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { prisma } from '../src/lib/prisma';
import { generateAccessToken } from '../src/lib/auth';
import { normalizeHostname, normalizeTenantDomain } from '../src/lib/domain';
import { createTenant, updateTenant } from '../src/modules/platform/platform.service';
import { updateTenantConfigSchema } from '../src/validators/tenant.schema';
import { GET as resolveTenantGET } from '../src/app/api/public/tenants/resolve/route';
import { PUT as putTenantConfig } from '../src/app/api/tenants/[id]/config/route';

describe('Public tenant resolution by host', () => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const mainDomain = `platform-${suffix}.test`;
  const previousMainDomain = process.env.MAIN_DOMAIN;
  const createdTenantIds: string[] = [];

  const alphaSlug = `alpha-${suffix}`;
  const betaSlug = `beta-${suffix}`;
  const customDomainTenantSlug = `custom-${suffix}`;
  const inactiveSlug = `inactive-${suffix}`;
  const alphaDomain = `custom-${suffix}.com`;
  const subdomainCollisionDomain = `${alphaSlug}.${mainDomain}`;
  const inactiveDomain = `inactive-${suffix}.com`;

  let tenantAId = '';
  let tenantBId = '';
  let tenantCId = '';
  let tenantDId = '';

  const resolve = (host?: string) => {
    const query = host === undefined ? '' : `?host=${encodeURIComponent(host)}`;
    return resolveTenantGET(
      new NextRequest(`http://localhost/api/public/tenants/resolve${query}`)
    );
  };

  beforeAll(async () => {
    process.env.MAIN_DOMAIN = mainDomain;

    const tenantA = await createTenant({
      name: `Resolution Alpha ${suffix}`,
      slug: alphaSlug,
      countryCode: 'BO',
      domain: `HTTPS://${alphaDomain.toUpperCase()}:443/path`,
    });
    tenantAId = tenantA.id;
    createdTenantIds.push(tenantA.id);

    const tenantB = await createTenant({
      name: `Resolution Beta ${suffix}`,
      slug: betaSlug,
      countryCode: 'BO',
    });
    tenantBId = tenantB.id;
    createdTenantIds.push(tenantB.id);

    const tenantC = await createTenant({
      name: `Resolution Custom ${suffix}`,
      slug: customDomainTenantSlug,
      countryCode: 'BO',
      domain: subdomainCollisionDomain,
    });
    tenantCId = tenantC.id;
    createdTenantIds.push(tenantC.id);

    await prisma.tenantPaymentConfig.create({
      data: {
        tenantId: tenantA.id,
        gateway: 'LIBELULA',
        credentialsEncrypted: { appkey: 'encrypted-test-key' },
        isActive: true,
      },
    });

    const inactive = await prisma.tenant.create({
      data: {
        name: `Resolution Inactive ${suffix}`,
        slug: inactiveSlug,
        countryCode: 'BO',
        domain: inactiveDomain,
        active: false,
      },
    });
    tenantDId = inactive.id;
    createdTenantIds.push(inactive.id);
  });

  afterAll(async () => {
    await prisma.tenant.deleteMany({ where: { id: { in: createdTenantIds } } });
    if (previousMainDomain === undefined) {
      delete process.env.MAIN_DOMAIN;
    } else {
      process.env.MAIN_DOMAIN = previousMainDomain;
    }
  });

  it('resolves an exact custom domain after normalization', async () => {
    const response = await resolve(`  ${alphaDomain.toUpperCase()}:443.  `);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(body.data.id).toBe(tenantAId);
    expect(body.data.domain).toBe(alphaDomain);
    expect(body.data.currencyCode).toBe('BOB');
    expect(body.data.locale).toBe('es-BO');
    expect(body.data.timezone).toBe('America/La_Paz');
    expect(body.data.country.code).toBe('BO');
    expect(body.data.hasOnlinePayments).toBe(true);
  });

  it('resolves a subdomain of MAIN_DOMAIN by tenant slug', async () => {
    const response = await resolve(`${betaSlug}.${mainDomain}`);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.id).toBe(tenantBId);
    expect(body.data.slug).toBe(betaSlug);
    expect(body.data.hasOnlinePayments).toBe(false);
  });

  it('prefers an exact custom domain over a matching subdomain slug', async () => {
    const response = await resolve(subdomainCollisionDomain);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data.id).toBe(tenantCId);
    expect(body.data.id).not.toBe(tenantAId);
  });

  it('returns 404 for platform root, www, unknown subdomains and inactive tenants', async () => {
    for (const host of [
      mainDomain,
      `www.${mainDomain}`,
      `missing-${suffix}.${mainDomain}`,
      inactiveDomain,
      `a.b.${mainDomain}`,
    ]) {
      const response = await resolve(host);
      expect(response.status).toBe(404);
      expect((await response.json()).error.code).toBe('TENANT_NOT_FOUND');
    }
  });

  it('rejects missing or invalid host parameters', async () => {
    const missing = await resolve();
    expect(missing.status).toBe(400);
    expect((await missing.json()).error.code).toBe('VALIDATION_ERROR');

    const invalid = await resolve('not a valid host');
    expect(invalid.status).toBe(400);
    expect((await invalid.json()).error.code).toBe('VALIDATION_ERROR');
  });
});

describe('Tenant domain normalization and uniqueness', () => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const createdTenantIds: string[] = [];

  afterAll(async () => {
    await prisma.tenant.deleteMany({ where: { id: { in: createdTenantIds } } });
  });

  it('normalizes hostnames and custom domains', () => {
    expect(normalizeHostname('  HTTPS://MiTienda.COM:443/foo?x=1  ')).toBe('mitienda.com');
    expect(normalizeTenantDomain('MiTienda.com.')).toBe('mitienda.com');
    expect(normalizeTenantDomain('localhost')).toBeNull();
    expect(normalizeTenantDomain('not a domain')).toBeNull();
    expect(normalizeTenantDomain('-bad.com')).toBeNull();
    expect(normalizeTenantDomain('user@example.com')).toBeNull();
    expect(normalizeTenantDomain('')).toBeNull();
  });

  it('normalizes domains in the tenant config schema', () => {
    const parsed = updateTenantConfigSchema.safeParse({
      domain: ' HTTPS://MiTienda.COM:443/some-path ',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.domain).toBe('mitienda.com');

    const cleared = updateTenantConfigSchema.safeParse({ domain: '' });
    expect(cleared.success).toBe(true);
    if (cleared.success) expect(cleared.data.domain).toBeNull();

    expect(updateTenantConfigSchema.safeParse({ domain: 'not a domain' }).success).toBe(false);
  });

  it('normalizes on create and rejects duplicate domains with DOMAIN_TAKEN', async () => {
    const domain = `MiTienda-${suffix}.COM`;
    const first = await createTenant({
      name: `Domain First ${suffix}`,
      slug: `domain-first-${suffix}`,
      countryCode: 'BO',
      domain: `HTTPS://${domain}:443/path`,
    });
    createdTenantIds.push(first.id);
    expect(first.domain).toBe(`mitienda-${suffix}.com`);

    await expect(
      createTenant({
        name: `Domain Second ${suffix}`,
        slug: `domain-second-${suffix}`,
        countryCode: 'BO',
        domain: `mitienda-${suffix}.com`,
      })
    ).rejects.toMatchObject({ code: 'DOMAIN_TAKEN' });
  });

  it('rejects duplicate domains on service and tenant config route, and allows clearing', async () => {
    const first = await prisma.tenant.create({
      data: {
        name: `Own Domain First ${suffix}`,
        slug: `own-domain-first-${suffix}`,
        countryCode: 'BO',
        domain: `own-first-${suffix}.com`,
      },
    });
    const second = await prisma.tenant.create({
      data: {
        name: `Own Domain Second ${suffix}`,
        slug: `own-domain-second-${suffix}`,
        countryCode: 'BO',
      },
    });
    createdTenantIds.push(first.id, second.id);

    await expect(
      updateTenant(second.id, { domain: `OWN-FIRST-${suffix}.COM` })
    ).rejects.toMatchObject({ code: 'DOMAIN_TAKEN' });

    const token = generateAccessToken({
      userId: `domain-admin-${suffix}`,
      role: 'ADMIN',
      tenantId: second.id,
      branchId: null,
    });
    const put = (body: unknown) =>
      putTenantConfig(
        new NextRequest(`http://localhost/api/tenants/${second.id}/config`, {
          method: 'PUT',
          headers: {
            authorization: `Bearer ${token}`,
            'content-type': 'application/json',
          },
          body: JSON.stringify(body),
        }),
        { params: Promise.resolve({ id: second.id }) }
      );

    const conflict = await put({ domain: `own-first-${suffix}.com` });
    expect(conflict.status).toBe(409);
    expect((await conflict.json()).error.code).toBe('DOMAIN_TAKEN');

    const normalized = await put({ domain: `HTTPS://Nuevo-${suffix}.COM:443/x` });
    expect(normalized.status).toBe(200);
    expect((await normalized.json()).data.domain).toBe(`nuevo-${suffix}.com`);

    const cleared = await put({ domain: null });
    expect(cleared.status).toBe(200);
    expect((await cleared.json()).data.domain).toBeNull();
  });
});
