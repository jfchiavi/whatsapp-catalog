import { api } from './api';
import type {
  MarketplaceMeta,
  MarketplaceProduct,
  MarketplaceProductPage,
  MarketplaceProductParams,
  MarketplaceTenant,
} from '@/types/marketplace';

export const getMarketplaceProducts = async (
  params: MarketplaceProductParams = {}
): Promise<MarketplaceProductPage> => {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 20;
  const response = await api.get('/marketplace/products', {
    params: {
      search: params.search || undefined,
      country: params.country || undefined,
      tenantSlug: params.tenantSlug || undefined,
      sort: params.sort ?? 'newest',
      page,
      pageSize,
    },
  });

  const withMeta = response as unknown as {
    data: MarketplaceProduct[];
    meta?: MarketplaceMeta;
  };

  return {
    products: withMeta.data ?? [],
    meta: withMeta.meta ?? { page, pageSize, total: 0 },
  };
};

export const getMarketplaceTenants = async (country?: string): Promise<MarketplaceTenant[]> => {
  const { data } = await api.get('/marketplace/tenants', {
    params: country ? { country } : undefined,
  });
  return data as MarketplaceTenant[];
};
