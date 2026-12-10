import { Prisma } from '@prisma/client';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleError } from '@/lib/errors';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get('q');
    const country = searchParams.get('country')?.trim();
    const page = parseInt(searchParams.get('page') || '1');
    const pageSize = parseInt(searchParams.get('pageSize') || '20');

    const where: Prisma.ProductWhereInput = {
      active: true,
      tenant: {
        active: true,
        ...(country
          ? {
              country: {
                OR: [
                  { slug: country.toLowerCase() },
                  { code: country.toUpperCase() },
                ],
              },
            }
          : {}),
      },
    };

    if (q) {
      where.name = { contains: q, mode: 'insensitive' };
    }

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          variants: true,
          tenant: {
            select: {
              id: true,
              name: true,
              slug: true,
              active: true,
              logoUrl: true,
              primaryColor: true,
              currencyCode: true,
              locale: true,
              country: {
                select: {
                  code: true,
                  slug: true,
                  defaultCurrencyCode: true,
                  locale: true,
                },
              },
            },
          },
        },
        orderBy: { name: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.product.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: products,
      meta: { page, pageSize, total },
    });
  } catch (error) {
    return handleError(error);
  }
}
