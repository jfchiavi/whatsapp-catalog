import { api } from './api';
import type { CountryData } from '@/types/country';

export interface TenantConfigData {
  id: string;
  name: string;
  slug: string;
  domain: string | null;
  countryCode: string;
  currencyCode: string | null;
  locale: string | null;
  timezone: string | null;
  logoUrl: string | null;
  primaryColor: string;
  description: string | null;
  whatsappNumber: string | null;
  active: boolean;
  country: CountryData;
  effectiveCurrencyCode: string;
  effectiveLocale: string;
  effectiveTimezone: string;
}

export interface UpdateTenantConfigPayload {
  name?: string;
  slug?: string;
  domain?: string | null;
  currencyCode?: string | null;
  locale?: string | null;
  timezone?: string | null;
  logoUrl?: string | null;
  primaryColor?: string;
  description?: string | null;
  whatsappNumber?: string | null;
}

export const fetchTenantConfig = async (id: string): Promise<TenantConfigData> => {
  const { data } = await api.get(`/tenants/${id}/config`);
  return data;
};

export const updateTenantConfig = async (
  id: string,
  payload: UpdateTenantConfigPayload
): Promise<TenantConfigData> => {
  const { data } = await api.put(`/tenants/${id}/config`, payload);
  return data;
};
