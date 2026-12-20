import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';
import { fetchOrders } from './cart.api';

vi.mock('./api', () => ({
  api: {
    get: vi.fn(),
  },
}));

const getMock = vi.mocked(api.get);

describe('cart.api orders', () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  it('sends order filters and the tenant context header', async () => {
    getMock.mockResolvedValue({ data: [] } as never);

    await fetchOrders('tenant-1', {
      branchId: 'branch-1',
      channel: 'WEB_CHECKOUT',
      fulfillmentStatus: 'CONFIRMED',
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
      customer: 'Ana',
    });

    expect(getMock).toHaveBeenCalledWith(
      '/orders?branchId=branch-1&channel=WEB_CHECKOUT&fulfillmentStatus=CONFIRMED&dateFrom=2026-01-01&dateTo=2026-01-31&customer=Ana',
      { headers: { 'X-Tenant-ID': 'tenant-1' } }
    );
  });
});
