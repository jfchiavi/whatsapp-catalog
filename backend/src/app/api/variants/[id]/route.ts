import { requireTenantId } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { auditMiddleware } from '@/middlewares/audit.middleware';
import { updateVariantSchema } from '@/validators/variant.schema';
import { updateVariant, deleteVariant } from '@/modules/variants/variant.service';
import { handleError } from '@/lib/errors';

async function putHandler(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const perm = permissionMiddleware(auth.role, 'products');
  if (perm) return perm;

  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = updateVariantSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: parsed.error.message, details: parsed.error.issues } },
        { status: 400 }
      );
    }

    const variant = await updateVariant(id, requireTenantId(auth.tenantId), {
      ...parsed.data,
      attributes: parsed.data.attributes as Prisma.InputJsonValue | undefined,
      taxMetadata: parsed.data.taxMetadata as Prisma.InputJsonValue | null | undefined,
    });

    return NextResponse.json({ success: true, data: variant });
  } catch (error) {
    return handleError(error);
  }
}

async function deleteHandler(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const perm = permissionMiddleware(auth.role, 'products');
  if (perm) return perm;

  try {
    const { id } = await params;
    await deleteVariant(id, requireTenantId(auth.tenantId));
    return NextResponse.json({ success: true, data: { message: 'Variant deleted successfully' } });
  } catch (error) {
    return handleError(error);
  }
}

export const PUT = auditMiddleware('Variant')(putHandler);
export const DELETE = auditMiddleware('Variant')(deleteHandler);
