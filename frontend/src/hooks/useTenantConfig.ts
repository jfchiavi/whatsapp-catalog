import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchTenantConfig,
  updateTenantConfig,
  type UpdateTenantConfigPayload,
} from '@/services/tenantConfig.api';

export const useTenantConfig = (id: string | null) => {
  return useQuery({
    queryKey: ['tenantConfig', id],
    queryFn: () => fetchTenantConfig(id as string),
    enabled: !!id,
  });
};

export const useUpdateTenantConfig = (id: string | null) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateTenantConfigPayload) =>
      updateTenantConfig(id as string, payload),
    onSuccess: (data) => {
      queryClient.setQueryData(['tenantConfig', data.id], data);
      queryClient.invalidateQueries({ queryKey: ['tenants'] });
    },
  });
};
