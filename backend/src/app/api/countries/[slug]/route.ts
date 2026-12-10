import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleError } from '@/lib/errors';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const value = slug.trim();

    const country =
      (await prisma.country.findFirst({
        where: { slug: value.toLowerCase(), active: true },
        include: { _count: { select: { tenants: { where: { active: true } } } } },
      })) ??
      (await prisma.country.findFirst({
        where: { code: value.toUpperCase(), active: true },
        include: { _count: { select: { tenants: { where: { active: true } } } } },
      }));

    if (!country) {
      return NextResponse.json(
        { success: false, error: { code: 'COUNTRY_NOT_FOUND', message: 'Country not found' } },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: country });
  } catch (error) {
    return handleError(error);
  }
}
