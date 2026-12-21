import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { permissionMiddleware } from '@/middlewares/permission.middleware';
import { AppError, handleError } from '@/lib/errors';
import { UPLOAD_FOLDERS, type UploadFolder } from '@/modules/storage/storage.types';
import {
  MAX_UPLOAD_BYTES,
  isAllowedImageMimeType,
  processImageUpload,
} from '@/modules/storage/image-processing';
import { uploadImage } from '@/modules/storage/storage.service';

export const runtime = 'nodejs';

const folderSchema = z.enum(UPLOAD_FOLDERS);

const FOLDER_PERMISSION: Record<UploadFolder, string> = {
  products: 'products',
  branding: 'settings',
  sections: 'storefront',
};

const isFileLike = (value: FormDataEntryValue | null): value is File => {
  if (!value || typeof value !== 'object') return false;
  const file = value as File;
  return (
    typeof file.arrayBuffer === 'function' &&
    typeof file.size === 'number' &&
    typeof file.type === 'string'
  );
};

export async function POST(req: NextRequest) {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;

  if (!auth.tenantId) {
    return NextResponse.json(
      {
        success: false,
        error: { code: 'TENANT_REQUIRED', message: 'An authenticated tenant is required' },
      },
      { status: 403 }
    );
  }

  try {
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      throw new AppError('Expected multipart/form-data', 400, 'VALIDATION_ERROR');
    }

    const parsedFolder = folderSchema.safeParse(form.get('folder'));
    if (!parsedFolder.success) {
      throw new AppError(
        'Folder must be one of products, branding or sections',
        400,
        'VALIDATION_ERROR'
      );
    }
    const folder = parsedFolder.data;

    const permissionError = permissionMiddleware(auth.role, FOLDER_PERMISSION[folder]);
    if (permissionError) return permissionError;

    const file = form.get('file');
    if (!isFileLike(file)) {
      throw new AppError('file field is required', 400, 'UPLOAD_FILE_REQUIRED');
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new AppError('File exceeds the 5 MB limit', 413, 'UPLOAD_TOO_LARGE');
    }
    if (!isAllowedImageMimeType(file.type)) {
      throw new AppError(
        'Unsupported file type. Allowed: JPEG, PNG, WebP and SVG',
        400,
        'UPLOAD_UNSUPPORTED_TYPE'
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const processed = await processImageUpload({ buffer, mimeType: file.type });
    const uploaded = await uploadImage({
      tenantId: auth.tenantId,
      folder,
      buffer: processed.buffer,
      extension: processed.extension,
      mimeType: processed.mimeType,
    });

    return NextResponse.json(
      {
        success: true,
        data: { url: uploaded.url, provider: uploaded.provider },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleError(error);
  }
}
