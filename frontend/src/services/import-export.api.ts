import { api } from './api';

export interface ImportRowError {
  row: number;
  message: string;
}

export interface ImportSummary {
  created: number;
  updated: number;
  errors: ImportRowError[];
}

export interface ProductImportPreviewRow {
  row: number;
  status: 'create' | 'update';
  name: string;
  sku: string;
  price: number;
  cost: number;
  currentName?: string;
  currentPrice?: number;
  currentCost?: number;
}

export interface StockImportPreviewRow {
  row: number;
  sku: string;
  branchId: string;
  branchName: string;
  delta: number;
  currentStock: number;
  resultingStock: number;
}

export interface ProductsImportPreview {
  kind: 'products';
  rows: ProductImportPreviewRow[];
  errors: ImportRowError[];
  summary: { total: number; create: number; update: number; errors: number };
}

export interface StockImportPreview {
  kind: 'stock';
  rows: StockImportPreviewRow[];
  errors: ImportRowError[];
  summary: {
    total: number;
    valid: number;
    errors: number;
    netDelta: number;
    positiveDelta: number;
    negativeDelta: number;
  };
}

export type ImportPreview = ProductsImportPreview | StockImportPreview;

export const previewProductsImportCsv = async (
  csv: string
): Promise<ProductsImportPreview> => {
  const { data } = await api.post('/import/products/preview', { csv });
  return data;
};

export const previewStockImportCsv = async (
  csv: string
): Promise<StockImportPreview> => {
  const { data } = await api.post('/import/stock/preview', { csv });
  return data;
};

export const importProductsCsv = async (csv: string): Promise<ImportSummary> => {
  const { data } = await api.post('/import/products', { csv });
  return data;
};

export const importStockCsv = async (csv: string): Promise<ImportSummary> => {
  const { data } = await api.post('/import/stock', { csv });
  return data;
};

export const downloadCsv = (content: string, filename: string) => {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

export const downloadImportTemplate = async (
  type: 'products' | 'stock'
): Promise<void> => {
  const { data } = await api.get('/import/template', {
    params: { type },
    responseType: 'text',
  });
  downloadCsv(
    data,
    type === 'products'
      ? 'productos-template.csv'
      : 'stock-template.csv'
  );
};

export const exportProductsCsv = async (): Promise<void> => {
  const { data } = await api.get('/export/products', { responseType: 'text' });
  downloadCsv(data, 'products.csv');
};

export const exportSalesCsv = async (from?: string, to?: string): Promise<void> => {
  const params = new URLSearchParams();
  if (from) params.append('from', from);
  if (to) params.append('to', to);

  const { data } = await api.get(`/export/sales?${params.toString()}`, { responseType: 'text' });
  downloadCsv(data, 'sales.csv');
};
