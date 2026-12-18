import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { generateAccessToken } from '../src/lib/auth';
import { GET as platformStatsGET } from '../src/app/api/platform/stats/route';
import { POST as usersPOST } from '../src/app/api/users/route';
import { PUT as userPUT } from '../src/app/api/users/[id]/route';

const headersFor = (token: string) => ({
  Authorization: `Bearer ${token}`,
  'Content-Type': 'application/json',
});

describe('Platform and role boundaries', () => {
  it('does not grant global platform access to a tenant-bound SUPER_ADMIN', async () => {
    const token = generateAccessToken({
      userId: 'tenant-legacy-admin',
      role: 'SUPER_ADMIN',
      tenantId: 'tenant-x',
      branchId: null,
    });

    const response = await platformStatsGET(
      new NextRequest('http://localhost/api/platform/stats', {
        headers: headersFor(token),
      })
    );

    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe('FORBIDDEN');
  });

  it('prevents tenant administrators from creating a SUPER_ADMIN', async () => {
    const token = generateAccessToken({
      userId: 'tenant-admin',
      role: 'ADMIN',
      tenantId: 'tenant-x',
      branchId: null,
    });

    const response = await usersPOST(
      new NextRequest('http://localhost/api/users', {
        method: 'POST',
        headers: headersFor(token),
        body: JSON.stringify({
          name: 'Escalated User',
          email: 'escalated@test.com',
          password: 'password123',
          role: 'SUPER_ADMIN',
        }),
      }),
      { params: Promise.resolve({}) }
    );

    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe('ROLE_NOT_ASSIGNABLE');
  });

  it('prevents tenant administrators from promoting a user to SUPER_ADMIN', async () => {
    const token = generateAccessToken({
      userId: 'tenant-admin',
      role: 'ADMIN',
      tenantId: 'tenant-x',
      branchId: null,
    });

    const response = await userPUT(
      new NextRequest('http://localhost/api/users/user-id', {
        method: 'PUT',
        headers: headersFor(token),
        body: JSON.stringify({ role: 'SUPER_ADMIN' }),
      }),
      { params: Promise.resolve({ id: 'user-id' }) }
    );

    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe('ROLE_NOT_ASSIGNABLE');
  });
});
