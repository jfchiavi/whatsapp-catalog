import { api } from './api';

export type StorageDriver = 'local' | 'cdn';
export type StorageConfigSource = 'database' | 'env' | 'default';

export const STORAGE_DRIVER_LABELS: Record<StorageDriver, string> = {
  local: 'Servidor local',
  cdn: 'CDN externo',
};

export const STORAGE_SOURCE_LABELS: Record<StorageConfigSource, string> = {
  database: 'Base de datos (panel)',
  env: 'Variable de entorno STORAGE_DRIVER',
  default: 'Valor por defecto',
};

export interface StorageConfigData {
  driver: StorageDriver;
  source: StorageConfigSource;
  envDriver: StorageDriver;
  envDriverValid: boolean;
  databaseDriver: StorageDriver | null;
  configured: boolean;
  missingEnv: string[];
  available: {
    local: boolean;
    cdn: boolean;
  };
  local: {
    uploadDir: string;
    appPublicUrl: string | null;
  };
  s3: {
    configured: boolean;
    missing: string[];
    endpoint: string | null;
    bucket: string | null;
    publicUrl: string | null;
    region: string;
    forcePathStyle: boolean;
  };
}

export interface TenantStorageStatus {
  driver: StorageDriver;
  source: StorageConfigSource;
  cdnAvailable: boolean;
  configured: boolean;
}

export const fetchStorageConfig = async (): Promise<StorageConfigData> => {
  const { data } = await api.get('/admin/storage-config');
  return data;
};

export const updateStorageConfig = async (
  driver: StorageDriver
): Promise<StorageConfigData> => {
  const { data } = await api.patch('/admin/storage-config', { driver });
  return data;
};

export const fetchTenantStorageStatus = async (): Promise<TenantStorageStatus> => {
  const { data } = await api.get('/tenants/storage-status');
  return data;
};
