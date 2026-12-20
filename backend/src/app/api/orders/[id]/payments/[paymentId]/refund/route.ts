import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { requireTenantId } from '@/lib/auth';
import { handleError } from '@/lib/errors';
import { refundOrderPayment } from '@/modules/payments/payment.service';

const schema = z.object({
  amount: z.number().positive().optional(),
  notes: z.string().max(500).nullish(),
  idempotencyKey: z.string().max(120).optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; paymentId: string }> }
) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;
  const perm = permissionMiddleware(auth.role, 'sales');
  if (perm) return perm;
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.flatten() } },
        { status: 400 }
      );
    }
    const { id, paymentId } = await params;
    const result = await refundOrderPayment(
      requireTenantId(auth.tenantId, 'orders'),
      id,
      paymentId,
      { ...parsed.data, createdByUserId: auth.userId, branchId: auth.branchId }
    );
    return NextResponse.json({ success: true, data: result }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
