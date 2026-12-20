import { NextRequest, NextResponse } from 'next/server';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { requireTenantId } from '@/lib/auth';
import { handleError } from '@/lib/errors';
import { retryOrderBilling } from '@/modules/payments/billing.service';

/**
 * Reintenta la emisión del comprobante de una orden ya pagada. El tenant sale
 * del JWT; la clave de idempotencia es el id de la orden.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const permissionError = permissionMiddleware(auth.role, 'sales');
  if (permissionError) return permissionError;

  try {
    const { id } = await params;
    const tenantId = requireTenantId(auth.tenantId, 'billing retry');
    const invoice = await retryOrderBilling(tenantId, id, auth.branchId);
    return NextResponse.json({ success: true, data: invoice });
  } catch (error) {
    return handleError(error);
  }
}
