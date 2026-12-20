import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { requireTenantId } from '@/lib/auth';
import { handleError } from '@/lib/errors';
import { getOrderPayments, recordManualPayment } from '@/modules/payments/payment.service';

const schema = z.object({
  amount: z.number().positive(),
  method: z.enum(['CASH', 'TRANSFER', 'CARD', 'QR_GATEWAY', 'OTHER']),
  reference: z.string().max(200).nullish(),
  notes: z.string().max(500).nullish(),
  idempotencyKey: z.string().max(120).optional(),
});

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;
  const perm = permissionMiddleware(auth.role, 'sales');
  if (perm) return perm;
  try {
    const { id } = await params;
    const payments = await getOrderPayments(requireTenantId(auth.tenantId, 'orders'), id, auth.branchId);
    return NextResponse.json({ success: true, data: payments });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;
  const perm = permissionMiddleware(auth.role, 'sales');
  if (perm) return perm;
  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.flatten() } },
        { status: 400 }
      );
    }
    const { id } = await params;
    const result = await recordManualPayment(requireTenantId(auth.tenantId, 'orders'), id, {
      ...parsed.data,
      createdByUserId: auth.userId,
      branchId: auth.branchId,
    });
    return NextResponse.json({ success: true, data: result }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
