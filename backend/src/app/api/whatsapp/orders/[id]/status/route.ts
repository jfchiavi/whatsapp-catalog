import { requireTenantId } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { handleError } from '@/lib/errors';
import { updateWhatsappStatusSchema } from '@/validators/whatsapp.schema';
import { updateWhatsappStatus } from '@/modules/whatsapp/whatsapp.service';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const perm = permissionMiddleware(auth.role, 'whatsapp_orders');
  if (perm) return perm;

  try {
    const body = await req.json();
    const parsed = updateWhatsappStatusSchema.safeParse(body);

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

    const { id } = await params;
    const order = await updateWhatsappStatus(
      id,
      requireTenantId(auth.tenantId),
      parsed.data.status
    );
    return NextResponse.json({ success: true, data: order });
  } catch (error) {
    return handleError(error);
  }
}
