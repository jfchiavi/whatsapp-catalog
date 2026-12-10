import { NextRequest, NextResponse } from 'next/server';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { prisma } from '@/lib/prisma';
import {
  getEffectiveCurrency,
  getEffectiveLocale,
  getEffectiveTimezone,
} from '@/modules/countries/country.service';

export async function GET(req: NextRequest) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const user = await prisma.user.findUnique({
    where: { id: auth.userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      branchId: true,
      tenantId: true,
      tenant: {
        select: {
          id: true,
          name: true,
          slug: true,
          countryCode: true,
          currencyCode: true,
          locale: true,
          timezone: true,
          country: true,
        },
      },
    },
  });

  if (!user) {
    return NextResponse.json(
      { success: false, error: { code: 'USER_NOT_FOUND', message: 'User not found' } },
      { status: 404 }
    );
  }

  const { tenant, ...rest } = user;
  const location = tenant
    ? {
        currencyCode: getEffectiveCurrency(tenant),
        locale: getEffectiveLocale(tenant),
        timezone: getEffectiveTimezone(tenant),
      }
    : null;

  return NextResponse.json({
    success: true,
    data: {
      ...rest,
      tenant: tenant
        ? {
            ...tenant,
            ...location,
          }
        : null,
      ...location,
    },
  });
}
