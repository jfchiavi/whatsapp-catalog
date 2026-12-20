import { NextRequest, NextResponse } from 'next/server';
import { handleError } from '@/lib/errors';
import { tenantHostResolveSchema } from '@/validators/domain.schema';
import { resolvePublicTenantByHost } from '@/modules/tenants/tenant-resolution.service';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const parsed = tenantHostResolveSchema.safeParse(
      Object.fromEntries(searchParams.entries())
    );

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'host query parameter is required',
            details: parsed.error.flatten(),
          },
        },
        { status: 400 }
      );
    }

    const tenant = await resolvePublicTenantByHost(parsed.data.host);
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: { code: 'TENANT_NOT_FOUND', message: 'Tenant not found' } },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: tenant });
  } catch (error) {
    return handleError(error);
  }
}
