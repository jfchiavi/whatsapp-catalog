import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeMarketplaceProduct } from '@/test/fixtures';
import { api } from './api';
import { getMarketplaceProducts, getMarketplaceTenants } from './marketplace.api';

vi.mock('./api', () => ({
  api: {
    get: vi.fn(),
  },
}));

const getMock = vi.mocked(api.get);

describe('marketplace.api', () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  it('sends every marketplace filter and preserves real pagination metadata', async () => {
    const product = makeMarketplaceProduct();
    getMock.mockResolvedValue({
      data: [product],
      meta: { page: 2, pageSize: 20, total: 60 },
    } as never);

    const result = await getMarketplaceProducts({
      country: 'bo',
      search: 'yeso',
      tenantSlug: 'athelnova',
      sort: 'price_asc',
      page: 2,
      pageSize: 20,
    });

    expect(getMock).toHaveBeenCalledWith('/marketplace/products', {
      params: {
        search: 'yeso',
        country: 'bo',
        tenantSlug: 'athelnova',
        sort: 'price_asc',
        page: 2,
        pageSize: 20,
      },
    });
    expect(result.products).toEqual([product]);
    expect(result.meta).toEqual({ page: 2, pageSize: 20, total: 60 });
  });

  it('requests the public tenant list independently from products', async () => {
    getMock.mockResolvedValue({
      data: [
        {
          id: 'tenant-1',
          name: 'Athelnova',
          slug: 'athelnova',
          logoUrl: null,
          primaryColor: '#2b4bb5',
          productCount: 54,
        },
      ],
    } as never);

    const tenants = await getMarketplaceTenants('bo');

    expect(getMock).toHaveBeenCalledWith('/marketplace/tenants', {
      params: { country: 'bo' },
    });
    expect(tenants[0]?.productCount).toBe(54);
  });
});
