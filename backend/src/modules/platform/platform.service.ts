import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { AppError } from '@/lib/errors';
import { validateTenantCountrySelection } from '@/modules/countries/country.service';

export const getAllTenants = async () => {
  return prisma.tenant.findMany({
    include: {
      country: true,
      _count: {
        select: {
          users: true,
          products: true,
          branches: true,
        },
      },
    },
    orderBy: { name: 'asc' },
  });
};

export const getTenantById = async (id: string) => {
  const tenant = await prisma.tenant.findUnique({
    where: { id },
    include: {
      country: true,
      _count: {
        select: {
          users: true,
          products: true,
          branches: true,
        },
      },
    },
  });

  if (!tenant) {
    throw new AppError('Tenant not found', 404, 'NOT_FOUND');
  }

  return tenant;
};

export const createTenant = async (data: {
  name: string;
  slug: string;
  countryCode: string;
  domain?: string;
  currencyCode?: string;
  locale?: string;
  timezone?: string;
  logoUrl?: string;
  primaryColor?: string;
  description?: string;
  whatsappNumber?: string;
}) => {
  const existing = await prisma.tenant.findFirst({
    where: { OR: [{ name: data.name }, { slug: data.slug }] },
  });

  if (existing) {
    throw new AppError('Tenant with this name or slug already exists', 409, 'TENANT_EXISTS');
  }

  await validateTenantCountrySelection({
    countryCode: data.countryCode,
    currencyCode: data.currencyCode,
  });

  return prisma.tenant.create({
    data: {
      name: data.name,
      slug: data.slug,
      countryCode: data.countryCode,
      currencyCode: data.currencyCode,
      locale: data.locale,
      timezone: data.timezone,
      domain: data.domain,
      logoUrl: data.logoUrl,
      primaryColor: data.primaryColor,
      description: data.description,
      whatsappNumber: data.whatsappNumber,
    },
    include: { country: true },
  });
};

export const createTenantWithAdmin = async (data: {
  name: string;
  slug: string;
  countryCode: string;
  domain?: string;
  currencyCode?: string;
  locale?: string;
  timezone?: string;
  logoUrl?: string;
  primaryColor?: string;
  description?: string;
  whatsappNumber?: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}) => {
  const existing = await prisma.tenant.findFirst({
    where: { OR: [{ name: data.name }, { slug: data.slug }] },
  });

  if (existing) {
    throw new AppError('Tenant with this name or slug already exists', 409, 'TENANT_EXISTS');
  }

  const existingAdmin = await prisma.user.findFirst({
    where: { email: data.adminEmail },
  });
  if (existingAdmin) {
    throw new AppError('Admin email is already in use', 409, 'ADMIN_EMAIL_EXISTS');
  }

  await validateTenantCountrySelection({
    countryCode: data.countryCode,
    currencyCode: data.currencyCode,
  });

  const hashedPassword = await hashPassword(data.adminPassword);

  return prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.create({
      data: {
        name: data.name,
        slug: data.slug,
        countryCode: data.countryCode,
        currencyCode: data.currencyCode,
        locale: data.locale,
        timezone: data.timezone,
        domain: data.domain,
        logoUrl: data.logoUrl,
        primaryColor: data.primaryColor,
        description: data.description,
        whatsappNumber: data.whatsappNumber,
      },
      include: { country: true },
    });

    const admin = await tx.user.create({
      data: {
        name: data.adminName,
        email: data.adminEmail,
        password: hashedPassword,
        role: 'ADMIN',
        tenantId: tenant.id,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        tenantId: true,
        active: true,
      },
    });

    return { tenant, admin };
  });
};

export const updateTenant = async (
  id: string,
  data: {
    name?: string;
    slug?: string;
    countryCode?: string;
    currencyCode?: string | null;
    locale?: string | null;
    timezone?: string | null;
    domain?: string;
    logoUrl?: string;
    primaryColor?: string;
    description?: string;
    whatsappNumber?: string;
  }
) => {
  const tenant = await prisma.tenant.findUnique({ where: { id } });

  if (!tenant) {
    throw new AppError('Tenant not found', 404, 'NOT_FOUND');
  }

  if (data.slug && data.slug !== tenant.slug) {
    const slugExists = await prisma.tenant.findFirst({
      where: { slug: data.slug, id: { not: id } },
    });
    if (slugExists) {
      throw new AppError('Slug already in use', 409, 'SLUG_EXISTS');
    }
  }

  if (data.countryCode || data.currencyCode) {
    await validateTenantCountrySelection({
      countryCode: data.countryCode ?? tenant.countryCode,
      currencyCode: data.currencyCode === undefined ? tenant.currencyCode : data.currencyCode,
    });
  }

  return prisma.tenant.update({
    where: { id },
    data,
    include: { country: true },
  });
};

export const deactivateTenant = async (id: string) => {
  const tenant = await prisma.tenant.findUnique({ where: { id } });

  if (!tenant) {
    throw new AppError('Tenant not found', 404, 'NOT_FOUND');
  }

  return prisma.tenant.delete({ where: { id } });
};

export const getPlatformStats = async () => {
  const [tenantCount, userCount, productCount, orderCount] = await Promise.all([
    prisma.tenant.count(),
    prisma.user.count(),
    prisma.product.count(),
    prisma.order.count(),
  ]);

  const recentTenants = await prisma.tenant.findMany({
    take: 5,
    orderBy: { createdAt: 'desc' },
    include: {
      _count: { select: { users: true, products: true } },
    },
  });

  return {
    tenantCount,
    userCount,
    productCount,
    orderCount,
    recentTenants,
  };
};
