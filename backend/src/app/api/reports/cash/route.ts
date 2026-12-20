import { NextRequest, NextResponse } from 'next/server';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { requireTenantId } from '@/lib/auth';
import { handleError } from '@/lib/errors';
import { prisma } from '@/lib/prisma';

export async function GET(req: NextRequest) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;
  const perm = permissionMiddleware(auth.role, 'reports');
  if (perm) return perm;

  try {
    const { searchParams } = new URL(req.url);
    const tenantId = requireTenantId(auth.tenantId, 'cash report');
    const branchId = auth.branchId ?? searchParams.get('branchId') ?? undefined;
    const method = searchParams.get('method') ?? undefined;
    const fromRaw = searchParams.get('from');
    const toRaw = searchParams.get('to');
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const pageSize = Math.min(100, Math.max(1, Number(searchParams.get('pageSize') || 20)));
    const from = fromRaw ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(fromRaw) ? `${fromRaw}T00:00:00.000Z` : fromRaw) : undefined;
    const to = toRaw ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(toRaw) ? `${toRaw}T23:59:59.999Z` : toRaw) : undefined;

    const where = {
      tenantId,
      ...(branchId ? { branchId } : {}),
      ...(method ? { method: method as never } : {}),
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
