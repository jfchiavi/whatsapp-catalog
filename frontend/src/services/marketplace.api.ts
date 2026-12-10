import { api } from './api';
import type { Product } from '@/types/product';

export interface MarketplaceProduct extends Product {
  tenant: {
    id: string;
    name: string;
    slug: string;
    active: boolean;
    logoUrl: string | null;
    primaryColor: string;
    currencyCode: string | null;
    locale: string | null;
    country: {
      code: string;
      slug: string;
      defaultCurrencyCode: string;
      locale: string;
    };
  };
}

export const getMarketplaceProducts = async (params?: {
  q?: string;
  country?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ products: MarketplaceProduct[]; total: number }> => {
  const { data } = await api.get('/marketplace/products', { params });
  // The interceptor unwraps { success, data, meta } to just data
  // So data here is already the products array
  const products = data as MarketplaceProduct[];
  return { products, total: products?.length ?? 0 };
};
