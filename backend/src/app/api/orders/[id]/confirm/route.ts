import { NextRequest, NextResponse } from 'next/server';
import { confirmOrder } from '@/modules/orders/order.service';
import { handleError } from '@/lib/errors';
import { resolveTenantContext } from '@/middlewares/tenant.middleware';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { userId } = body;

    const tenant = await resolveTenantContext(req);
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: { code: 'TENANT_REQUIRED', message: 'Tenant ID required' } },
        { status: 401 }
      );
    }

    if (!userId) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'userId required' } },
        { status: 400 }
      );
    }

    const sale = await confirmOrder(tenant.tenantId, id, userId);
    return NextResponse.json({ success: true, data: sale });
  } catch (error) {
    return handleError(error);
  }
}
