import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleError } from '@/lib/errors';
import { getCartPricing } from '@/modules/discounts/discounts.service';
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

    const cart = await prisma.cart.findFirst({
      where: {
        id,
        tenantId: tenant.tenantId,
        status: 'active',
        expiresAt: { gt: new Date() },
      },
      include: {
        items: {
          include: {
            variant: {
              include: { product: true },
            },
          },
        },
        branch: true,
      },
    });

    if (!cart) {
      return NextResponse.json(
        { success: false, error: { code: 'NOT_FOUND', message: 'Cart not found' } },
        { status: 404 }
      );
    }

    const pricing = await getCartPricing(tenant.tenantId, id);

    return NextResponse.json({ success: true, data: { ...cart, pricing } });
  } catch (error) {
    return handleError(error);
  }
}
