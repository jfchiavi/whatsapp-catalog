import { requireTenantId } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { handleError } from '@/lib/errors';
import { reportQuerySchema } from '@/validators/report.schema';
import { getBranchComparison } from '@/modules/reports/report.service';

export async function GET(req: NextRequest) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const perm = permissionMiddleware(auth.role, 'reports');
  if (perm) return perm;

  try {
    const parsed = reportQuerySchema.safeParse(
      Object.fromEntries(new URL(req.url).searchParams.entries())
    );
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid report date range',
            details: parsed.error.flatten(),
          },
        },
        { status: 400 }
      );
    }

    const report = await getBranchComparison(
      requireTenantId(auth.tenantId),
      parsed.data.from,
      parsed.data.to
    );
    return NextResponse.json({ success: true, data: report });
  } catch (error) {
    return handleError(error);
  }
}
