import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { NextRequest } from 'next/server';
import sharp from 'sharp';
import { prisma } from '../src/lib/prisma';
import { generateAccessToken } from '../src/lib/auth';
import { POST as uploadsPOST } from '../src/app/api/uploads/route';
import {
  GET as storageConfigGET,
  PATCH as storageConfigPATCH,
} from '../src/app/api/admin/storage-config/route';
import {
  getStorageConfig,
  STORAGE_DRIVER_SETTING_KEY,
} from '../src/modules/storage/storage-config.service';
import { MAX_UPLOAD_BYTES } from '../src/modules/storage/image-processing';
import { GET as uploadsGET } from '../src/app/uploads/[...path]/route';
import { GET as tenantStorageStatusGET } from '../src/app/api/tenants/storage-status/route';
import { imageUrlSchema } from '../src/validators/image-url.schema';
import { createVariantSchema, updateVariantSchema } from '../src/validators/variant.schema';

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
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const platformUserId = `uploads-platform-${suffix}`;
let tempDir = '';

const resetEnv = () => {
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

const tokenFor = ({
  role,
  tenantId,
  userId = `${role}-user-${suffix}`,
}: {
  role: 'ADMIN' | 'SELLER' | 'SUPER_ADMIN';
  tenantId: string | null;
  userId?: string;
}) => generateAccessToken({ userId, role, tenantId, branchId: null });

const uploadRequest = ({
  token,
  folder,
  file,
}: {
  token?: string;
  folder?: string;
  file?: File;
}) => {
  const form = new FormData();
  if (folder !== undefined) form.append('folder', folder);
  if (file !== undefined) form.append('file', file);
  return uploadsPOST(
    new NextRequest('http://localhost/api/uploads', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: form,
    })
  );
};

const pngBuffer = (width = 20, height = 10) =>
  sharp({
    create: { width, height, channels: 3, background: { r: 255, g: 0, b: 0 } },
  })
    .png()
    .toBuffer();

