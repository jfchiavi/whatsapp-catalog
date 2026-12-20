import { NextRequest, NextResponse } from 'next/server';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { requireTenantId } from '@/lib/auth';
import { handleError } from '@/lib/errors';
import { roundMoney } from '@/lib/money';
import { prisma } from '@/lib/prisma';
import { cashDateRange, cashQuerySchema } from '@/validators/cash.schema';
import type { PaymentMethod, Prisma } from '@prisma/client';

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
    const currencyCode = parsed.data.currencyCode;
    const page = parsed.data.page ?? 1;
    const pageSize = parsed.data.pageSize ?? 20;
    const { from, to } = cashDateRange(parsed.data.from, parsed.data.to);

    const baseWhere: Prisma.PaymentWhereInput = {
      tenantId,
      ...(branchId ? { branchId } : {}),
      ...(method ? { method } : {}),
      ...(currencyCode ? { currencyCode } : {}),
    };
    const paidAtRange = from || to
      ? { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) }
      : undefined;
    const where: Prisma.PaymentWhereInput = {
      ...baseWhere,
      ...(paidAtRange ? { paidAt: paidAtRange } : {}),
    };
    const pendingWhere: Prisma.PaymentWhereInput = {
      ...baseWhere,
      status: 'PENDING',
      ...(paidAtRange ? { createdAt: paidAtRange } : {}),
    };

    const [payments, total, allForSummary, pendingForSummary] = await Promise.all([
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
      prisma.payment.findMany({
        where,
        select: { amount: true, status: true, currencyCode: true },
      }),
      prisma.payment.findMany({
        where: pendingWhere,
        select: { amount: true, currencyCode: true },
      }),
    ]);

    const byCurrencyMap = new Map<
      string,
      { currencyCode: string; captured: number; refunded: number; net: number; pending: number }
    >();
    const ensureCurrency = (code: string) => {
      let entry = byCurrencyMap.get(code);
      if (!entry) {
        entry = { currencyCode: code, captured: 0, refunded: 0, net: 0, pending: 0 };
        byCurrencyMap.set(code, entry);
      }
      return entry;
    };

    for (const payment of allForSummary) {
      const entry = ensureCurrency(payment.currencyCode);
      if (payment.status === 'COMPLETED') entry.captured += payment.amount;
      if (payment.status === 'REFUNDED') entry.refunded += payment.amount;
    }
    for (const payment of pendingForSummary) {
      ensureCurrency(payment.currencyCode).pending += payment.amount;
    }

    const byCurrency = [...byCurrencyMap.values()]
      .map((entry) => ({
        currencyCode: entry.currencyCode,
        captured: roundMoney(entry.captured, entry.currencyCode),
        refunded: roundMoney(entry.refunded, entry.currencyCode),
        net: roundMoney(entry.captured - entry.refunded, entry.currencyCode),
        pending: roundMoney(entry.pending, entry.currencyCode),
      }))
      .sort((a, b) => a.currencyCode.localeCompare(b.currencyCode));
    const single = byCurrency.length === 1 ? byCurrency[0] : null;

    return NextResponse.json({
      success: true,
      data: {
        summary: {
          currencyCode: single?.currencyCode ?? null,
          captured: single?.captured ?? 0,
          refunded: single?.refunded ?? 0,
          net: single?.net ?? 0,
          pending: single?.pending ?? 0,
          byCurrency,
        },
        records: payments,
        meta: { page, pageSize, total },
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
