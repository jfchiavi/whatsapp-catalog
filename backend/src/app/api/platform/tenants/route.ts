import { NextRequest, NextResponse } from 'next/server';
import { isPlatformAdmin } from '@/lib/auth';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { getAllTenants, createTenantWithAdmin } from '@/modules/platform/platform.service';
import { logAction } from '@/modules/audit/audit.service';
import { handleError } from '@/lib/errors';
import { z } from 'zod';
import {
  countryCodeSchema,
  currencyCodeSchema,
  localeSchema,
  timezoneSchema,
} from '@/validators/country.schema';
import { normalizedDomainSchema } from '@/validators/domain.schema';
import { imageUrlSchema } from '@/validators/image-url.schema';

const createTenantSchema = z.object({
  name: z.string().min(2),
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  countryCode: countryCodeSchema,
  currencyCode: currencyCodeSchema.optional(),
  locale: localeSchema.optional(),
  timezone: timezoneSchema.optional(),
  domain: normalizedDomainSchema.optional(),
  logoUrl: imageUrlSchema.nullable().optional(),
  primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  description: z.string().optional(),
  whatsappNumber: z.string().optional(),
  adminName: z.string().trim().min(2),
  adminEmail: z.email(),
  adminPassword: z.string().min(6),
});

export async function GET(req: NextRequest) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  if (!isPlatformAdmin(auth)) {
    return NextResponse.json({ success: false, error: { code: 'FORBIDDEN', message: 'Platform admin access required' } }, { status: 403 });
  }

  try {
    const tenants = await getAllTenants();
    return NextResponse.json({ success: true, data: tenants });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(req: NextRequest) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  if (!isPlatformAdmin(auth)) {
    return NextResponse.json({ success: false, error: { code: 'FORBIDDEN', message: 'Platform admin access required' } }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createTenantSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.flatten() } },
        { status: 400 }
      );
    }

    const result = await createTenantWithAdmin(parsed.data);
    await logAction({
      tenantId: result.tenant.id,
      userId: auth.userId,
      action: 'CREATE',
      entity: 'Tenant',
      entityId: result.tenant.id,
      changes: {
        name: result.tenant.name,
        slug: result.tenant.slug,
        adminEmail: result.admin.email,
      },
    }).catch(() => undefined);
    return NextResponse.json({ success: true, data: result }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
