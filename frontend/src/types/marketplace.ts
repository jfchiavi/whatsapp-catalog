import type { Product } from '@/types/product';

export type MarketplaceSort = 'newest' | 'price_asc' | 'price_desc';

export interface MarketplaceTenant {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  primaryColor: string | null;
  productCount: number;
}

export interface MarketplaceProductTenant {
  id: string;
  name: string;
  slug: string;
  active: boolean;
  logoUrl: string | null;
  primaryColor: string | null;
  currencyCode: string | null;
  locale: string | null;
  country: {
    code: string;
    slug: string;
    defaultCurrencyCode: string;
    locale: string;
  };
}

export interface MarketplaceProduct extends Product {
  tenant: MarketplaceProductTenant;
}

export interface MarketplaceMeta {
  page: number;
  pageSize: number;
  total: number;
}

export interface MarketplaceProductPage {
  products: MarketplaceProduct[];
  meta: MarketplaceMeta;
}

export interface MarketplaceProductParams {
  search?: string;
  country?: string;
  tenantSlug?: string;
  sort?: MarketplaceSort;
  page?: number;
  pageSize?: number;
}
