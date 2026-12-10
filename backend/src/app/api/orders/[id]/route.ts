import { NextRequest, NextResponse } from 'next/server';
import { getOrderById } from '@/modules/orders/order.service';
import { handleError } from '@/lib/errors';
import { resolveTenantContext } from '@/middlewares/tenant.middleware';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const tenant = await resolveTenantContext(req);
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: { code: 'TENANT_REQUIRED', message: 'Tenant ID required' } },
        { status: 401 }
      );
    }

    const order = await getOrderById(tenant.tenantId, id);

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
