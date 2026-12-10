import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleError } from '@/lib/errors';
import {
  getEffectiveCurrency,
  getEffectiveLocale,
  getEffectiveTimezone,
} from '@/modules/countries/country.service';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;

    const tenant = await prisma.tenant.findFirst({
      where: { slug, active: true },
      select: {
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
      },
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
        currencyCode: getEffectiveCurrency(tenant),
        locale: getEffectiveLocale(tenant),
        timezone: getEffectiveTimezone(tenant),
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
