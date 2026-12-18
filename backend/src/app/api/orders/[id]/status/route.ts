import { NextRequest, NextResponse } from 'next/server';
import { requireTenantId } from '@/lib/auth';
import { updateOrderStatus } from '@/modules/orders/order.service';
import { handleError } from '@/lib/errors';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { z } from 'zod';

const statusSchema = z.object({
  status: z.enum(['pending', 'contacted', 'confirmed', 'completed', 'cancelled']),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const perm = permissionMiddleware(auth.role, 'sales');
  if (perm) return perm;

  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = statusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.flatten() } },
        { status: 400 }
      );
    }

    const order = await updateOrderStatus(
      requireTenantId(auth.tenantId),
      id,
      parsed.data.status,
      auth.branchId
    );
    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    return handleError(error);
  }
}
