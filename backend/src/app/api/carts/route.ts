import { NextRequest, NextResponse } from 'next/server';
import { getOrCreateCart } from '@/modules/cart/cart.service';
import { handleError } from '@/lib/errors';
import { resolveTenantContext } from '@/middlewares/tenant.middleware';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { sessionId } = body;

    const tenant = await resolveTenantContext(req);
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: { code: 'TENANT_REQUIRED', message: 'Tenant ID required' } },
        { status: 401 }
      );
    }

    if (!sessionId) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'sessionId required' } },
        { status: 400 }
      );
    }

    const cart = await getOrCreateCart(tenant.tenantId, sessionId);
    return NextResponse.json({ success: true, data: cart });
  } catch (error) {
    return handleError(error);
  }
}
