import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { AppError } from '@/lib/errors';
import { buildStorageKey } from './storage-utils';
import {
  getS3Environment,
  type S3StorageSettings,
} from './storage-config.service';
import type {
  StorageProvider,
  StorageUploadInput,
  StorageUploadResult,
} from './storage.types';

export interface S3CommandSender {
  send(command: PutObjectCommand): Promise<unknown>;
}

export const createS3Client = (settings: S3StorageSettings): S3Client =>
  new S3Client({
    region: settings.region,
    endpoint: settings.endpoint,
    forcePathStyle: settings.forcePathStyle,
    credentials: {
      accessKeyId: settings.accessKey,
      secretAccessKey: settings.secretKey,
    },
  });

export class S3StorageProvider implements StorageProvider {
  readonly driver = 'cdn' as const;

  constructor(
    private readonly client: S3CommandSender,
    private readonly settings: S3StorageSettings
  ) {}

  async upload(input: StorageUploadInput): Promise<StorageUploadResult> {
    const key = buildStorageKey(input.tenantId, input.folder, input.extension);

    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.settings.bucket,
          Key: key,
          Body: input.buffer,
          ContentType: input.mimeType,
          CacheControl: 'public, max-age=31536000, immutable',
        })
      );
    } catch {
      throw new AppError('Failed to upload file to CDN', 502, 'STORAGE_UPLOAD_FAILED');
    }

    return {
      key,
      url: `${this.settings.publicUrl.replace(/\/+$/, '')}/${key}`,
      provider: 'cdn',
    };
  }
}

export const createS3StorageProvider = (): S3StorageProvider => {
  const environment = getS3Environment();
  if (!environment.settings) {
    throw new AppError(
      `S3 storage is not configured. Missing: ${environment.missing.join(', ')}`,
      503,
      'STORAGE_NOT_CONFIGURED'
    );
  }

  return new S3StorageProvider(
    createS3Client(environment.settings) as unknown as S3CommandSender,
    environment.settings
  );
};
