import { api } from './api';
import type { BillingProviderType } from '@/types/country';

export interface BillingConfigData {
  id: string;
  provider: BillingProviderType;
  isEnabled: boolean;
  credentialsMasked: Record<string, string>;
  /** Campos no secretos en claro para precargar el formulario. */
  settings: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface SaveBillingConfigPayload {
  provider: BillingProviderType;
  isEnabled: boolean;
  /** Los campos en blanco conservan el valor guardado. */
  credentials?: Record<string, string>;
}

export const fetchBillingConfigs = async (): Promise<BillingConfigData[]> => {
  const { data } = await api.get('/tenants/billing-config');
  return data;
};

export const saveBillingConfig = async (
  payload: SaveBillingConfigPayload
): Promise<BillingConfigData> => {
  const { data } = await api.put('/tenants/billing-config', payload);
  return data;
};
