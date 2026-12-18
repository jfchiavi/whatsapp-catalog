import { requireTenantId } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { handleError } from '@/lib/errors';
import { createSaleSchema } from '@/validators/sale.schema';
import { convertWhatsappToSale } from '@/modules/whatsapp/whatsapp.service';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const perm = permissionMiddleware(auth.role, 'whatsapp_orders');
  if (perm) return perm;

  try {
    const body = await req.json();
    const parsed = createSaleSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid input',
            details: parsed.error.flatten(),
          },
        },
        { status: 400 }
      );
    }

    const requestedBranchId = parsed.data.branchId ?? undefined;
    if (auth.branchId && requestedBranchId && requestedBranchId !== auth.branchId) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'BRANCH_FORBIDDEN',
            message: 'You cannot create sales for another branch',
          },
        },
        { status: 403 }
      );
    }

    const branchId = auth.branchId ?? requestedBranchId;
    if (!branchId) {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'BRANCH_REQUIRED', message: 'Branch ID is required' },
        },
        { status: 400 }
      );
    }

    const { id } = await params;
    const sale = await convertWhatsappToSale(
      id,
      auth.userId,
      branchId,
      requireTenantId(auth.tenantId),
      parsed.data.items
    );
    return NextResponse.json({ success: true, data: sale });
  } catch (error) {
    return handleError(error);
  }
}
