import { NextRequest, NextResponse } from 'next/server';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { requireTenantId } from '@/lib/auth';
import { handleError } from '@/lib/errors';
import { cancelOrder } from '@/modules/orders/order.service';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;
  const perm = permissionMiddleware(auth.role, 'sales');
  if (perm) return perm;
  try {
    const { id } = await params;
    const order = await cancelOrder(requireTenantId(auth.tenantId, 'orders'), id, auth.userId, auth.branchId);
    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    return handleError(error);
  }
}
