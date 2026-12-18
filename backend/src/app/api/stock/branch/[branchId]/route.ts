import { requireTenantId } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { getStockByBranch } from '@/modules/stock/stock.service';
import { handleError } from '@/lib/errors';
import { hasPermission } from '@/lib/permissions';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ branchId: string }> }
) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  if (!hasPermission(auth.role, 'stock') && !hasPermission(auth.role, 'sales')) {
    return NextResponse.json(
      { success: false, error: { code: 'FORBIDDEN', message: 'Forbidden' } },
      { status: 403 }
    );
  }

  try {
    const { branchId } = await params;

    if (auth.branchId && auth.branchId !== branchId) {
      return NextResponse.json(
        { success: false, error: { code: 'FORBIDDEN', message: 'Unauthorized access to branch' } },
        { status: 403 }
      );
    }

    const stock = await getStockByBranch(branchId, requireTenantId(auth.tenantId));
    return NextResponse.json({ success: true, data: stock });
  } catch (error) {
    return handleError(error);
  }
}
