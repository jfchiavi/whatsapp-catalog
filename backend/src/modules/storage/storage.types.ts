export const STORAGE_DRIVERS = ['local', 'cdn'] as const;
export type StorageDriver = (typeof STORAGE_DRIVERS)[number];

export const UPLOAD_FOLDERS = ['products', 'branding', 'sections'] as const;
export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];

export interface StorageUploadInput {
  tenantId: string;
  folder: UploadFolder;
  buffer: Buffer;
  extension: string;
  mimeType: string;
}

export interface StorageUploadResult {
  key: string;
  url: string;
  provider: StorageDriver;
}

export interface StorageProvider {
  readonly driver: StorageDriver;
  upload(input: StorageUploadInput): Promise<StorageUploadResult>;
}
