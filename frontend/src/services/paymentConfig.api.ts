import { api } from './api';
import type { PaymentGatewayType } from '@/types/country';

export interface PaymentConfigData {
  id: string;
  gateway: PaymentGatewayType;
  appkeyMasked: string;
  credentialsMasked: Record<string, string>;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SavePaymentConfigPayload {
  gateway: PaymentGatewayType;
  appkey?: string;
  credentials?: Record<string, string>;
  isActive: boolean;
}

export const fetchPaymentConfigs = async (): Promise<PaymentConfigData[]> => {
  const { data } = await api.get('/tenants/payment-config');
  return data;
};

export const savePaymentConfig = async (
  payload: SavePaymentConfigPayload
): Promise<PaymentConfigData> => {
  const { data } = await api.put('/tenants/payment-config', payload);
  return data;
};
