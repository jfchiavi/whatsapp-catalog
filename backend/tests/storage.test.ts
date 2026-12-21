import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { prisma } from '../src/lib/prisma';
import {
  getStorageConfig,
  getStorageEnvironment,
  setStoredStorageDriver,
  STORAGE_DRIVER_SETTING_KEY,
} from '../src/modules/storage/storage-config.service';
import {
  LocalStorageProvider,
} from '../src/modules/storage/local.storage-provider';
import {
  S3StorageProvider,
  createS3StorageProvider,
  type S3CommandSender,
} from '../src/modules/storage/s3.storage-provider';
import { uploadImage } from '../src/modules/storage/storage.service';
import { resolveSafeUploadPath } from '../src/modules/storage/storage-utils';
import { GET as uploadsGET } from '../src/app/uploads/[...path]/route';

const ENV_KEYS = [
  'STORAGE_DRIVER',
  'UPLOAD_DIR',
  'APP_PUBLIC_URL',
  'S3_ENDPOINT',
  'S3_BUCKET',
  'S3_ACCESS_KEY',
  'S3_SECRET_KEY',
  'S3_PUBLIC_URL',
  'S3_REGION',
  'S3_FORCE_PATH_STYLE',
] as const;

const originalEnv: Record<string, string | undefined> = {};
let tempDir = '';

const uploadInput = (overrides: Partial<{
  tenantId: string;
  folder: 'products' | 'branding' | 'sections';
  buffer: Buffer;
  extension: string;
  mimeType: string;
}> = {}) => ({
  tenantId: 'tenant-storage-1',
  folder: 'products' as const,
  buffer: Buffer.from('image-bytes'),
  extension: 'webp',
  mimeType: 'image/webp',
  ...overrides,
});

const resetStorageEnv = () => {
  for (const key of ENV_KEYS) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
  delete process.env.STORAGE_DRIVER;
  delete process.env.APP_PUBLIC_URL;
  delete process.env.S3_ENDPOINT;
  delete process.env.S3_BUCKET;
  delete process.env.S3_ACCESS_KEY;
  delete process.env.S3_SECRET_KEY;
  delete process.env.S3_PUBLIC_URL;
  delete process.env.S3_REGION;
  delete process.env.S3_FORCE_PATH_STYLE;
  process.env.UPLOAD_DIR = tempDir;
};

