import { isPlatformAdmin, requireTenantId } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { updateTenantConfigSchema } from '@/validators/tenant.schema';
import { logAction } from '@/modules/audit/audit.service';
import { handleError } from '@/lib/errors';
import {
  getEffectiveCurrency,
  getEffectiveLocale,
  getEffectiveTimezone,
  validateTenantCountrySelection,
} from '@/modules/countries/country.service';

const tenantSelect = {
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
  active: true,
  country: true,
} as const;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const perm = permissionMiddleware(auth.role, 'settings');
  if (perm) return perm;

  try {
    const { id } = await params;

    if (!isPlatformAdmin(auth) && requireTenantId(auth.tenantId) !== id) {
      return NextResponse.json(
        { success: false, error: { code: 'FORBIDDEN', message: 'Cannot access other tenant config' } },
        { status: 403 }
      );
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id },
      select: tenantSelect,
    });

    if (!tenant) {
      return NextResponse.json(
        { success: false, error: { code: 'TENANT_NOT_FOUND', message: 'Tenant not found' } },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        ...tenant,
        effectiveCurrencyCode: getEffectiveCurrency(tenant),
        effectiveLocale: getEffectiveLocale(tenant),
        effectiveTimezone: getEffectiveTimezone(tenant),
      },
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const perm = permissionMiddleware(auth.role, 'settings');
  if (perm) return perm;

  try {
    const { id } = await params;

    if (!isPlatformAdmin(auth) && requireTenantId(auth.tenantId) !== id) {
      return NextResponse.json(
        { success: false, error: { code: 'FORBIDDEN', message: 'Cannot modify other tenant config' } },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = updateTenantConfigSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: parsed.error.message, details: parsed.error.issues } },
        { status: 400 }
      );
    }

    if (parsed.data.countryCode && !isPlatformAdmin(auth)) {
      return NextResponse.json(
        { success: false, error: { code: 'FORBIDDEN', message: 'Only platform admins can change the country' } },
        { status: 403 }
      );
    }

    // Verify tenant exists
    const existing = await prisma.tenant.findUnique({
      where: { id },
      include: { country: true },
    });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: { code: 'TENANT_NOT_FOUND', message: 'Tenant not found' } },
        { status: 404 }
      );
    }

    if (parsed.data.countryCode || parsed.data.currencyCode !== undefined) {
      await validateTenantCountrySelection({
        countryCode: parsed.data.countryCode ?? existing.countryCode,
        currencyCode:
          parsed.data.currencyCode === undefined ? existing.currencyCode : parsed.data.currencyCode,
      });
    }

    // Check slug uniqueness if changing
    if (parsed.data.slug && parsed.data.slug !== existing.slug) {
      const slugTaken = await prisma.tenant.findUnique({ where: { slug: parsed.data.slug } });
      if (slugTaken) {
        return NextResponse.json(
          { success: false, error: { code: 'SLUG_TAKEN', message: 'Slug already in use' } },
          { status: 409 }
        );
      }
    }

    // Check domain uniqueness if changing
    if (parsed.data.domain !== undefined && parsed.data.domain !== existing.domain) {
      if (parsed.data.domain) {
        const domainTaken = await prisma.tenant.findUnique({ where: { domain: parsed.data.domain } });
        if (domainTaken) {
          return NextResponse.json(
            { success: false, error: { code: 'DOMAIN_TAKEN', message: 'Domain already in use' } },
            { status: 409 }
          );
        }
      }
    }

    const tenant = await prisma.tenant.update({
      where: { id },
      data: parsed.data,
      select: tenantSelect,
    });

    if (parsed.data.countryCode && parsed.data.countryCode !== existing.countryCode) {
      await logAction({
        tenantId: id,
        userId: auth.userId,
        action: 'UPDATE',
        entity: 'Tenant',
        entityId: id,
        changes: {
          countryCode: { from: existing.countryCode, to: parsed.data.countryCode },
        },
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        ...tenant,
        effectiveCurrencyCode: getEffectiveCurrency(tenant),
        effectiveLocale: getEffectiveLocale(tenant),
        effectiveTimezone: getEffectiveTimezone(tenant),
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
