import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSale, fetchSaleById, fetchSales } from '@/services/sales.api';

export const useSales = () => {
  const queryClient = useQueryClient();

  const create = useMutation({
    mutationFn: createSale,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['stock'] });
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order'] });
    },
  });

  const list = useQuery({
    queryKey: ['sales'],
    queryFn: fetchSales,
  });

  return { create, list };
};

export const useSale = (id: string) => {
  return useQuery({
    queryKey: ['sale', id],
    queryFn: () => fetchSaleById(id),
    enabled: !!id,
  });
};
