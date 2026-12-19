import { api } from './api';

export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'CONFIRM_FAILED'
  | 'BILLING_FAILED';

export interface AuditLogData {
  id: string;
  tenantId: string;
  userId: string | null;
  user?: { id: string; name: string; email: string } | null;
  action: AuditAction;
  entity: string;
  entityId: string | null;
  changes: unknown;
  createdAt: string;
}

export interface AuditLogsMeta {
  page: number;
  pageSize: number;
  total: number;
}

export interface AuditLogsPage {
  logs: AuditLogData[];
  meta: AuditLogsMeta;
}

export interface AuditFilters {
  entity?: string;
  action?: AuditAction;
  userId?: string;
  entityId?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export const fetchAuditLogs = async (
  filters: AuditFilters = {}
): Promise<AuditLogsPage> => {
  const page = filters.page ?? 1;
  const pageSize = filters.pageSize ?? 20;
  const params = new URLSearchParams();
  if (filters.entity) params.append('entity', filters.entity);
  if (filters.action) params.append('action', filters.action);
  if (filters.userId) params.append('userId', filters.userId);
  if (filters.entityId) params.append('entityId', filters.entityId);
  if (filters.from) params.append('from', filters.from);
  if (filters.to) params.append('to', filters.to);
  params.append('page', String(page));
  params.append('pageSize', String(pageSize));

  const response = await api.get(`/audit?${params.toString()}`);
  const withMeta = response as unknown as {
    data: AuditLogData[];
    meta?: AuditLogsMeta;
  };

  return {
    logs: withMeta.data ?? [],
    meta: withMeta.meta ?? { page, pageSize, total: 0 },
  };
};
