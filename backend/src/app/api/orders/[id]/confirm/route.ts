import { NextRequest, NextResponse } from 'next/server';
import { requireTenantId } from '@/lib/auth';
import { confirmOrder } from '@/modules/orders/order.service';
import { handleError } from '@/lib/errors';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const perm = permissionMiddleware(auth.role, 'sales');
  if (perm) return perm;

  try {
    const { id } = await params;
    const sale = await confirmOrder(
      requireTenantId(auth.tenantId),
      id,
      auth.userId,
      auth.branchId
    );
    return NextResponse.json({ success: true, data: sale });
  } catch (error) {
    return handleError(error);
  }
}
