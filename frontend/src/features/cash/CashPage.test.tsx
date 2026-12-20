import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CashPage from './CashPage';
import { useCashReport, useExportCashReport } from '@/hooks/useCash';

vi.mock('@/hooks/useCash', () => ({
  useCashReport: vi.fn(),
  useExportCashReport: vi.fn(),
}));

vi.mock('@/hooks/useBranches', () => ({
  useBranches: () => ({ data: [] }),
}));

vi.mock('@/hooks/useMoney', () => ({
  useMoney: () => ({
    format: (value: number, override?: { currencyCode?: string | null }) =>
      `${override?.currencyCode ?? 'BOB'}:${value}`,
  }),
}));

vi.mock('@/components/dashboard/ui/toast-context', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));

const useCashReportMock = vi.mocked(useCashReport);
const useExportCashReportMock = vi.mocked(useExportCashReport);

describe('CashPage', () => {
  beforeEach(() => {
    useExportCashReportMock.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    } as never);
    useCashReportMock.mockReturnValue({
      data: {
        summary: {
          currencyCode: null,
          captured: 0,
          refunded: 0,
          net: 0,
          pending: 0,
          byCurrency: [
            { currencyCode: 'BOB', captured: 40, refunded: 5, net: 35, pending: 10 },
            { currencyCode: 'USD', captured: 25, refunded: 0, net: 25, pending: 0 },
          ],
        },
        records: [],
        meta: { page: 1, pageSize: 15, total: 0 },
      },
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: vi.fn(),
    } as never);
  });

  it('shows separate captured/refunded/net/pending KPIs for each currency', () => {
    render(
      <MemoryRouter>
        <CashPage />
      </MemoryRouter>
    );

    expect(screen.getByText('BOB')).toBeInTheDocument();
    expect(screen.getByText('USD')).toBeInTheDocument();
    expect(screen.getAllByText('Pendiente')).toHaveLength(2);
    expect(screen.getAllByText('Capturado')).toHaveLength(2);
    expect(screen.getByText('BOB:40')).toBeInTheDocument();
    expect(screen.getByText('BOB:10')).toBeInTheDocument();
    expect(screen.getAllByText('USD:25')).toHaveLength(2);
  });
});
