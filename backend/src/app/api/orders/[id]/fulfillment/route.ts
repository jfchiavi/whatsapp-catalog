import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { requireTenantId } from '@/lib/auth';
import { handleError } from '@/lib/errors';
import { transitionOrderFulfillment } from '@/modules/orders/order.service';

const schema = z.object({
  fulfillmentStatus: z.enum(['PENDING', 'CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP', 'SHIPPED', 'DELIVERED', 'CANCELLED']),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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
    if (parsed.data.fulfillmentStatus === 'CANCELLED') {
      return NextResponse.json(
        { success: false, error: { code: 'INVALID_STATUS_TRANSITION', message: 'Use the cancel endpoint' } },
        { status: 400 }
      );
    }
    const { id } = await params;
    const order = await transitionOrderFulfillment(
      requireTenantId(auth.tenantId, 'orders'),
      id,
      parsed.data.fulfillmentStatus,
      auth.userId,
      auth.branchId
    );
    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    return handleError(error);
  }
}
