import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchAuditLogs, type AuditFilters } from '@/services/audit.api';

export const useAuditLogs = (filters: AuditFilters) => {
  return useQuery({
    queryKey: ['audit', filters],
    queryFn: () => fetchAuditLogs(filters),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });
};
