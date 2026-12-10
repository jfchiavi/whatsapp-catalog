import { NextRequest, NextResponse } from 'next/server';
import { submitCartSchema } from '@/validators/cart.schema';
import { submitCart } from '@/modules/cart/cart.service';
import { handleError } from '@/lib/errors';
import { prisma } from '@/lib/prisma';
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
      parsed.data.customerNotes
    );

    return NextResponse.json({ success: true, data: order }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const branchId = searchParams.get('branchId') || undefined;

    const tenant = await resolveTenantContext(req);
    if (!tenant) {
      return NextResponse.json(
        { success: false, error: { code: 'TENANT_REQUIRED', message: 'Tenant ID required' } },
        { status: 401 }
      );
    }

    const orders = await prisma.order.findMany({
      where: {
        tenantId: tenant.tenantId,
        ...(branchId ? { branchId } : {}),
      },
      include: {
        items: {
          include: {
            variant: { include: { product: true } },
          },
        },
        branch: true,
        customer: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ success: true, data: orders });
  } catch (error) {
    return handleError(error);
  }
}
