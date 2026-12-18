import { requireTenantId } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { handleError } from '@/lib/errors';
import { createSaleSchema } from '@/validators/sale.schema';
import { createSale, getSales } from '@/modules/sales/sale.service';

export async function GET(req: NextRequest) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const perm = permissionMiddleware(auth.role, 'sales');
  if (perm) return perm;

  try {
    const branchId = auth.branchId || undefined;
    const sales = await getSales(requireTenantId(auth.tenantId), branchId);
    return NextResponse.json({ success: true, data: sales });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(req: NextRequest) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const perm = permissionMiddleware(auth.role, 'sales');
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

    const sale = await createSale(
      auth.userId,
      branchId,
      requireTenantId(auth.tenantId),
      parsed.data.items
    );
    return NextResponse.json({ success: true, data: sale }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
