import { requireTenantId } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { auditMiddleware } from '@/middlewares/audit.middleware';
import { createProductSchema} from '@/validators/product.schema';
import { getProducts, createProduct } from '@/modules/products/product.service';
import { handleError } from '@/lib/errors';

export async function GET(req: NextRequest) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const perm = permissionMiddleware(auth.role, 'products');
  if (perm) return perm;

  try {
    const products = await getProducts(requireTenantId(auth.tenantId));
    return NextResponse.json({ success: true, data: products });
  } catch (error) {
    return handleError(error);
  }
}

async function postHandler(req: NextRequest) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const perm2 = permissionMiddleware(auth.role, 'products');
  if (perm2) return perm2;

  const body = await req.json();
  const parsed = createProductSchema.safeParse(body);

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
  try {
      const product = await createProduct({
        ...parsed.data,
        tenantId: requireTenantId(auth.tenantId),
        baseAttributes: parsed.data.baseAttributes as Prisma.InputJsonValue,
      });
    return NextResponse.json({ success: true, data: product }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }

}

export const POST = auditMiddleware('Product')(postHandler);
