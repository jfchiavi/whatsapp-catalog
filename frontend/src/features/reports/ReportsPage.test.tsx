import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ReportsPage from './ReportsPage';

vi.mock('@/hooks/useReports', () => ({
  useSalesReport: () => ({
    data: [{ date: '2026-01-31', totalSales: 1, totalAmount: 200 }],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useProductsReport: () => ({
    data: [{ productId: 'p1', name: 'Producto', quantitySold: 2, totalRevenue: 200 }],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useInventoryReport: () => ({
    data: [{ productId: 'p1', name: 'Producto', totalStock: 10, inventoryValue: 400 }],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useBranchComparison: () => ({
    data: [{ branchId: 'b1', branchName: 'Sucursal', totalSales: 1, totalAmount: 200 }],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

vi.mock('@/hooks/useMoney', () => ({
  useMoney: () => ({
    format: (value: number) => `$${value}`,
    locale: 'es-BO',
    currencyCode: 'BOB',
  }),
}));

vi.mock('./components/SalesLineChart', () => ({
  SalesLineChart: () => <div data-testid="sales-chart" />,
}));
vi.mock('./components/TopProductsBarChart', () => ({
  TopProductsBarChart: () => <div data-testid="products-chart" />,
}));
vi.mock('./components/BranchComparisonBarChart', () => ({
  BranchComparisonBarChart: () => <div data-testid="branches-chart" />,
}));
vi.mock('./components/StockValueBarChart', () => ({
  StockValueBarChart: () => <div data-testid="inventory-chart" />,
}));

describe('ReportsPage', () => {
  it('renders KPI cards and charts without data tables', () => {
    const { container } = render(<ReportsPage />);

    expect(screen.getByText('Resumen del período')).toBeInTheDocument();
    expect(screen.getByTestId('sales-chart')).toBeInTheDocument();
    expect(screen.getByTestId('products-chart')).toBeInTheDocument();
    expect(screen.getByTestId('branches-chart')).toBeInTheDocument();
    expect(screen.getByTestId('inventory-chart')).toBeInTheDocument();
    expect(container.querySelectorAll('table')).toHaveLength(0);
  });
});
