import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { requireTenantId } from '@/lib/auth';
import { handleError } from '@/lib/errors';
import { authorizeCreditDelivery, revokeCreditDelivery } from '@/modules/orders/order.service';

const schema = z.object({ note: z.string().trim().min(3).max(500) });

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;
  const perm = permissionMiddleware(auth.role, 'sales');
  if (perm) return perm;
  if (auth.role !== 'ADMIN' && auth.role !== 'BRANCH_MANAGER' && auth.role !== 'SUPER_ADMIN') {
    return NextResponse.json(
      { success: false, error: { code: 'FORBIDDEN', message: 'Only managers can authorize credit delivery' } },
      { status: 403 }
    );
  }
  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.flatten() } },
        { status: 400 }
      );
    }
    const { id } = await params;
    const order = await authorizeCreditDelivery(
      requireTenantId(auth.tenantId, 'orders'),
      id,
      auth.userId,
      parsed.data.note,
      auth.branchId
    );
    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;
  const perm = permissionMiddleware(auth.role, 'sales');
  if (perm) return perm;
  if (auth.role !== 'ADMIN' && auth.role !== 'BRANCH_MANAGER' && auth.role !== 'SUPER_ADMIN') {
    return NextResponse.json(
      { success: false, error: { code: 'FORBIDDEN', message: 'Only managers can revoke credit delivery' } },
      { status: 403 }
    );
  }
  try {
    const { id } = await params;
    const order = await revokeCreditDelivery(
      requireTenantId(auth.tenantId, 'orders'),
      id,
      auth.branchId,
      auth.userId
    );
    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    return handleError(error);
  }
}
