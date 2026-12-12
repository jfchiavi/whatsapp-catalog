import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  getMarketplaceProducts,
  getMarketplaceTenants,
} from '@/services/marketplace.api';
import type { MarketplaceProductParams } from '@/types/marketplace';

export const useMarketplaceProducts = (params: MarketplaceProductParams) => {
  return useQuery({
    queryKey: [
      'marketplace-products',
      params.country,
      params.search,
      params.tenantSlug,
      params.sort,
      params.page,
      params.pageSize,
    ],
    queryFn: () => getMarketplaceProducts(params),
    enabled: Boolean(params.country),
    placeholderData: keepPreviousData,
  });
};

export const useMarketplaceTenants = (country?: string) => {
  return useQuery({
    queryKey: ['marketplace-tenants', country],
    queryFn: () => getMarketplaceTenants(country),
    enabled: Boolean(country),
    staleTime: 60_000,
  });
};
