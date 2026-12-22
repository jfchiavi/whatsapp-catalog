import { createContext, useContext } from 'react';
import type { CountryData } from '@/types/country';

export interface TenantConfig {
  id: string;
  name: string;
  slug: string;
  domain: string | null;
  countryCode: string;
  currencyCode: string;
  locale: string;
  timezone: string;
  country: CountryData;
  logoUrl: string | null;
  primaryColor: string;
  description: string | null;
  whatsappNumber: string | null;
  hasOnlinePayments: boolean;
}

export interface TenantContextType {
  tenant: TenantConfig | null;
  loading: boolean;
  error: string | null;
}

export const TenantContext = createContext<TenantContextType>({
  tenant: null,
  loading: true,
  error: null,
});

export const useTenant = () => useContext(TenantContext);
