import { NextRequest, NextResponse } from 'next/server';
import { isPlatformAdmin } from '@/lib/auth';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { getTenantById, updateTenant, deactivateTenant } from '@/modules/platform/platform.service';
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

const updateTenantSchema = z.object({
  name: z.string().min(2).optional(),
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/).optional(),
  countryCode: countryCodeSchema.optional(),
  currencyCode: currencyCodeSchema.nullable().optional(),
  locale: localeSchema.nullable().optional(),
  timezone: timezoneSchema.nullable().optional(),
  domain: normalizedDomainSchema.optional(),
  logoUrl: imageUrlSchema.nullable().optional(),
  primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  description: z.string().optional(),
  whatsappNumber: z.string().optional(),
});

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  if (!isPlatformAdmin(auth)) {
    return NextResponse.json({ success: false, error: { code: 'FORBIDDEN', message: 'Platform admin access required' } }, { status: 403 });
  }

  try {
    const { id } = await params;
    const tenant = await getTenantById(id);
    return NextResponse.json({ success: true, data: tenant });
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

  if (!isPlatformAdmin(auth)) {
    return NextResponse.json({ success: false, error: { code: 'FORBIDDEN', message: 'Platform admin access required' } }, { status: 403 });
  }

  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = updateTenantSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.flatten() } },
        { status: 400 }
      );
    }

    const existing = await getTenantById(id);
    const tenant = await updateTenant(id, parsed.data);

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

    return NextResponse.json({ success: true, data: tenant });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  if (!isPlatformAdmin(auth)) {
    return NextResponse.json({ success: false, error: { code: 'FORBIDDEN', message: 'Platform admin access required' } }, { status: 403 });
  }

  try {
    const { id } = await params;
    await deactivateTenant(id);
    return NextResponse.json({ success: true, data: null });
  } catch (error) {
    return handleError(error);
  }
}
