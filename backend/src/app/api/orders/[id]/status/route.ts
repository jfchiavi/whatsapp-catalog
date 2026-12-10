import { NextRequest, NextResponse } from 'next/server';
import { updateOrderStatus } from '@/modules/orders/order.service';
import { handleError } from '@/lib/errors';
import { resolveTenantContext } from '@/middlewares/tenant.middleware';
import { z } from 'zod';

const statusSchema = z.object({
  status: z.enum(['pending', 'contacted', 'confirmed', 'completed', 'cancelled']),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();

    const tenant = await resolveTenantContext(req);
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: { code: 'TENANT_REQUIRED', message: 'Tenant ID required' } },
        { status: 401 }
      );
    }

    const parsed = statusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.flatten() } },
        { status: 400 }
      );
    }

    const order = await updateOrderStatus(tenant.tenantId, id, parsed.data.status);
    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    return handleError(error);
  }
}
