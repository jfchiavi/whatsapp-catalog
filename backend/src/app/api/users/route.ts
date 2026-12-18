import { requireTenantId } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { auditMiddleware } from '@/middlewares/audit.middleware';
import { createUserSchema } from '@/validators/user.schema';
import { createUser, getUsers } from '@/modules/users/user.service';
import { handleError } from '@/lib/errors';

export async function GET(req: NextRequest) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const perm = permissionMiddleware(auth.role, 'users');
  if (perm) return perm;

  try {
    const { searchParams } = new URL(req.url);
    const branchId = searchParams.get('branchId') || undefined;

    const tenantId = auth.role === 'SUPER_ADMIN' ? (auth.tenantId || null) : requireTenantId(auth.tenantId);
    const users = await getUsers(tenantId, auth.role, branchId);
    return NextResponse.json({ success: true, data: users });
  } catch (error) {
    return handleError(error);
  }
}

async function postHandler(req: NextRequest) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  const perm = permissionMiddleware(auth.role, 'users');
  if (perm) return perm;

  try {
    const body = await req.json();
    const parsed = createUserSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.flatten() } },
        { status: 400 }
      );
    }

    if (parsed.data.role === 'SUPER_ADMIN') {
      return NextResponse.json(
        { success: false, error: { code: 'ROLE_NOT_ASSIGNABLE', message: 'SUPER_ADMIN is reserved for platform operators' } },
        { status: 403 }
      );
    }

    const user = await createUser({ ...parsed.data, tenantId: requireTenantId(auth.tenantId) });
    return NextResponse.json({ success: true, data: user }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}

export const POST = auditMiddleware('User')(postHandler);
