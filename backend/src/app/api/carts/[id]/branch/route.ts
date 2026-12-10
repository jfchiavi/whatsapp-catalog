import { NextRequest, NextResponse } from 'next/server';
import { setCartBranchSchema } from '@/validators/cart.schema';
import { setCartBranch } from '@/modules/cart/cart.service';
import { handleError } from '@/lib/errors';
import { resolveTenantContext } from '@/middlewares/tenant.middleware';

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

    const parsed = setCartBranchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.flatten() } },
        { status: 400 }
      );
    }

    const cart = await setCartBranch(tenant.tenantId, id, parsed.data.branchId);
    return NextResponse.json({ success: true, data: cart });
  } catch (error) {
    return handleError(error);
  }
}
