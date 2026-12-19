import { api } from './api';
import type { CountryData } from '@/types/country';

export interface TenantData {
  id: string;
  name: string;
  slug: string;
  countryCode: string;
  currencyCode?: string | null;
  locale?: string | null;
  timezone?: string | null;
  country?: CountryData;
  domain?: string | null;
  logoUrl?: string | null;
  primaryColor?: string | null;
  description?: string | null;
  whatsappNumber?: string | null;
  active: boolean;
  createdAt: string;
  _count?: {
    users: number;
    products: number;
    branches: number;
  };
}

export interface PlatformStats {
  tenantCount: number;
  userCount: number;
  productCount: number;
  orderCount: number;
  recentTenants: TenantData[];
}

export const fetchTenants = async (): Promise<TenantData[]> => {
  const { data } = await api.get('/platform/tenants');
  return data;
};

export const fetchTenantById = async (id: string): Promise<TenantData> => {
  const { data } = await api.get(`/platform/tenants/${id}`);
  return data;
};

export interface CreateTenantInput {
  name: string;
  slug: string;
  countryCode: string;
  currencyCode?: string;
  locale?: string;
  timezone?: string;
  domain?: string;
  logoUrl?: string;
  primaryColor?: string;
  description?: string;
  whatsappNumber?: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}

export interface CreateTenantResult {
  tenant: TenantData;
  admin: {
    id: string;
    name: string;
    email: string;
    role: string;
    tenantId: string;
  };
}

export const createTenant = async (
  payload: CreateTenantInput
): Promise<CreateTenantResult> => {
  const { data } = await api.post('/platform/tenants', payload);
  return data;
};

export const updateTenant = async (
  id: string,
  payload: Partial<{
    name: string;
    slug: string;
    countryCode: string;
    currencyCode: string | null;
    locale: string | null;
    timezone: string | null;
    domain: string;
    logoUrl: string;
    primaryColor: string;
    description: string;
    whatsappNumber: string;
  }>
): Promise<TenantData> => {
  const { data } = await api.put(`/platform/tenants/${id}`, payload);
  return data;
};

export const deleteTenant = async (id: string): Promise<void> => {
  await api.delete(`/platform/tenants/${id}`);
};

export const fetchPlatformStats = async (): Promise<PlatformStats> => {
  const { data } = await api.get('/platform/stats');
  return data;
};
