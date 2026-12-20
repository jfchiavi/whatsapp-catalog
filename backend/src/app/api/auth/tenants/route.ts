import { NextResponse } from 'next/server';
import { createTenantWithAdmin } from '@/modules/platform/platform.service';
import { handleError } from '@/lib/errors';
import { registerTenantSchema } from '@/validators/tenant.schema';

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = registerTenantSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: { code: 'VALIDATION_ERROR', message: parsed.error.message } },
      { status: 400 }
    );
  }

  const {
    tenantName,
    slug,
    domain,
    countryCode,
    currencyCode,
    locale,
    timezone,
    adminName,
    adminEmail,
    adminPassword,
  } = parsed.data;

  try {
    const result = await createTenantWithAdmin({
      name: tenantName,
      slug,
      domain,
      countryCode,
      currencyCode,
      locale,
      timezone,
      adminName,
      adminEmail,
      adminPassword,
    });
    return NextResponse.json({ success: true, data: result }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
