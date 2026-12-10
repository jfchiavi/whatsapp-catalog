import { NextRequest, NextResponse } from 'next/server';
import { addToCartSchema } from '@/validators/cart.schema';
import { addToCart } from '@/modules/cart/cart.service';
import { handleError } from '@/lib/errors';
import { resolveTenantContext } from '@/middlewares/tenant.middleware';

export async function POST(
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

    const parsed = addToCartSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.flatten() } },
        { status: 400 }
      );
    }

    const item = await addToCart(
      tenant.tenantId,
      id,
      parsed.data.variantId,
      parsed.data.quantity
    );

    return NextResponse.json({ success: true, data: item }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
