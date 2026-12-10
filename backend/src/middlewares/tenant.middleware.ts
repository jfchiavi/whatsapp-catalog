import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyAccessToken } from '@/lib/auth';

export interface TenantContext {
  tenantId: string;
  tenantActive: boolean;
}

const findActiveTenant = async (tenantId: string): Promise<TenantContext | null> => {
  const tenant = await prisma.tenant.findFirst({
    where: { id: tenantId, active: true },
    select: { id: true },
  });

  if (!tenant) return null;
  return { tenantId: tenant.id, tenantActive: true };
};

export const resolveTenant = async (req: NextRequest): Promise<TenantContext | null> => {
  const headerTenantId = req.headers.get('X-Tenant-ID');
  if (!headerTenantId) return null;
  return findActiveTenant(headerTenantId);
};

/**
 * Resuelve el tenant desde el contexto validado: el header `X-Tenant-ID` del
 * contexto público de tienda o, en su defecto, el JWT autenticado. En ninguno
 * de los dos casos se acepta `tenantId` desde el body ni desde la query string.
 */
export const resolveTenantContext = async (
  req: NextRequest
): Promise<TenantContext | null> => {
  const headerTenant = await resolveTenant(req);
  if (headerTenant) return headerTenant;

  const authHeader = req.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    try {
      const payload = verifyAccessToken(authHeader.split(' ')[1]);
      if (payload.tenantId) {
        return findActiveTenant(payload.tenantId);
      }
    } catch {
      // Token inválido: no hay contexto de tenant utilizable.
    }
  }

  return null;
};

export const tenantMiddleware = async (
  req: NextRequest,
  authTenantId?: string | null
): Promise<NextResponse | null> => {
  if (authTenantId) {
    const tenant = await prisma.tenant.findFirst({
      where: { id: authTenantId, active: true },
      select: { id: true },
    });

    if (!tenant) {
      return NextResponse.json(
        { success: false, error: { code: 'TENANT_NOT_FOUND', message: 'Tenant not found' } },
        { status: 401 }
      );
    }

    return null;
  }

  const headerTenant = await resolveTenant(req);

  if (!headerTenant) {
    return NextResponse.json(
      { success: false, error: { code: 'TENANT_REQUIRED', message: 'Tenant ID required' } },
      { status: 401 }
    );
  }

  if (!headerTenant.tenantActive) {
    return NextResponse.json(
      { success: false, error: { code: 'TENANT_INACTIVE', message: 'Tenant is inactive' } },
      { status: 403 }
    );
  }

  return null;
};
