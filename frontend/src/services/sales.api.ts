import { api } from './api';
import type { CreateSaleBody, Sale } from '@/types/sales';

export const createSale = async (sale: CreateSaleBody): Promise<Sale> => {
  if (import.meta.env.VITE_USE_MOCKS === 'true') {
    const id = `sale-${Date.now()}`;
    return {
      id,
      tenantId: 'mock-tenant',
      createdAt: new Date().toISOString(),
      branchId: sale.branchId ?? null,
      userId: 'mock-user',
      items: sale.items.map((item, index) => ({
        id: `sale-item-${index}`,
        saleId: id,
        variantId: item.variantId,
        quantity: item.quantity,
        price: 0,
        tenantId: 'mock-tenant',
        variant: {
          id: item.variantId,
          sku: item.variantId,
          product: { id: item.variantId, name: item.variantId, imageUrl: null },
        },
      })),
      currencyCode: 'BOB',
      total: 0,
    };
  }
  const { data } = await api.post('/sales', sale);
  return data;
};

export const fetchSales = async (): Promise<Sale[]> => {
  if (import.meta.env.VITE_USE_MOCKS === 'true') return [];
  const { data } = await api.get('/sales');
  return data;
};

export const fetchSaleById = async (id: string): Promise<Sale> => {
  if (import.meta.env.VITE_USE_MOCKS === 'true') {
    throw new Error('Mock sale detail is not available');
  }
  const { data } = await api.get(`/sales/${id}`);
  return data;
};