describe('Storage configuration and providers', () => {
  beforeAll(() => {
    for (const key of ENV_KEYS) originalEnv[key] = process.env[key];
  });

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), 'storage-test-'));
    resetStorageEnv();
    await prisma.systemSetting.deleteMany({ where: { key: STORAGE_DRIVER_SETTING_KEY } });
  });

  afterEach(async () => {
    await prisma.systemSetting.deleteMany({ where: { key: STORAGE_DRIVER_SETTING_KEY } });
    await rm(tempDir, { recursive: true, force: true });
  });

  afterAll(async () => {
    for (const key of ENV_KEYS) {
      if (originalEnv[key] === undefined) delete process.env[key];
      else process.env[key] = originalEnv[key];
    }
    await prisma.$disconnect();
  });

  it('uses env as base and database override with precedence database > env > default', async () => {
    process.env.STORAGE_DRIVER = 'local';
    let config = await getStorageConfig();
    expect(config).toMatchObject({
      driver: 'local',
      source: 'env',
      envDriver: 'local',
      configured: true,
      databaseDriver: null,
    });

    process.env.STORAGE_DRIVER = 'cdn';
    config = await getStorageConfig();
    expect(config.driver).toBe('cdn');
    expect(config.source).toBe('env');
    expect(config.configured).toBe(false);
    expect(config.available.cdn).toBe(false);
    expect(config.missingEnv).toEqual([
      'S3_ENDPOINT',
      'S3_BUCKET',
      'S3_ACCESS_KEY',
      'S3_SECRET_KEY',
      'S3_PUBLIC_URL',
    ]);

    await setStoredStorageDriver('local');
    config = await getStorageConfig();
    expect(config).toMatchObject({
      driver: 'local',
      source: 'database',
      databaseDriver: 'local',
      envDriver: 'cdn',
      configured: true,
    });

    await setStoredStorageDriver('cdn');
    config = await getStorageConfig();
    expect(config.driver).toBe('cdn');
    expect(config.source).toBe('database');
    expect(config.configured).toBe(false);

    process.env.STORAGE_DRIVER = 'invalid-driver';
    await prisma.systemSetting.deleteMany({ where: { key: STORAGE_DRIVER_SETTING_KEY } });
    config = await getStorageConfig();
    expect(config).toMatchObject({
      driver: 'local',
      envDriver: 'local',
      envDriverValid: false,
      source: 'default',
    });
  });

  it('reports S3 as configured without exposing secret values', async () => {
    process.env.STORAGE_DRIVER = 'cdn';
    process.env.S3_ENDPOINT = 'https://s3.example.com';
    process.env.S3_BUCKET = 'bucket-test';
    process.env.S3_ACCESS_KEY = 'access-key-secret';
    process.env.S3_SECRET_KEY = 'secret-key-secret';
    process.env.S3_PUBLIC_URL = 'https://cdn.example.com/';

    const config = await getStorageConfig();
    expect(config).toMatchObject({
      driver: 'cdn',
      configured: true,
      missingEnv: [],
      available: { local: true, cdn: true },
      s3: {
        configured: true,
        missing: [],
        endpoint: 'https://s3.example.com',
        bucket: 'bucket-test',
        publicUrl: 'https://cdn.example.com',
        region: 'auto',
        forcePathStyle: true,
      },
    });
    expect(JSON.stringify(config)).not.toContain('access-key-secret');
    expect(JSON.stringify(config)).not.toContain('secret-key-secret');
  });

  it('writes local uploads under tenant/folder and returns relative or absolute URLs', async () => {
    const relativeProvider = new LocalStorageProvider({ uploadDir: tempDir, appPublicUrl: null });
    const relative = await relativeProvider.upload(uploadInput());
    expect(relative.provider).toBe('local');
    expect(relative.key).toMatch(
      /^tenant-storage-1\/products\/[0-9a-f-]{36}\.webp$/
    );
    expect(relative.url).toBe(`/uploads/${relative.key}`);
    expect(await readFile(path.join(tempDir, relative.key))).toEqual(uploadInput().buffer);

    const absoluteProvider = new LocalStorageProvider({
      uploadDir: tempDir,
      appPublicUrl: 'https://cdn.example.com/',
    });
    const absolute = await absoluteProvider.upload(
      uploadInput({ folder: 'branding', extension: '.svg', mimeType: 'image/svg+xml' })
    );
    expect(absolute.key).toMatch(
      /^tenant-storage-1\/branding\/[0-9a-f-]{36}\.svg$/
    );
    expect(absolute.url).toBe(`https://cdn.example.com/uploads/${absolute.key}`);
  });

  it('reads local directory and APP_PUBLIC_URL from environment by default', async () => {
    process.env.APP_PUBLIC_URL = 'https://app.example.com/';
    const result = await new LocalStorageProvider().upload(uploadInput());
    expect(result.url).toBe(`https://app.example.com/uploads/${result.key}`);
    expect(await readFile(path.join(tempDir, result.key))).toEqual(uploadInput().buffer);

    process.env.APP_PUBLIC_URL = '';
    const relative = await new LocalStorageProvider().upload(uploadInput());
    expect(relative.url).toBe(`/uploads/${relative.key}`);
  });

  it('rejects invalid tenant, folder, extension and traversal paths', async () => {
    const provider = new LocalStorageProvider({ uploadDir: tempDir, appPublicUrl: null });
    await expect(
      provider.upload(uploadInput({ tenantId: '../evil' }))
    ).rejects.toMatchObject({ code: 'INVALID_TENANT_ID' });
    await expect(
      provider.upload(uploadInput({ folder: '../evil' as never }))
    ).rejects.toMatchObject({ code: 'INVALID_UPLOAD_FOLDER' });
    await expect(
      provider.upload(uploadInput({ extension: '../webp' }))
    ).rejects.toMatchObject({ code: 'INVALID_UPLOAD_EXTENSION' });
    expect(() => resolveSafeUploadPath(tempDir, '../secret.webp')).toThrow();
  });

  it('uploads to S3 with the expected key, content type and cache headers, and maps errors', async () => {
    const settings = {
      endpoint: 'https://s3.example.com',
      bucket: 'bucket-test',
      accessKey: 'access',
      secretKey: 'secret',
      publicUrl: 'https://cdn.example.com/',
      region: 'auto',
      forcePathStyle: true,
    };
    const send = vi.fn().mockResolvedValue({});
    const provider = new S3StorageProvider({ send } as S3CommandSender, settings);
    const buffer = uploadInput().buffer;

    const result = await provider.upload(uploadInput({ buffer }));
    expect(result).toMatchObject({
      provider: 'cdn',
      url: `https://cdn.example.com/${result.key}`,
    });
    expect(send).toHaveBeenCalledTimes(1);
    const command = send.mock.calls[0][0] as PutObjectCommand;
    expect(command).toBeInstanceOf(PutObjectCommand);
    expect(command.input).toMatchObject({
      Bucket: 'bucket-test',
      Key: result.key,
      Body: buffer,
      ContentType: 'image/webp',
      CacheControl: 'public, max-age=31536000, immutable',
    });

    send.mockRejectedValueOnce(new Error('network'));
    await expect(provider.upload(uploadInput())).rejects.toMatchObject({
      code: 'STORAGE_UPLOAD_FAILED',
    });
  });

  it('fails closed when cdn is selected without S3 credentials and switches dynamically', async () => {
    process.env.STORAGE_DRIVER = 'cdn';
    await expect(uploadImage(uploadInput())).rejects.toMatchObject({
      code: 'STORAGE_NOT_CONFIGURED',
    });
    expect(() => createS3StorageProvider()).toThrow('S3 storage is not configured');

    await setStoredStorageDriver('local');
    const config = await getStorageConfig();
    expect(config.driver).toBe('local');
    expect(config.source).toBe('database');

    const result = await uploadImage(uploadInput());
    expect(result.provider).toBe('local');
    expect(await readFile(path.join(tempDir, result.key))).toEqual(uploadInput().buffer);
  });

  it('serves local uploads with cache headers and blocks traversal or unknown files', async () => {
    process.env.UPLOAD_DIR = tempDir;
    const buffer = Buffer.from('served-file');
    const provider = new LocalStorageProvider({ uploadDir: tempDir, appPublicUrl: null });
    const uploaded = await provider.upload(uploadInput({ buffer }));

    const response = await uploadsGET(
      new NextRequest(`http://localhost/uploads/${uploaded.key}`),
      { params: Promise.resolve({ path: uploaded.key.split('/') }) }
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('image/webp');
    expect(response.headers.get('Cache-Control')).toContain('immutable');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(Buffer.from(await response.arrayBuffer())).toEqual(buffer);

    const traversal = await uploadsGET(
      new NextRequest('http://localhost/uploads/../secret.webp'),
      { params: Promise.resolve({ path: ['..', 'secret.webp'] }) }
    );
    expect(traversal.status).toBe(404);

    const missing = await uploadsGET(
      new NextRequest('http://localhost/uploads/missing.webp'),
      { params: Promise.resolve({ path: ['missing.webp'] }) }
    );
    expect(missing.status).toBe(404);
  });

  it('exposes environment state without caching raw values between calls', () => {
    process.env.STORAGE_DRIVER = 'cdn';
    expect(getStorageEnvironment()).toMatchObject({ envDriver: 'cdn', envDriverValid: true });
    process.env.STORAGE_DRIVER = 'local';
    expect(getStorageEnvironment()).toMatchObject({ envDriver: 'local', envDriverValid: true });
  });
});
