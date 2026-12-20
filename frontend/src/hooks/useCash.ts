import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchCashReport } from '@/services/cash.api';
export const useCashReport = (filters: { from?: string; to?: string; branchId?: string; method?: string; page?: number; pageSize?: number }) =>
  useQuery({ queryKey: ['cash', filters], queryFn: () => fetchCashReport(filters), placeholderData: keepPreviousData });
