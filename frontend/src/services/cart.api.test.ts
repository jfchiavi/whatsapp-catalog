import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';
import { publicApi } from './publicApi';
import { addToCart, createCart, fetchOrders } from './cart.api';

vi.mock('./api', () => ({
  api: {
    get: vi.fn(),
  },
}));

vi.mock('./publicApi', () => ({
  publicApi: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

const getMock = vi.mocked(api.get);
const publicPostMock = vi.mocked(publicApi.post);

describe('cart.api orders', () => {
  beforeEach(() => {
    getMock.mockReset();
    publicPostMock.mockReset();
  });

  it('sends public cart mutations through the public client without the dashboard JWT', async () => {
    publicPostMock.mockResolvedValue({ data: { id: 'cart-1' } } as never);

    await createCart('tenant-athelnova', 'session-1');
    await addToCart('cart-1', 'tenant-athelnova', 'variant-1', 2);

    expect(publicPostMock).toHaveBeenNthCalledWith(
      1,
      '/carts',
      { sessionId: 'session-1' },
      { headers: { 'X-Tenant-ID': 'tenant-athelnova' } }
    );
    expect(publicPostMock).toHaveBeenNthCalledWith(
      2,
      '/carts/cart-1/items',
      { variantId: 'variant-1', quantity: 2 },
      { headers: { 'X-Tenant-ID': 'tenant-athelnova' } }
    );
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
