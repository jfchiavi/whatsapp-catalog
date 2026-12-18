import { requireTenantId } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { auditMiddleware } from '@/middlewares/audit.middleware';
import { updateProductSchema } from '@/validators/product.schema';
import { getProductById, updateProduct, deleteProduct } from '@/modules/products/product.service';
import { handleError } from '@/lib/errors';


export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const perm = permissionMiddleware(auth.role, 'products');
  if (perm) return perm;

  try {
    const { id } = await params;
    const product = await getProductById(id, requireTenantId(auth.tenantId));
    if (!product) {
      return NextResponse.json(
        { success: false, error: { code: 'NOT_FOUND', message: 'Product not found' } },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, data: product });
  } catch (error) {
    return handleError(error);
  }
}

async function putHandler(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) 
    return auth;
  const perm2 = permissionMiddleware(auth.role, 'products');
  if (perm2) return perm2;

  try {
      const body = await req.json();
      const parsed = updateProductSchema.safeParse(body);
      const { id } = await params;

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

      const product = await updateProduct(id, requireTenantId(auth.tenantId), {
        ...parsed.data,
        baseAttributes: parsed.data.baseAttributes as Prisma.InputJsonValue | undefined,
      });
      return NextResponse.json({ success: true, data: product });
  } catch (error) {
    return handleError(error);
  }
}

async function deleteHandler(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authMiddleware(req);

  if (auth instanceof NextResponse) 
    return auth;

  const perm3 = permissionMiddleware(auth.role, 'products');
  if (perm3) return perm3;

  try {    
    const { id } = await params;

    await deleteProduct(id, requireTenantId(auth.tenantId));

    return NextResponse.json(
      { success: true, data: { message: 'Product deleted successfully' } }, 
      { status: 200 });

  } catch (error) {
      return handleError(error);
  }
}

export const PUT = auditMiddleware('Product')(putHandler);
export const DELETE = auditMiddleware('Product')(deleteHandler);
