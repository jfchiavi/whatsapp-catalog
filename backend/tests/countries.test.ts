import { afterAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { prisma } from '../src/lib/prisma';
import { AppError } from '../src/lib/errors';
import { generateAccessToken } from '../src/lib/auth';
import { hasPermission } from '../src/lib/permissions';
import {
  getCountries,
  getCountryByCode,
  getCountryBySlug,
  getEffectiveTenantContext,
  validateTenantCountrySelection,
} from '../src/modules/countries/country.service';
import { createTenant } from '../src/modules/platform/platform.service';
import { PUT as putTenantConfig } from '../src/app/api/tenants/[id]/config/route';

const createdTenantIds: string[] = [];

afterAll(async () => {
  if (createdTenantIds.length > 0) {
    await prisma.tenant.deleteMany({ where: { id: { in: createdTenantIds } } });
  }
  await prisma.$disconnect();
});

describe('countries', () => {
  it('lists Bolivia and Argentina as active countries', async () => {
    const countries = await getCountries();
    const codes = countries.map((country) => country.code);

    expect(codes).toContain('BO');
    expect(codes).toContain('AR');
  });

  it('resolves a country by slug and code', async () => {
    const bySlug = await getCountryBySlug('ar');
    expect(bySlug.code).toBe('AR');
    expect(bySlug.defaultCurrencyCode).toBe('ARS');
    expect(bySlug.supportedPaymentGateways).toContain('MERCADO_PAGO');

    const byCode = await getCountryByCode('bo');
    expect(byCode.slug).toBe('bo');
    expect(byCode.defaultCurrencyCode).toBe('BOB');
  });

  it('rejects an unknown country', async () => {
    await expect(getCountryByCode('ZZ')).rejects.toThrow(AppError);
  });

  it('rejects a currency not supported by the country', async () => {
    await expect(
      validateTenantCountrySelection({ countryCode: 'AR', currencyCode: 'BOB' })
    ).rejects.toMatchObject({ code: 'CURRENCY_NOT_SUPPORTED' });

    await expect(
      validateTenantCountrySelection({ countryCode: 'BO', currencyCode: 'ARS' })
    ).rejects.toMatchObject({ code: 'CURRENCY_NOT_SUPPORTED' });
  });

  it('creates a tenant in Argentina and resolves ARS as the effective currency', async () => {
    const suffix = Date.now();
    const tenant = await createTenant({
      name: `AR Tenant ${suffix}`,
      slug: `ar-tenant-${suffix}`,
      countryCode: 'AR',
    });
    createdTenantIds.push(tenant.id);

    expect(tenant.countryCode).toBe('AR');
    expect(tenant.country.slug).toBe('ar');

    const context = await getEffectiveTenantContext(tenant.id);
    expect(context.currencyCode).toBe('ARS');
    expect(context.location.countrySlug).toBe('ar');
    expect(context.location.phonePrefix).toBe('+54');
  });

  it('allows tenant admins to update their own currency but not their country', async () => {
    const suffix = Date.now();
    const tenant = await prisma.tenant.create({
      data: {
        name: `Settings Tenant ${suffix}`,
        slug: `settings-tenant-${suffix}`,
        countryCode: 'BO',
      },
    });
    createdTenantIds.push(tenant.id);

    expect(hasPermission('ADMIN', 'settings')).toBe(true);
    expect(hasPermission('SUPER_ADMIN', 'settings')).toBe(true);

    const token = generateAccessToken({
      userId: `settings-admin-${suffix}`,
      role: 'ADMIN',
      tenantId: tenant.id,
      branchId: null,
    });

    const update = (body: unknown) =>
      putTenantConfig(
        new NextRequest(`http://localhost/api/tenants/${tenant.id}/config`, {
          method: 'PUT',
          headers: {
            authorization: `Bearer ${token}`,
            'content-type': 'application/json',
          },
          body: JSON.stringify(body),
        }),
        { params: Promise.resolve({ id: tenant.id }) }
      );

    const countryChange = await update({ countryCode: 'AR' });
    expect(countryChange.status).toBe(403);

    const currencyChange = await update({ currencyCode: 'BOB' });
    expect(currencyChange.status).toBe(200);

    const body = await currencyChange.json();
    expect(body.data.currencyCode).toBe('BOB');
    expect(body.data.effectiveCurrencyCode).toBe('BOB');
  });

  it('prevents tenant admins from reading another tenant config', async () => {
    const suffix = Date.now();
    const tenant = await prisma.tenant.create({
      data: {
        name: `Isolation Tenant ${suffix}`,
        slug: `isolation-tenant-${suffix}`,
        countryCode: 'BO',
      },
    });
    createdTenantIds.push(tenant.id);

    const token = generateAccessToken({
      userId: `isolation-admin-${suffix}`,
      role: 'ADMIN',
      tenantId: tenant.id,
      branchId: null,
    });

    const response = await putTenantConfig(
      new NextRequest(`http://localhost/api/tenants/other-tenant/config`, {
        method: 'PUT',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ name: 'Hacked' }),
      }),
      { params: Promise.resolve({ id: 'other-tenant' }) }
    );

    expect(response.status).toBe(403);
  });
});
