import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import {
  extractSubdomainSlug,
  getMainDomain,
  isMainPlatformHost,
  normalizeHostname,
} from '@/lib/domain';
import {
  getEffectiveCurrency,
  getEffectiveLocale,
  getEffectiveTimezone,
} from '@/modules/countries/country.service';

const publicTenantSelect = {
  id: true,
  name: true,
  slug: true,
  domain: true,
  countryCode: true,
  currencyCode: true,
  locale: true,
  timezone: true,
  logoUrl: true,
  primaryColor: true,
  description: true,
  whatsappNumber: true,
  country: true,
  paymentConfigs: {
    where: { isActive: true },
    select: { gateway: true },
  },
} satisfies Prisma.TenantSelect;

type PublicTenantRow = Prisma.TenantGetPayload<{ select: typeof publicTenantSelect }>;

const toPublicTenantConfig = (tenant: PublicTenantRow) => {
  const { paymentConfigs, ...publicTenant } = tenant;
  return {
    ...publicTenant,
    hasOnlinePayments: paymentConfigs.some((config) =>
      tenant.country.supportedPaymentGateways.includes(config.gateway)
    ),
    currencyCode: getEffectiveCurrency(tenant),
    locale: getEffectiveLocale(tenant),
    timezone: getEffectiveTimezone(tenant),
  };
};

export const resolvePublicTenantByHost = async (rawHost: string) => {
  const host = normalizeHostname(rawHost);
  if (!host) {
    throw new AppError('Invalid host', 400, 'VALIDATION_ERROR');
  }

  const mainDomain = getMainDomain();
  if (mainDomain && isMainPlatformHost(host, mainDomain)) {
    return null;
  }

  const byDomain = await prisma.tenant.findFirst({
    where: {
      domain: { equals: host, mode: 'insensitive' },
      active: true,
    },
    select: publicTenantSelect,
  });
  if (byDomain) return toPublicTenantConfig(byDomain);

  if (mainDomain) {
    const slug = extractSubdomainSlug(host, mainDomain);
    if (slug) {
      const bySlug = await prisma.tenant.findFirst({
        where: { slug, active: true },
        select: publicTenantSelect,
      });
      if (bySlug) return toPublicTenantConfig(bySlug);
    }
  }

  return null;
};
