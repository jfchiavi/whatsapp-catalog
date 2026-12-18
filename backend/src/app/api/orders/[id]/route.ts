import { NextRequest, NextResponse } from 'next/server';
import { requireTenantId } from '@/lib/auth';
import { getOrderById } from '@/modules/orders/order.service';
import { handleError } from '@/lib/errors';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const perm = permissionMiddleware(auth.role, 'sales');
  if (perm) return perm;

  try {
    const { id } = await params;
    const order = await getOrderById(requireTenantId(auth.tenantId), id, auth.branchId);

    if (!order) {
      return NextResponse.json(
        { success: false, error: { code: 'NOT_FOUND', message: 'Order not found' } },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    return handleError(error);
  }
}
