import { useQuery } from '@tanstack/react-query';
import {
  fetchSalesReport,
  fetchProductsReport,
  fetchInventoryReport,
  fetchBranchComparison,
} from '@/services/reports.api';

import type {
  SalesReportItem,
  ProductReportItem,
  InventoryReportItem,
  BranchComparisonItem,
} from '@/types/reports';

const rangeKey = (from: Date, to: Date) => [
  from.toISOString(),
  to.toISOString(),
] as const;

export const useSalesReport = (from: Date, to: Date) =>
  useQuery<SalesReportItem[]>({
    queryKey: ['reports', 'sales', ...rangeKey(from, to)],
    queryFn: () => fetchSalesReport(from, to),
  });

export const useProductsReport = (from: Date, to: Date) =>
  useQuery<ProductReportItem[]>({
    queryKey: ['reports', 'products', ...rangeKey(from, to)],
    queryFn: () => fetchProductsReport(from, to),
  });

export const useInventoryReport = (from: Date, to: Date) =>
  useQuery<InventoryReportItem[]>({
    queryKey: ['reports', 'inventory', ...rangeKey(from, to)],
    queryFn: () => fetchInventoryReport(from, to),
  });

export const useBranchComparison = (from: Date, to: Date) =>
  useQuery<BranchComparisonItem[]>({
    queryKey: ['reports', 'branches', ...rangeKey(from, to)],
    queryFn: () => fetchBranchComparison(from, to),
  });
