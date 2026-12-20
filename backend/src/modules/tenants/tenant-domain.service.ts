import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import { normalizeTenantDomain } from '@/lib/domain';

export const normalizeDomainForWrite = (
  domain: string | null | undefined
): string | null | undefined => {
  if (domain === undefined) return undefined;
  if (domain === null) return null;
  if (typeof domain !== 'string' || !domain.trim()) return null;

  const normalized = normalizeTenantDomain(domain);
  if (!normalized) {
    throw new AppError('Invalid domain name', 400, 'INVALID_DOMAIN');
  }
  return normalized;
};

export const assertDomainAvailable = async (
  domain: string | null | undefined,
  excludeTenantId?: string
): Promise<void> => {
  if (!domain) return;

  const existing = await prisma.tenant.findFirst({
    where: {
      domain: { equals: domain, mode: 'insensitive' },
      ...(excludeTenantId ? { id: { not: excludeTenantId } } : {}),
    },
    select: { id: true },
  });

  if (existing) {
    throw new AppError('Domain already in use', 409, 'DOMAIN_TAKEN');
  }
};

export const rethrowDomainConflict = (error: unknown): never => {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    const target = error.meta?.target;
    const columns = Array.isArray(target) ? target.map(String) : [String(target ?? '')];
    if (columns.some((column) => column.toLowerCase().includes('domain'))) {
      throw new AppError('Domain already in use', 409, 'DOMAIN_TAKEN');
    }
  }
  throw error;
};
