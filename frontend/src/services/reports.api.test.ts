import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';
import {
  fetchBranchComparison,
  fetchInventoryReport,
  fetchProductsReport,
  fetchSalesReport,
} from './reports.api';

vi.mock('./api', () => ({
  api: { get: vi.fn() },
}));

const getMock = vi.mocked(api.get);

describe('reports.api', () => {
  const from = new Date('2026-01-01T00:00:00.000Z');
  const to = new Date('2026-01-31T23:59:59.999Z');

  beforeEach(() => {
    getMock.mockReset();
    getMock.mockResolvedValue({ data: [] } as never);
  });

  it('sends the same inclusive date range to every report endpoint', async () => {
    await fetchSalesReport(from, to);
    await fetchProductsReport(from, to);
    await fetchInventoryReport(from, to);
    await fetchBranchComparison(from, to);

    const params = {
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-01-31T23:59:59.999Z',
    };
    for (const endpoint of [
      '/reports/sales',
      '/reports/products',
      '/reports/inventory',
      '/reports/branches',
    ]) {
      expect(getMock).toHaveBeenCalledWith(endpoint, { params });
    }
  });
});
