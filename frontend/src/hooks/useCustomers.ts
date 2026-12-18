import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  fetchCustomerById,
  fetchCustomerOrders,
  fetchCustomers,
} from '@/services/customers.api';

export const useCustomers = (options: {
  search?: string;
  page?: number;
  pageSize?: number;
} = {}) => {
  return useQuery({
    queryKey: ['customers', options.search ?? '', options.page ?? 1, options.pageSize ?? 20],
    queryFn: () => fetchCustomers(options),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
};

export const useCustomer = (id: string) => {
  return useQuery({
    queryKey: ['customer', id],
    queryFn: () => fetchCustomerById(id),
    enabled: !!id,
  });
};

export const useCustomerOrders = (id: string) => {
  return useQuery({
    queryKey: ['customer-orders', id],
    queryFn: () => fetchCustomerOrders(id),
    enabled: !!id,
  });
};
