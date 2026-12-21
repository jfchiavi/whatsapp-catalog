import path from 'node:path';
import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import type { StorageDriver } from './storage.types';

export const STORAGE_DRIVER_SETTING_KEY = 'storage.driver';

export interface S3StorageSettings {
  endpoint: string;
  bucket: string;
  accessKey: string;
  secretKey: string;
  publicUrl: string;
  region: string;
  forcePathStyle: boolean;
}

export interface S3StorageInfo {
  endpoint: string | null;
  bucket: string | null;
  publicUrl: string | null;
  region: string;
  forcePathStyle: boolean;
}

export interface S3StorageEnvironment {
  settings: S3StorageSettings | null;
  missing: string[];
  info: S3StorageInfo;
}

export interface StorageEnvironmentState {
  rawDriver: string | null;
  envDriver: StorageDriver;
  envDriverValid: boolean;
  local: {
    uploadDir: string;
    appPublicUrl: string | null;
  };
  s3: S3StorageEnvironment;
}

export interface StorageConfigView {
  driver: StorageDriver;
  source: 'database' | 'env' | 'default';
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

const parseDriver = (value: unknown): StorageDriver | null => {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  return normalized === 'local' || normalized === 'cdn' ? normalized : null;
};

const parseDriverValue = (value: unknown): StorageDriver | null => {
  const direct = parseDriver(value);
  if (direct) return direct;
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return parseDriver((value as Record<string, unknown>).driver);
  }
  return null;
};

const trimEnv = (name: string): string | null => {
  const value = process.env[name];
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
};

const normalizeBaseUrl = (value: string | null): string | null =>
  value ? value.replace(/\/+$/, '') : null;

export const getLocalStorageSettings = () => ({
  uploadDir: path.resolve(trimEnv('UPLOAD_DIR') ?? './uploads'),
  appPublicUrl: normalizeBaseUrl(trimEnv('APP_PUBLIC_URL')),
});

export const getS3Environment = (): S3StorageEnvironment => {
  const rawEndpoint = trimEnv('S3_ENDPOINT');
  const rawBucket = trimEnv('S3_BUCKET');
  const rawAccessKey = trimEnv('S3_ACCESS_KEY');
  const rawSecretKey = trimEnv('S3_SECRET_KEY');
  const rawPublicUrl = trimEnv('S3_PUBLIC_URL');
  const region = trimEnv('S3_REGION') ?? 'auto';
  const rawForcePathStyle = trimEnv('S3_FORCE_PATH_STYLE');
  const forcePathStyle =
    rawForcePathStyle === null ? true : rawForcePathStyle.toLowerCase() !== 'false';

  const missing: string[] = [];
  if (!rawEndpoint) missing.push('S3_ENDPOINT');
  if (!rawBucket) missing.push('S3_BUCKET');
  if (!rawAccessKey) missing.push('S3_ACCESS_KEY');
  if (!rawSecretKey) missing.push('S3_SECRET_KEY');
  if (!rawPublicUrl) missing.push('S3_PUBLIC_URL');

  const info: S3StorageInfo = {
    endpoint: rawEndpoint,
    bucket: rawBucket,
    publicUrl: normalizeBaseUrl(rawPublicUrl),
    region,
    forcePathStyle,
  };

  if (missing.length > 0 || !rawEndpoint || !rawBucket || !rawAccessKey || !rawSecretKey || !rawPublicUrl) {
    return { settings: null, missing, info };
  }

  return {
    missing: [],
    info,
    settings: {
      endpoint: rawEndpoint,
      bucket: rawBucket,
      accessKey: rawAccessKey,
      secretKey: rawSecretKey,
      publicUrl: normalizeBaseUrl(rawPublicUrl)!,
      region,
      forcePathStyle,
    },
  };
};

export const getStorageEnvironment = (): StorageEnvironmentState => {
  const rawDriverValue = trimEnv('STORAGE_DRIVER');
  const parsedEnvDriver = parseDriver(rawDriverValue);
  const envDriverValid = rawDriverValue === null || parsedEnvDriver !== null;
  const envDriver = parsedEnvDriver ?? 'local';

  return {
    rawDriver: rawDriverValue,
    envDriver,
    envDriverValid,
    local: getLocalStorageSettings(),
    s3: getS3Environment(),
  };
};

export const readDatabaseStorageDriver = async (): Promise<StorageDriver | null> => {
  const row = await prisma.systemSetting.findUnique({
    where: { key: STORAGE_DRIVER_SETTING_KEY },
    select: { value: true },
  });
  return row ? parseDriverValue(row.value) : null;
};

export const getStorageConfig = async (): Promise<StorageConfigView> => {
  const environment = getStorageEnvironment();
  const databaseDriver = await readDatabaseStorageDriver();
  const driver = databaseDriver ?? environment.envDriver;
  const source: StorageConfigView['source'] = databaseDriver
    ? 'database'
    : environment.rawDriver && environment.envDriverValid
      ? 'env'
      : 'default';

  const s3Configured = environment.s3.missing.length === 0;
  const missingEnv = driver === 'cdn' ? environment.s3.missing : [];

  return {
    driver,
    source,
    envDriver: environment.envDriver,
    envDriverValid: environment.envDriverValid,
    databaseDriver,
    configured: driver === 'cdn' ? s3Configured : true,
    missingEnv,
    available: {
      local: true,
      cdn: s3Configured,
    },
    local: environment.local,
    s3: {
      configured: s3Configured,
      missing: environment.s3.missing,
      ...environment.s3.info,
    },
  };
};

export const setStoredStorageDriver = async (
  driver: StorageDriver,
  updatedByUserId?: string | null
) => {
  return prisma.systemSetting.upsert({
    where: { key: STORAGE_DRIVER_SETTING_KEY },
    create: {
      key: STORAGE_DRIVER_SETTING_KEY,
      value: driver,
      updatedByUserId: updatedByUserId ?? null,
    },
    update: {
      value: driver,
      updatedByUserId: updatedByUserId ?? null,
    },
  });
};

export const assertStorageDriverConfigured = async (driver: StorageDriver): Promise<void> => {
  if (driver === 'local') return;
  const s3 = getS3Environment();
  if (s3.missing.length > 0) {
    throw new AppError(
      `S3 storage is not configured. Missing: ${s3.missing.join(', ')}`,
      400,
      'STORAGE_NOT_CONFIGURED'
    );
  }
};
