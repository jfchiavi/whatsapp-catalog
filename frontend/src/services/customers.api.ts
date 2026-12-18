import { api } from './api';

export interface CustomerData {
  id: string;
  tenantId: string;
  name: string;
  phone: string;
  email: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: { orders: number };
}

export interface CustomerOrderData {
  id: string;
  status: string;
  currencyCode: string;
  totalSnapshot: number;
  customerName: string;
  customerPhone: string;
  createdAt: string;
  branch?: { id: string; name: string } | null;
  items: {
    id: string;
    quantity: number;
    unitPriceSnapshot: number;
    skuSnapshot: string;
    variant?: { id: string; sku: string; product?: { id: string; name: string } | null } | null;
  }[];
}

export interface CustomersMeta {
  page: number;
  pageSize: number;
  total: number;
}

export interface CustomersPage {
  customers: CustomerData[];
  meta: CustomersMeta;
}

export const fetchCustomers = async (options: {
  search?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<CustomersPage> => {
  const page = options.page ?? 1;
  const pageSize = options.pageSize ?? 20;
  const params = new URLSearchParams();
  if (options.search) params.append('search', options.search);
  params.append('page', String(page));
  params.append('pageSize', String(pageSize));

  const response = await api.get(`/customers?${params.toString()}`);
  const withMeta = response as unknown as {
    data: CustomerData[];
    meta?: CustomersMeta;
  };

  return {
    customers: withMeta.data ?? [],
    meta: withMeta.meta ?? { page, pageSize, total: 0 },
  };
};

export const fetchCustomerById = async (id: string): Promise<CustomerData> => {
  const { data } = await api.get(`/customers/${id}`);
  return data;
};

export const fetchCustomerOrders = async (id: string): Promise<CustomerOrderData[]> => {
  const { data } = await api.get(`/customers/${id}/orders`);
  return data;
};
