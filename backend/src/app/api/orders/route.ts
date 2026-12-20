import { NextRequest, NextResponse } from 'next/server';
import { requireTenantId } from '@/lib/auth';
import { submitCartSchema } from '@/validators/cart.schema';
import { submitCart } from '@/modules/cart/cart.service';
import { getOrders } from '@/modules/orders/order.service';
import { orderQuerySchema } from '@/validators/order.schema';
import { handleError } from '@/lib/errors';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { resolveTenantContext } from '@/middlewares/tenant.middleware';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { cartId } = body;

    const tenant = await resolveTenantContext(req);
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: { code: 'TENANT_REQUIRED', message: 'Tenant ID required' } },
        { status: 401 }
      );
    }

    if (!cartId) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'cartId required' } },
        { status: 400 }
      );
    }

    const parsed = submitCartSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.flatten() } },
        { status: 400 }
      );
    }

    const order = await submitCart(
      tenant.tenantId,
      cartId,
      parsed.data.customerName,
      parsed.data.customerPhone,
      parsed.data.customerNotes,
      parsed.data.paymentCollectionMode
    );

    return NextResponse.json({ success: true, data: order }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}

export async function GET(req: NextRequest) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const perm = permissionMiddleware(auth.role, 'sales');
  if (perm) return perm;

  try {
    const { searchParams } = new URL(req.url);
    const parsed = orderQuerySchema.safeParse(Object.fromEntries(searchParams.entries()));
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid query parameters',
            details: parsed.error.flatten(),
          },
        },
        { status: 400 }
      );
    }

    const branchId = auth.branchId ?? parsed.data.branchId;
    const orders = await getOrders(requireTenantId(auth.tenantId), {
      ...parsed.data,
      branchId,
    });

    return NextResponse.json({ success: true, data: orders });
  } catch (error) {
    return handleError(error);
  }
}
