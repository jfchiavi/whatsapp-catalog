import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  exportProductsCsv,
  exportSalesCsv,
  importProductsCsv,
  importStockCsv,
  previewProductsImportCsv,
  previewStockImportCsv,
} from '@/services/import-export.api';

const invalidateAfterImport = (queryClient: QueryClient) => {
  const keys = [
    ['products'],
    ['variants'],
    ['stock'],
    ['pendingTransfers'],
    ['stockHistory'],
    ['notifications'],
    ['reports'],
    ['discounts'],
    ['audit'],
    ['storefront-draft'],
    ['storefront-published'],
  ];
  keys.forEach((queryKey) => {
    queryClient.invalidateQueries({ queryKey });
  });
};

export const usePreviewProductsImport = () =>
  useMutation({ mutationFn: previewProductsImportCsv });

export const usePreviewStockImport = () =>
  useMutation({ mutationFn: previewStockImportCsv });

export const useImportProducts = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: importProductsCsv,
    onSuccess: () => invalidateAfterImport(queryClient),
  });
};

export const useImportStock = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: importStockCsv,
    onSuccess: () => invalidateAfterImport(queryClient),
  });
};

export const useExportProducts = () => useMutation({ mutationFn: exportProductsCsv });

export const useExportSales = () =>
  useMutation({
    mutationFn: ({ from, to }: { from?: string; to?: string }) => exportSalesCsv(from, to),
  });
