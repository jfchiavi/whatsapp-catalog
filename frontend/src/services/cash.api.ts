import { api } from './api';
import { downloadCsv } from './import-export.api';

export interface CashPaymentRecord {
  id: string; amount: number; currencyCode: string; method: string; status: string; reference?: string | null;
  paidAt?: string | null; createdAt: string;
  order?: { id: string; channel: string; customerName?: string | null } | null;
  branch?: { id: string; name: string } | null;
  createdByUser?: { id: string; name: string } | null;
}
export interface CashCurrencySummary {
  currencyCode: string;
  captured: number;
  refunded: number;
  net: number;
  pending: number;
}
export interface CashReportSummary {
  currencyCode: string | null;
  captured: number;
  refunded: number;
  net: number;
  pending: number;
  byCurrency: CashCurrencySummary[];
}
export interface CashReport {
  summary: CashReportSummary;
  records: CashPaymentRecord[];
  meta: { page: number; pageSize: number; total: number };
}
export interface CashFilters {
  from?: string;
  to?: string;
  branchId?: string;
  method?: string;
  currencyCode?: string;
}
export interface CashReportFilters extends CashFilters {
  page?: number;
  pageSize?: number;
}

const toParams = (filters: CashFilters) => {
  const params: Record<string, string> = {};
  Object.entries(filters).forEach(([key, value]) => { if (value) params[key] = String(value); });
  return params;
};

export const fetchCashReport = async (filters: CashReportFilters): Promise<CashReport> => {
  const { data } = await api.get('/reports/cash', { params: toParams(filters) });
  return data;
};

export const exportCashReportCsv = async (filters: CashFilters): Promise<void> => {
  const { data } = await api.get('/reports/cash/export', { params: toParams(filters), responseType: 'text' });
  downloadCsv(data, 'caja.csv');
};
