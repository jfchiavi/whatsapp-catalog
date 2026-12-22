import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { handleError } from '@/lib/errors';
import {
  getEffectiveCurrency,
  getEffectiveLocale,
  getEffectiveTimezone,
} from '@/modules/countries/country.service';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const { searchParams } = new URL(req.url);
    const country = searchParams.get('country')?.trim();

    const where: Prisma.TenantWhereInput = { slug, active: true };

    // El tenant debe pertenecer al país de la URL; si no, 404.
    if (country) {
      where.country = {
        OR: [{ slug: country.toLowerCase() }, { code: country.toUpperCase() }],
      };
    }

    const tenant = await prisma.tenant.findFirst({
      where,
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
        paymentConfigs: {
          where: { isActive: true },
          select: { gateway: true },
        },
      },
    });

    if (!tenant) {
      return NextResponse.json(
        { success: false, error: { code: 'TENANT_NOT_FOUND', message: 'Tenant not found' } },
        { status: 404 }
      );
    }

    const { paymentConfigs, ...publicTenant } = tenant;

    return NextResponse.json({
      success: true,
      data: {
        ...publicTenant,
        hasOnlinePayments: paymentConfigs.some((config) =>
          tenant.country.supportedPaymentGateways.includes(config.gateway)
        ),
        currencyCode: getEffectiveCurrency(tenant),
        locale: getEffectiveLocale(tenant),
        timezone: getEffectiveTimezone(tenant),
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
