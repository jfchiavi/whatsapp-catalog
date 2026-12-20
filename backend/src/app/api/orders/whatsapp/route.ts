import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { requireTenantId } from '@/lib/auth';
import { handleError } from '@/lib/errors';
import { createWhatsappOrder } from '@/modules/orders/order.service';

const schema = z.object({
  branchId: z.string().uuid(),
  customerName: z.string().trim().min(2),
  customerPhone: z.string().trim().min(6),
  message: z.string().trim().min(2),
  items: z
    .array(
      z.object({
        variantId: z.string().uuid(),
        quantity: z.number().int().positive(),
        unitPrice: z.number().nonnegative().optional(),
      })
    )
    .min(1),
  idempotencyKey: z.string().max(120).optional(),
});

export async function POST(req: NextRequest) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;
  const perm = permissionMiddleware(auth.role, 'whatsapp_orders');
  if (perm) return perm;
  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.flatten() } },
        { status: 400 }
      );
    }
    if (auth.branchId && parsed.data.branchId !== auth.branchId) {
      return NextResponse.json(
        { success: false, error: { code: 'BRANCH_FORBIDDEN', message: 'Branch access denied' } },
        { status: 403 }
      );
    }
    const order = await createWhatsappOrder(
      requireTenantId(auth.tenantId, 'orders'),
      auth.userId,
      parsed.data
    );
    return NextResponse.json({ success: true, data: order }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
