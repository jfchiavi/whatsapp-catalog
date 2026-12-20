import { api } from './api';
import { downloadCsv } from './import-export.api';

export interface CashPaymentRecord {
  id: string; amount: number; currencyCode: string; method: string; status: string; reference?: string | null;
  paidAt?: string | null; createdAt: string;
  order?: { id: string; channel: string; customerName?: string | null } | null;
  branch?: { id: string; name: string } | null;
  createdByUser?: { id: string; name: string } | null;
}
export interface CashReport {
  summary: { captured: number; refunded: number; net: number };
  records: CashPaymentRecord[];
  meta: { page: number; pageSize: number; total: number };
}
export const fetchCashReport = async (filters: { from?: string; to?: string; branchId?: string; method?: string; page?: number; pageSize?: number }): Promise<CashReport> => {
  const params: Record<string, string> = {};
  Object.entries(filters).forEach(([k, v]) => { if (v) params[k] = String(v); });
  const { data } = await api.get('/reports/cash', { params });
  return data;
};

export const exportCashReportCsv = async (filters: { from?: string; to?: string; branchId?: string; method?: string }): Promise<void> => {
  const params: Record<string, string> = {};
  Object.entries(filters).forEach(([k, v]) => { if (v) params[k] = String(v); });
  const { data } = await api.get('/reports/cash/export', { params, responseType: 'text' });
  downloadCsv(data, 'caja.csv');
};
