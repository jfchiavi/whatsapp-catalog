import { NextResponse } from 'next/server';
import type { Country, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  comparePassword,
  generateAccessToken,
  generateRefreshToken,
} from '@/lib/auth';
import {
  getEffectiveCurrency,
  getEffectiveLocale,
  getEffectiveTimezone,
} from '@/modules/countries/country.service';
import { loginSchema } from '@/validators/auth.schema';

type UserWithTenant = Prisma.UserGetPayload<{
  include: { tenant: { include: { country: true } } };
}>;

export interface UserResponse {
  id: string;
  name: string;
  email: string;
  role: string;
  branchId: string | null;
  tenantId: string | null;
  tenant: {
    id: string;
    name: string;
    slug: string;
    countryCode: string;
    currencyCode: string;
    locale: string;
    timezone: string;
    country: Country;
  } | null;
  countryCode: string | null;
  currencyCode: string | null;
  locale: string | null;
  timezone: string | null;
}

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = loginSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: { code: 'VALIDATION_ERROR', message: parsed.error.message } },
      { status: 400 }
    );
  }

  const { email, password } = parsed.data;

  const user = await prisma.user.findFirst({
    where: {
      email,
      active: true,
      OR: [{ tenantId: null }, { tenant: { active: true } }],
    },
    include: { tenant: { include: { country: true } } },
  });

  if (!user) {
    return NextResponse.json(
      { success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Invalid credentials' } },
      { status: 401 }
    );
  }

  const isValid = await comparePassword(password, user.password);

  if (!isValid) {
    return NextResponse.json(
      { success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Invalid credentials' } },
      { status: 401 }
    );
  }

  const accessToken = generateAccessToken({
    userId: user.id,
    role: user.role,
    tenantId: user.tenantId ?? null,
    branchId: user.branchId,
  });

  const refreshToken = generateRefreshToken({ userId: user.id });

  if (user.tenantId) {
    await prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId: user.id,
        tenantId: user.tenantId,
        expiresAt: new Date(Date.now() + 7 * 86400000),
      },
    });
  }

  const userResponse = generateUserResponse(user);

  return NextResponse.json({
    success: true,
    data: {
      accessToken,
      refreshToken,
      user: userResponse,
    },
  });
}

function generateUserResponse(user: UserWithTenant): UserResponse {
  const tenant = user.tenant;
  const location = tenant
    ? {
        currencyCode: getEffectiveCurrency(tenant),
        locale: getEffectiveLocale(tenant),
        timezone: getEffectiveTimezone(tenant),
      }
    : null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    branchId: user.branchId, //if branchId is null, is Admin
    tenantId: user.tenantId,
    tenant: tenant
      ? {
          id: tenant.id,
          name: tenant.name,
          slug: tenant.slug,
          countryCode: tenant.countryCode,
          country: tenant.country,
          ...location!,
        }
      : null,
    countryCode: tenant?.countryCode ?? null,
    currencyCode: location?.currencyCode ?? null,
    locale: location?.locale ?? null,
    timezone: location?.timezone ?? null,
  };
}