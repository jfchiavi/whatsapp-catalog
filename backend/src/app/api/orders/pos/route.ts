import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { requireTenantId } from '@/lib/auth';
import { handleError } from '@/lib/errors';
import { createPosOrder } from '@/modules/orders/order.service';

const createPosOrderSchema = z.object({
  branchId: z.string().uuid(),
  customerName: z.string().trim().min(2).optional(),
  customerPhone: z.string().trim().min(6).optional(),
  customerEmail: z.email().nullish(),
  customerNotes: z.string().max(500).nullish(),
  items: z.array(z.object({ variantId: z.string().uuid(), quantity: z.number().int().positive() })).min(1),
  payments: z
    .array(
      z.object({
        amount: z.number().positive(),
        method: z.enum(['CASH', 'TRANSFER', 'CARD', 'QR_GATEWAY', 'OTHER']),
        reference: z.string().max(200).nullish(),
        notes: z.string().max(500).nullish(),
      })
    )
    .min(1),
});

export async function POST(req: NextRequest) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;
  const perm = permissionMiddleware(auth.role, 'sales');
  if (perm) return perm;

  try {
    if (auth.branchId) {
      const bodyPreview = await req.clone().json();
      if (bodyPreview.branchId !== auth.branchId) {
        return NextResponse.json(
          { success: false, error: { code: 'BRANCH_FORBIDDEN', message: 'You cannot create sales for another branch' } },
          { status: 403 }
        );
      }
    }
    const parsed = createPosOrderSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.flatten() } },
        { status: 400 }
      );
    }
    const idempotencyKey = req.headers.get('idempotency-key') || undefined;
    const order = await createPosOrder(requireTenantId(auth.tenantId, 'orders'), auth.userId, {
      ...parsed.data,
      idempotencyKey,
    });
    return NextResponse.json({ success: true, data: order }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
