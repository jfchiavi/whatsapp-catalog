import { AppError } from '@/lib/errors';
import { getStorageConfig, type StorageConfigView } from './storage-config.service';
import { LocalStorageProvider } from './local.storage-provider';
import { createS3StorageProvider } from './s3.storage-provider';
import type {
  StorageProvider,
  StorageUploadInput,
  StorageUploadResult,
} from './storage.types';

export const resolveStorageProvider = async (
  config?: StorageConfigView
): Promise<StorageProvider> => {
  const resolved = config ?? (await getStorageConfig());

  if (resolved.driver === 'cdn') {
    if (!resolved.s3.configured) {
      throw new AppError(
        `S3 storage is not configured. Missing: ${resolved.s3.missing.join(', ')}`,
        503,
        'STORAGE_NOT_CONFIGURED'
      );
    }
    return createS3StorageProvider();
  }

  return new LocalStorageProvider();
};

export const uploadImage = async (
  input: StorageUploadInput
): Promise<StorageUploadResult> => {
  const provider = await resolveStorageProvider();
  return provider.upload(input);
};
