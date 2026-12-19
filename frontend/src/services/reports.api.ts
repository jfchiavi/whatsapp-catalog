import { api } from './api';
import { mockData } from '@/mocks/data';

import type {
  SalesReportItem,
  ProductReportItem,
  InventoryReportItem,
  BranchComparisonItem,
} from '@/types/reports';

const dateParams = (from: Date, to: Date) => ({
  from: from.toISOString(),
  to: to.toISOString(),
});

export const fetchSalesReport = async (
  from: Date,
  to: Date
): Promise<SalesReportItem[]> => {
  if (import.meta.env.VITE_USE_MOCKS === 'true') {
    return [
      { date: '2026-01-01', totalSales: 3, totalAmount: 300 },
      { date: '2026-01-31', totalSales: 5, totalAmount: 650 },
    ];
  }

  const { data } = await api.get('/reports/sales', {
    params: dateParams(from, to),
  });
  return data;
};

export const fetchProductsReport = async (
  from: Date,
  to: Date
): Promise<ProductReportItem[]> => {
  if (import.meta.env.VITE_USE_MOCKS === 'true') {
    return mockData.products.map((product) => ({
      productId: product.id,
      name: product.name,
      quantitySold: 10,
      totalRevenue: 10 * product.price,
    }));
  }

  const { data } = await api.get('/reports/products', {
    params: dateParams(from, to),
  });
  return data;
};

export const fetchInventoryReport = async (
  from: Date,
  to: Date
): Promise<InventoryReportItem[]> => {
  if (import.meta.env.VITE_USE_MOCKS === 'true') {
    return mockData.products.map((product) => {
      const totalStock = Object.values(product.stock).reduce(
        (sum, quantity) => sum + quantity,
        0
      );
      return {
        productId: product.id,
        name: product.name,
        totalStock,
        inventoryValue: totalStock * product.cost,
      };
    });
  }

  const { data } = await api.get('/reports/inventory', {
    params: dateParams(from, to),
  });
  return data;
};

export const fetchBranchComparison = async (
  from: Date,
  to: Date
): Promise<BranchComparisonItem[]> => {
  if (import.meta.env.VITE_USE_MOCKS === 'true') {
    return mockData.branches.map((branch) => ({
      branchId: branch.id,
      branchName: branch.name,
      totalSales: 12,
      totalAmount: 1200,
    }));
  }

  const { data } = await api.get('/reports/branches', {
    params: dateParams(from, to),
  });
  return data;
};
