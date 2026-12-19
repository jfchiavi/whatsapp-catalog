import { NextRequest, NextResponse } from 'next/server';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { handleError } from '@/lib/errors';
import { getImportTemplate } from '@/modules/import-export/import-export.service';

export async function GET(req: NextRequest) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const perm = permissionMiddleware(auth.role, 'import_export');
  if (perm) return perm;

  try {
    const type = new URL(req.url).searchParams.get('type');
    if (type !== 'products' && type !== 'stock') {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'type must be products or stock' },
        },
        { status: 400 }
      );
    }

    const csv = getImportTemplate(type);
    const filename = type === 'products' ? 'productos-template.csv' : 'stock-template.csv';
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
