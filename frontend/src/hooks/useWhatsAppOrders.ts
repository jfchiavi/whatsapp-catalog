import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  convertWhatsAppOrderToSale,
  fetchWhatsAppOrders,
  updateWhatsAppOrderStatus,
} from '../services/whatsapp.api';
import type { CreateSaleBody, Sale } from '@/types/sales';

export const useWhatsAppOrders = () => {
  const queryClient = useQueryClient();

  const orders = useQuery({
    queryKey: ['whatsapp-orders'],
    queryFn: fetchWhatsAppOrders,
    refetchInterval: 20000,
  });

  const updateStatus = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: 'pending' | 'processing';
    }) => updateWhatsAppOrderStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['whatsapp-orders'] });
    },
  });

  const convertToSale = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: CreateSaleBody }): Promise<Sale> =>
      convertWhatsAppOrderToSale(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['whatsapp-orders'] });
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['stock'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order'] });
    },
  });

  return { orders, updateStatus, convertToSale };
};
