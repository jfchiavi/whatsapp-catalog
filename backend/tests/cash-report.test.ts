import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { generateAccessToken } from '../src/lib/auth';
import { GET as cashGET } from '../src/app/api/reports/cash/route';
import { GET as cashExportGET } from '../src/app/api/reports/cash/export/route';

const adminToken = generateAccessToken({
  userId: 'cash-admin',
  role: 'ADMIN',
  tenantId: 'tenant-cash',
  branchId: null,
});

const headers = {
  Authorization: `Bearer ${adminToken}`,
};

describe('Cash report query validation', () => {
  it('rejects invalid filters with VALIDATION_ERROR instead of a 500', async () => {
    const queries = [
      'method=FOO',
      'from=notadate',
      'from=2026-12-20&to=2026-12-19',
      'branchId=not-a-uuid',
      'currencyCode=US',
      'currencyCode=US1',
      'page=0',
      'pageSize=500',
    ];
    for (const query of queries) {
      const response = await cashGET(
        new NextRequest(`http://localhost/api/reports/cash?${query}`, { headers })
      );
      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('rejects invalid export filters with VALIDATION_ERROR', async () => {
    for (const query of ['method=FOO', 'from=bad', 'branchId=invalid', 'currencyCode=US']) {
      const response = await cashExportGET(
        new NextRequest(`http://localhost/api/reports/cash/export?${query}`, { headers })
      );
      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('requires the reports permission', async () => {
    const sellerToken = generateAccessToken({
      userId: 'cash-seller',
      role: 'SELLER',
      tenantId: 'tenant-cash',
      branchId: 'branch-cash',
    });
    const response = await cashGET(
      new NextRequest('http://localhost/api/reports/cash', {
        headers: { Authorization: `Bearer ${sellerToken}` },
      })
    );
    expect(response.status).toBe(403);
  });
});
