import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';
import { fetchAuditLogs } from './audit.api';

vi.mock('./api', () => ({
  api: { get: vi.fn() },
}));

const getMock = vi.mocked(api.get);

describe('audit.api', () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  it('sends audit filters and preserves pagination metadata', async () => {
    const log = {
      id: 'log-1',
      tenantId: 'tenant-1',
      userId: 'user-1',
      action: 'UPDATE',
      entity: 'Product',
      entityId: 'product-1',
      changes: { name: 'Nuevo' },
      createdAt: new Date().toISOString(),
    };
    getMock.mockResolvedValue({
      data: [log],
      meta: { page: 2, pageSize: 15, total: 31 },
    } as never);

    const result = await fetchAuditLogs({
      entity: 'Product',
      action: 'UPDATE',
      entityId: 'product-1',
      userId: 'user-1',
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-01-31T23:59:59.999Z',
      page: 2,
      pageSize: 15,
    });

    expect(getMock).toHaveBeenCalledWith(
      '/audit?entity=Product&action=UPDATE&userId=user-1&entityId=product-1&from=2026-01-01T00%3A00%3A00.000Z&to=2026-01-31T23%3A59%3A59.999Z&page=2&pageSize=15'
    );
    expect(result.logs).toEqual([log]);
    expect(result.meta).toEqual({ page: 2, pageSize: 15, total: 31 });
  });
});
