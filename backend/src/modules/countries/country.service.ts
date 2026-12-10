import type { BillingProviderType, PaymentGatewayType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';

export type CountryRow = {
  code: string;
  slug: string;
  name: string;
  defaultCurrencyCode: string;
  supportedCurrencies: string[];
  locale: string;
  timezone: string;
  phonePrefix: string;
  supportedPaymentGateways: PaymentGatewayType[];
  supportedBillingProviders: BillingProviderType[];
  active: boolean;
};

export type TenantLocation = {
  countryCode: string;
  countrySlug: string;
  countryName: string;
  currencyCode: string;
  locale: string;
  timezone: string;
  phonePrefix: string;
};

type TenantWithCountry = {
  countryCode: string;
  currencyCode: string | null;
  locale: string | null;
  timezone: string | null;
  country: CountryRow;
};

export const getEffectiveCurrency = (tenant: Pick<TenantWithCountry, 'currencyCode' | 'country'>): string =>
  tenant.currencyCode ?? tenant.country.defaultCurrencyCode;

export const getEffectiveLocale = (tenant: Pick<TenantWithCountry, 'locale' | 'country'>): string =>
  tenant.locale ?? tenant.country.locale;

export const getEffectiveTimezone = (tenant: Pick<TenantWithCountry, 'timezone' | 'country'>): string =>
  tenant.timezone ?? tenant.country.timezone;

export const toTenantLocation = (tenant: TenantWithCountry): TenantLocation => ({
  countryCode: tenant.countryCode,
  countrySlug: tenant.country.slug,
  countryName: tenant.country.name,
  currencyCode: getEffectiveCurrency(tenant),
  locale: getEffectiveLocale(tenant),
  timezone: getEffectiveTimezone(tenant),
  phonePrefix: tenant.country.phonePrefix,
});

export const getCountries = async (includeInactive = false) => {
  return prisma.country.findMany({
    where: includeInactive ? {} : { active: true },
    orderBy: { name: 'asc' },
    include: {
      _count: { select: { tenants: { where: { active: true } } } },
    },
  });
};

export const getCountryByCode = async (code: string, includeInactive = false) => {
  const country = await prisma.country.findUnique({
    where: { code: code.toUpperCase() },
  });

  if (!country || (!includeInactive && !country.active)) {
    throw new AppError('Country not found', 404, 'COUNTRY_NOT_FOUND');
  }

  return country;
};

export const getCountryBySlug = async (slug: string, includeInactive = false) => {
  const country = await prisma.country.findUnique({
    where: { slug: slug.toLowerCase() },
  });

  if (!country || (!includeInactive && !country.active)) {
    throw new AppError('Country not found', 404, 'COUNTRY_NOT_FOUND');
  }

  return country;
};

export const assertGatewayAllowed = (
  country: Pick<CountryRow, 'supportedPaymentGateways'>,
  gateway: PaymentGatewayType
): void => {
  if (!country.supportedPaymentGateways.includes(gateway)) {
    throw new AppError(
      `Payment gateway ${gateway} is not supported in this country`,
      400,
      'PAYMENT_GATEWAY_NOT_SUPPORTED'
    );
  }
};

export const assertBillingAllowed = (
  country: Pick<CountryRow, 'supportedBillingProviders'>,
  provider: BillingProviderType
): void => {
  if (!country.supportedBillingProviders.includes(provider)) {
    throw new AppError(
      `Billing provider ${provider} is not supported in this country`,
      400,
      'BILLING_PROVIDER_NOT_SUPPORTED'
    );
  }
};

export const assertCurrencyAllowed = (
  country: Pick<CountryRow, 'supportedCurrencies'>,
  currencyCode: string
): void => {
  if (
    country.supportedCurrencies.length > 0 &&
    !country.supportedCurrencies.includes(currencyCode.toUpperCase())
  ) {
    throw new AppError(
      `Currency ${currencyCode} is not supported in this country`,
      400,
      'CURRENCY_NOT_SUPPORTED'
    );
  }
};

export const getEffectiveTenantContext = async (tenantId: string) => {
  const tenant = await prisma.tenant.findFirst({
    where: { id: tenantId, active: true },
    include: { country: true },
  });

  if (!tenant) {
    throw new AppError('Tenant not found', 404, 'TENANT_NOT_FOUND');
  }

  assertCurrencyAllowed(tenant.country, getEffectiveCurrency(tenant));

  return {
    tenant,
    country: tenant.country,
    location: toTenantLocation(tenant),
    currencyCode: getEffectiveCurrency(tenant),
  };
};

export const validateTenantCountrySelection = async (input: {
  countryCode: string;
  currencyCode?: string | null;
}) => {
  const country = await getCountryByCode(input.countryCode);

  if (input.currencyCode) {
    assertCurrencyAllowed(country, input.currencyCode);
  }

  return country;
};
