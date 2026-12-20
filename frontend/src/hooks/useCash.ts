import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import {
  exportCashReportCsv,
  fetchCashReport,
  type CashReportFilters,
} from '@/services/cash.api';

export const useCashReport = (filters: CashReportFilters) =>
  useQuery({
    queryKey: ['cash', filters],
    queryFn: () => fetchCashReport(filters),
    placeholderData: keepPreviousData,
  });

export const useExportCashReport = () => useMutation({ mutationFn: exportCashReportCsv });
