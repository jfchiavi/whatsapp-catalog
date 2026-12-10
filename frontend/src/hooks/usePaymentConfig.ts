import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchPaymentConfigs,
  savePaymentConfig,
  type SavePaymentConfigPayload,
} from '@/services/paymentConfig.api';

export const usePaymentConfigs = () =>
  useQuery({
    queryKey: ['paymentConfigs'],
    queryFn: fetchPaymentConfigs,
  });

export const useSavePaymentConfig = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SavePaymentConfigPayload) => savePaymentConfig(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['paymentConfigs'] });
    },
  });
};
