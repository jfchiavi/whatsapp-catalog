import { NextRequest, NextResponse } from 'next/server';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { requireTenantId } from '@/lib/auth';
import { handleError } from '@/lib/errors';
import { prisma } from '@/lib/prisma';
import { cashDateRange, cashQuerySchema } from '@/validators/cash.schema';
import type { PaymentMethod } from '@prisma/client';

export async function GET(req: NextRequest) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;
  const perm = permissionMiddleware(auth.role, 'reports');
  if (perm) return perm;

  try {
    const { searchParams } = new URL(req.url);
    const parsed = cashQuerySchema.safeParse(Object.fromEntries(searchParams.entries()));
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid cash report query',
            details: parsed.error.flatten(),
          },
        },
        { status: 400 }
      );
    }
    const tenantId = requireTenantId(auth.tenantId, 'cash report');
    const branchId = auth.branchId ?? parsed.data.branchId;
    const method = parsed.data.method as PaymentMethod | undefined;
    const page = parsed.data.page ?? 1;
    const pageSize = parsed.data.pageSize ?? 20;
    const { from, to } = cashDateRange(parsed.data.from, parsed.data.to);

    const where = {
      tenantId,
      ...(branchId ? { branchId } : {}),
      ...(method ? { method } : {}),
      ...(from || to
        ? { paidAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
        : {}),
    };

    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        include: {
          order: { select: { id: true, channel: true, customerName: true } },
          branch: { select: { id: true, name: true } },
          createdByUser: { select: { id: true, name: true } },
        },
        orderBy: { paidAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.payment.count({ where }),
    ]);

    const allForSummary = await prisma.payment.findMany({
      where,
      select: { amount: true, status: true, method: true },
    });
    const captured = allForSummary
      .filter((p) => p.status === 'COMPLETED')
      .reduce((sum, p) => sum + p.amount, 0);
    const refunded = allForSummary
      .filter((p) => p.status === 'REFUNDED')
      .reduce((sum, p) => sum + p.amount, 0);

    return NextResponse.json({
      success: true,
      data: {
        summary: {
          captured: Math.round(captured * 100) / 100,
          refunded: Math.round(refunded * 100) / 100,
          net: Math.round((captured - refunded) * 100) / 100,
        },
        records: payments,
        meta: { page, pageSize, total },
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
