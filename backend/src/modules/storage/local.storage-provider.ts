import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { AppError } from '@/lib/errors';
import { getLocalStorageSettings } from './storage-config.service';
import { buildStorageKey, resolveSafeUploadPath } from './storage-utils';
import type {
  StorageProvider,
  StorageUploadInput,
  StorageUploadResult,
} from './storage.types';

interface LocalStorageProviderOptions {
  uploadDir?: string;
  appPublicUrl?: string | null;
}

export class LocalStorageProvider implements StorageProvider {
  readonly driver = 'local' as const;

  constructor(private readonly options: LocalStorageProviderOptions = {}) {}

  async upload(input: StorageUploadInput): Promise<StorageUploadResult> {
    const environment = getLocalStorageSettings();
    const uploadDir = this.options.uploadDir ?? environment.uploadDir;
    const rawPublicUrl =
      this.options.appPublicUrl !== undefined
        ? this.options.appPublicUrl
        : environment.appPublicUrl;
    const appPublicUrl = rawPublicUrl ? rawPublicUrl.replace(/\/+$/, '') : null;

    const key = buildStorageKey(input.tenantId, input.folder, input.extension);
    const target = resolveSafeUploadPath(uploadDir, key);
    const temp = `${target}.${randomUUID()}.tmp`;

    try {
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(temp, input.buffer);
      await rename(temp, target);
    } catch {
      await rm(temp, { force: true }).catch(() => undefined);
      throw new AppError('Failed to store file locally', 500, 'STORAGE_UPLOAD_FAILED');
    }

    return {
      key,
      url: appPublicUrl ? `${appPublicUrl}/uploads/${key}` : `/uploads/${key}`,
      provider: 'local',
    };
  }
}
