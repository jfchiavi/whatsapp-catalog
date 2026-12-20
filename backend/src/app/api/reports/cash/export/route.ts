import { NextRequest, NextResponse } from 'next/server';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { requireTenantId } from '@/lib/auth';
import { handleError } from '@/lib/errors';
import { prisma } from '@/lib/prisma';
import { toCSV } from '@/modules/import-export/import-export.service';
import { cashDateRange, cashExportQuerySchema } from '@/validators/cash.schema';
import type { PaymentMethod } from '@prisma/client';

export async function GET(req: NextRequest) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;
  const perm = permissionMiddleware(auth.role, 'reports');
  if (perm) return perm;
  try {
    const { searchParams } = new URL(req.url);
    const parsed = cashExportQuerySchema.safeParse(Object.fromEntries(searchParams.entries()));
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid cash export query',
            details: parsed.error.flatten(),
          },
        },
        { status: 400 }
      );
    }
    const tenantId = requireTenantId(auth.tenantId, 'cash report');
    const branchId = auth.branchId ?? parsed.data.branchId;
    const method = parsed.data.method as PaymentMethod | undefined;
    const currencyCode = parsed.data.currencyCode;
    const { from, to } = cashDateRange(parsed.data.from, parsed.data.to);
    const where = {
      tenantId,
      ...(branchId ? { branchId } : {}),
      ...(method ? { method } : {}),
      ...(currencyCode ? { currencyCode } : {}),
      ...(from || to ? { paidAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
    };
    const payments = await prisma.payment.findMany({
      where,
      include: {
        order: { select: { id: true, channel: true, customerName: true } },
        branch: { select: { name: true } },
        createdByUser: { select: { name: true } },
      },
      orderBy: { paidAt: 'desc' },
    });
    const csv = toCSV(
      ['date', 'orderId', 'channel', 'customer', 'branch', 'method', 'status', 'amount', 'currencyCode', 'reference', 'user'],
      payments.map((p) => [
        p.paidAt?.toISOString() ?? p.createdAt.toISOString(),
        p.orderId,
        p.order.channel,
        p.order.customerName ?? '',
        p.branch.name,
        p.method,
        p.status,
        p.amount,
        p.currencyCode,
        p.reference ?? '',
        p.createdByUser?.name ?? '',
      ])
    );
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="caja.csv"',
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
