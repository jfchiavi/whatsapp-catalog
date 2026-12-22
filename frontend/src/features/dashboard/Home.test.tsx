import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DashboardHome from './Home';
import { useSalesReport, useProductsReport, useBranchComparison } from '@/hooks/useReports';
import { useOrders } from '@/hooks/useCart';
import { useNotifications } from '@/hooks/useNotifications';
import { useProducts } from '@/hooks/useProducts';
import { useAuthStore } from '@/store/auth.store';

vi.mock('@/hooks/useReports', () => ({
  useSalesReport: vi.fn(),
  useProductsReport: vi.fn(),
  useBranchComparison: vi.fn(),
}));

vi.mock('@/hooks/useCart', () => ({
  useOrders: vi.fn(),
}));

vi.mock('@/hooks/useNotifications', () => ({
  useNotifications: vi.fn(),
}));

vi.mock('@/hooks/useProducts', () => ({
  useProducts: vi.fn(),
}));

vi.mock('@/hooks/useMoney', () => ({
  useMoney: () => ({ format: (value: number) => `$${value}` }),
}));

vi.mock('@/features/reports/components/SalesLineChart', () => ({
  SalesLineChart: () => <div data-testid="sales-chart" />,
}));

const queryState = (data: unknown) => ({
  data,
  isLoading: false,
  isError: false,
  refetch: vi.fn(),
});

describe('DashboardHome', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: {
        id: 'user-1',
        name: 'Admin',
        email: 'admin@example.com',
        role: 'ADMIN',
        branchId: null,
        tenantId: 'tenant-1',
        tenant: {
          id: 'tenant-1',
          name: 'Mi Tienda',
          slug: 'mi-tienda',
          countryCode: 'BO',
          currencyCode: 'BOB',
          locale: 'es-BO',
          timezone: 'America/La_Paz',
          country: {} as never,
        },
      },
      token: 'token',
      isAuthenticated: true,
    });

    vi.mocked(useSalesReport).mockImplementation((from) => {
      const isLast7Days = from.getTime() > Date.now() - 15 * 86_400_000;
      return queryState([
        {
          date: '2026-12-01',
          totalSales: isLast7Days ? 1 : 4,
          totalAmount: isLast7Days ? 300 : 1200,
        },
      ]) as never;
    });
    vi.mocked(useProductsReport).mockReturnValue(
      queryState([
        {
          productId: 'product-1',
          name: 'Producto estrella',
          quantitySold: 8,
          totalRevenue: 800,
        },
      ]) as never
    );
    vi.mocked(useBranchComparison).mockReturnValue(
      queryState([
        { branchId: 'branch-1', branchName: 'Sucursal Centro', totalSales: 4, totalAmount: 1200 },
      ]) as never
    );
    vi.mocked(useOrders).mockReturnValue(
      queryState([
        {
          id: 'order-1',
          customerName: 'Ana López',
          createdAt: '2026-12-20T15:00:00.000Z',
          channel: 'WEB_CHECKOUT',
          paymentStatus: 'PENDING',
          fulfillmentStatus: 'PENDING',
          totalSnapshot: 450,
          currencyCode: 'BOB',
        },
      ]) as never
    );
    vi.mocked(useNotifications).mockReturnValue(
      queryState({
        notifications: [
          {
            id: 'notification-1',
            type: 'LOW_STOCK',
            title: 'Stock bajo: Yeso',
            message: 'Quedan 2 unidades en Sucursal Centro.',
            read: false,
            createdAt: '2026-12-20T15:00:00.000Z',
          },
        ],
      }) as never
    );
    vi.mocked(useProducts).mockReturnValue(
      queryState([{ id: 'product-1', active: true }]) as never
    );
  });

  it('renders the overview with metrics, chart, tables and recent activity', () => {
    render(
      <MemoryRouter>
        <DashboardHome />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Resumen general' })).toBeInTheDocument();
    expect(screen.getByText('Rendimiento de Mi Tienda durante los últimos 30 días.')).toBeInTheDocument();
    expect(screen.getByText('$300')).toBeInTheDocument();
    expect(screen.getAllByText('$1200').length).toBeGreaterThan(0);
    expect(screen.getByTestId('sales-chart')).toBeInTheDocument();
    expect(screen.getByText('Producto estrella')).toBeInTheDocument();
    expect(screen.getByText('Sucursal Centro')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ana López/ })).toHaveAttribute(
      'href',
      '/orders/order-1'
    );
    expect(screen.getByText('Stock bajo: Yeso')).toBeInTheDocument();
    expect(screen.getByText('1 producto activo')).toBeInTheDocument();
  });
});
