import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchStorageConfig,
  fetchTenantStorageStatus,
  updateStorageConfig,
  type StorageDriver,
} from '@/services/storageConfig.api';

export const useStorageConfig = () =>
  useQuery({
    queryKey: ['storageConfig'],
    queryFn: fetchStorageConfig,
  });

export const useUpdateStorageConfig = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (driver: StorageDriver) => updateStorageConfig(driver),
    onSuccess: (data) => {
      queryClient.setQueryData(['storageConfig'], data);
      queryClient.invalidateQueries({ queryKey: ['tenantStorageStatus'] });
    },
  });
};

export const useTenantStorageStatus = () =>
  useQuery({
    queryKey: ['tenantStorageStatus'],
    queryFn: fetchTenantStorageStatus,
  });