const uploadKeyFromUrl = (url: string) => url.replace(/^\/uploads\//, '');

describe('Uploads and storage config routes', () => {
  beforeAll(async () => {
    for (const key of ENV_KEYS) originalEnv[key] = process.env[key];
    await prisma.user.upsert({
      where: { id: platformUserId },
      update: {},
      create: {
        id: platformUserId,
        name: 'Storage Platform Admin',
        email: `storage-platform-${suffix}@test.com`,
        password: 'hash',
        role: 'SUPER_ADMIN',
        tenantId: null,
      },
    });
  });

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), 'uploads-route-'));
    resetEnv();
    await prisma.systemSetting.deleteMany({ where: { key: STORAGE_DRIVER_SETTING_KEY } });
  });

  afterEach(async () => {
    await prisma.systemSetting.deleteMany({ where: { key: STORAGE_DRIVER_SETTING_KEY } });
    await rm(tempDir, { recursive: true, force: true });
  });

  afterAll(async () => {
    await prisma.systemSetting.deleteMany({ where: { key: STORAGE_DRIVER_SETTING_KEY } });
    await prisma.user.deleteMany({ where: { id: platformUserId } });
    for (const key of ENV_KEYS) {
      if (originalEnv[key] === undefined) delete process.env[key];
      else process.env[key] = originalEnv[key];
    }
    await prisma.$disconnect();
  });

  it('uploads a raster image, optimizes it to webp max 1600px and returns a relative URL', async () => {
    const token = tokenFor({ role: 'ADMIN', tenantId: 'tenant-upload-1' });
    const file = new File([await pngBuffer(2000, 20)], 'large.png', { type: 'image/png' });
    const response = await uploadRequest({ token, folder: 'products', file });

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(body.data.provider).toBe('local');
    expect(body.data.url).toMatch(
      /^\/uploads\/tenant-upload-1\/products\/[0-9a-f-]{36}\.webp$/
    );

    const stored = await readFile(path.join(tempDir, uploadKeyFromUrl(body.data.url)));
    const metadata = await sharp(stored).metadata();
    expect(metadata.format).toBe('webp');
    expect(metadata.width).toBe(1600);
    expect(metadata.height).toBe(16);
  });

  it('uploads sanitized SVG as svg and serves it with restrictive CSP', async () => {
    const token = tokenFor({ role: 'ADMIN', tenantId: 'tenant-upload-1' });
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>';
    const file = new File([svg], 'logo.svg', { type: 'image/svg+xml' });
    const response = await uploadRequest({ token, folder: 'branding', file });

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.data.url).toMatch(
      /^\/uploads\/tenant-upload-1\/branding\/[0-9a-f-]{36}\.svg$/
    );
    const stored = await readFile(path.join(tempDir, uploadKeyFromUrl(body.data.url)), 'utf8');
    expect(stored).toBe(svg);

    const served = await uploadsGET(
      new NextRequest(`http://localhost${body.data.url}`),
      { params: Promise.resolve({ path: uploadKeyFromUrl(body.data.url).split('/') }) }
    );
    expect(served.status).toBe(200);
    expect(served.headers.get('Content-Type')).toBe('image/svg+xml');
    expect(served.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
  });

  it('rejects dangerous SVG content', async () => {
    const token = tokenFor({ role: 'ADMIN', tenantId: 'tenant-upload-1' });
    const file = new File(
      ['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'],
      'bad.svg',
      { type: 'image/svg+xml' }
    );
    const response = await uploadRequest({ token, folder: 'branding', file });
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('UPLOAD_INVALID_IMAGE');
  });

  it('requires authentication, tenant context and folder permissions', async () => {
    const file = new File([await pngBuffer()], 'image.png', { type: 'image/png' });

    const anonymous = await uploadRequest({ folder: 'products', file });
    expect(anonymous.status).toBe(401);

    const noTenant = await uploadRequest({
      token: tokenFor({ role: 'SUPER_ADMIN', tenantId: null, userId: platformUserId }),
      folder: 'products',
      file,
    });
    expect(noTenant.status).toBe(403);
    expect((await noTenant.json()).error.code).toBe('TENANT_REQUIRED');

    const seller = await uploadRequest({
      token: tokenFor({ role: 'SELLER', tenantId: 'tenant-upload-1' }),
      folder: 'products',
      file,
    });
    expect(seller.status).toBe(403);

    const brandingBySeller = await uploadRequest({
      token: tokenFor({ role: 'SELLER', tenantId: 'tenant-upload-1' }),
      folder: 'branding',
      file,
    });
    expect(brandingBySeller.status).toBe(403);

    const brandingByAdmin = await uploadRequest({
      token: tokenFor({ role: 'ADMIN', tenantId: 'tenant-upload-1' }),
      folder: 'branding',
      file,
    });
    expect(brandingByAdmin.status).toBe(201);
  });

  it('validates folder, file presence, MIME type, size and real image content', async () => {
    const token = tokenFor({ role: 'ADMIN', tenantId: 'tenant-upload-1' });
    const validFile = new File([await pngBuffer()], 'image.png', { type: 'image/png' });

    const badFolder = await uploadRequest({ token, folder: 'avatars', file: validFile });
    expect(badFolder.status).toBe(400);
    expect((await badFolder.json()).error.code).toBe('VALIDATION_ERROR');

    const missingFile = await uploadRequest({ token, folder: 'products' });
    expect(missingFile.status).toBe(400);
    expect((await missingFile.json()).error.code).toBe('UPLOAD_FILE_REQUIRED');

    const badMime = await uploadRequest({
      token,
      folder: 'products',
      file: new File(['hello'], 'file.txt', { type: 'text/plain' }),
    });
    expect(badMime.status).toBe(400);
    expect((await badMime.json()).error.code).toBe('UPLOAD_UNSUPPORTED_TYPE');

    const tooLarge = await uploadRequest({
      token,
      folder: 'products',
      file: new File([Buffer.alloc(MAX_UPLOAD_BYTES + 1)], 'big.png', { type: 'image/png' }),
    });
    expect(tooLarge.status).toBe(413);
    expect((await tooLarge.json()).error.code).toBe('UPLOAD_TOO_LARGE');

    const fakePng = await uploadRequest({
      token,
      folder: 'products',
      file: new File(['not an image'], 'fake.png', { type: 'image/png' }),
    });
    expect(fakePng.status).toBe(400);
    expect((await fakePng.json()).error.code).toBe('UPLOAD_INVALID_IMAGE');
  });

  it('keeps storage config endpoints restricted to platform admins and toggles drivers without restart', async () => {
    const tenantAdmin = tokenFor({ role: 'ADMIN', tenantId: 'tenant-upload-1' });
    const platformAdmin = tokenFor({
      role: 'SUPER_ADMIN',
      tenantId: null,
      userId: platformUserId,
    });

    const forbiddenGet = await storageConfigGET(
      new NextRequest('http://localhost/api/admin/storage-config', {
        headers: { Authorization: `Bearer ${tenantAdmin}` },
      })
    );
    expect(forbiddenGet.status).toBe(403);

    const getResponse = await storageConfigGET(
      new NextRequest('http://localhost/api/admin/storage-config', {
        headers: { Authorization: `Bearer ${platformAdmin}` },
      })
    );
    expect(getResponse.status).toBe(200);
    const getBody = await getResponse.json();
    expect(getBody.data).toMatchObject({
      driver: 'local',
      source: 'default',
      s3: { configured: false },
    });
    expect(getBody.data.s3.missing).toContain('S3_ENDPOINT');

    const patch = (token: string, body: unknown) =>
      storageConfigPATCH(
        new NextRequest('http://localhost/api/admin/storage-config', {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        })
      );

    const forbiddenPatch = await patch(tenantAdmin, { driver: 'local' });
    expect(forbiddenPatch.status).toBe(403);

    const badBody = await patch(platformAdmin, { driver: 'ftp' });
    expect(badBody.status).toBe(400);
    expect((await badBody.json()).error.code).toBe('VALIDATION_ERROR');

    const cdnWithoutS3 = await patch(platformAdmin, { driver: 'cdn' });
    expect(cdnWithoutS3.status).toBe(400);
    expect((await cdnWithoutS3.json()).error.code).toBe('STORAGE_NOT_CONFIGURED');
    expect((await getStorageConfig()).driver).toBe('local');

    process.env.S3_ENDPOINT = 'https://s3.example.com';
    process.env.S3_BUCKET = 'bucket-test';
    process.env.S3_ACCESS_KEY = 'access';
    process.env.S3_SECRET_KEY = 'secret';
    process.env.S3_PUBLIC_URL = 'https://cdn.example.com';

    const cdnEnabled = await patch(platformAdmin, { driver: 'cdn' });
    expect(cdnEnabled.status).toBe(200);
    const cdnBody = await cdnEnabled.json();
    expect(cdnBody.data).toMatchObject({
      driver: 'cdn',
      source: 'database',
      configured: true,
      s3: { configured: true, missing: [] },
    });
    expect(JSON.stringify(cdnBody)).not.toContain('secret');
    const storedSetting = await prisma.systemSetting.findUnique({
      where: { key: STORAGE_DRIVER_SETTING_KEY },
    });
    expect(storedSetting?.updatedByUserId).toBe(platformUserId);

    const backToLocal = await patch(platformAdmin, { driver: 'local' });
    expect(backToLocal.status).toBe(200);
    expect((await backToLocal.json()).data).toMatchObject({
      driver: 'local',
      source: 'database',
    });
  });

  it('accepts external and local upload URLs in image validators and rejects unsafe paths', () => {
    expect(imageUrlSchema.parse('/uploads/tenant-1/products/file.webp')).toBe(
      '/uploads/tenant-1/products/file.webp'
    );
    expect(imageUrlSchema.parse('https://cdn.example.com/file.webp')).toBe(
      'https://cdn.example.com/file.webp'
    );
    expect(imageUrlSchema.parse('')).toBeNull();
    expect(imageUrlSchema.safeParse('/uploads/../secret.webp').success).toBe(false);
    expect(imageUrlSchema.safeParse('javascript:alert(1)').success).toBe(false);

    const created = createVariantSchema.safeParse({
      productId: 'product-1',
      sku: 'SKU-1',
      imageUrl: '/uploads/tenant-1/products/variant.webp',
      price: 10,
      cost: 5,
    });
    expect(created.success).toBe(true);
    if (created.success) {
      expect(created.data.imageUrl).toBe('/uploads/tenant-1/products/variant.webp');
    }
    expect(updateVariantSchema.safeParse({ imageUrl: null }).success).toBe(true);
  });

  it('exposes a safe read-only storage status to tenant admins', async () => {
    const adminToken = tokenFor({ role: 'ADMIN', tenantId: 'tenant-upload-1' });
    const sellerToken = tokenFor({ role: 'SELLER', tenantId: 'tenant-upload-1' });

    const adminResponse = await tenantStorageStatusGET(
      new NextRequest('http://localhost/api/tenants/storage-status', {
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    );
    expect(adminResponse.status).toBe(200);
    const body = await adminResponse.json();
    expect(body.data).toEqual({
      driver: 'local',
      source: 'default',
      cdnAvailable: false,
      configured: true,
    });
    expect(JSON.stringify(body)).not.toContain('uploadDir');

    const sellerResponse = await tenantStorageStatusGET(
      new NextRequest('http://localhost/api/tenants/storage-status', {
        headers: { Authorization: `Bearer ${sellerToken}` },
      })
    );
    expect(sellerResponse.status).toBe(403);
  });
});
