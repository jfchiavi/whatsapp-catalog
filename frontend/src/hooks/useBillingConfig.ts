import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchBillingConfigs,
  saveBillingConfig,
  type SaveBillingConfigPayload,
} from '@/services/billingConfig.api';

export const useBillingConfigs = () =>
  useQuery({
    queryKey: ['billingConfigs'],
    queryFn: fetchBillingConfigs,
  });

export const useSaveBillingConfig = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SaveBillingConfigPayload) => saveBillingConfig(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['billingConfigs'] });
    },
  });
};
