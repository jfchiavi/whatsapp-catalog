import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { AppError } from '@/lib/errors';
import { UPLOAD_FOLDERS, type UploadFolder } from './storage.types';

const SAFE_SEGMENT_REGEX = /^[a-zA-Z0-9_-]+$/;

export const buildStorageKey = (
  tenantId: string,
  folder: UploadFolder,
  extension: string
): string => {
  if (!SAFE_SEGMENT_REGEX.test(tenantId)) {
    throw new AppError('Invalid tenant for storage', 400, 'INVALID_TENANT_ID');
  }
  if (!UPLOAD_FOLDERS.includes(folder)) {
    throw new AppError('Invalid upload folder', 400, 'INVALID_UPLOAD_FOLDER');
  }
  const normalizedExtension = extension.replace(/^\./, '').trim().toLowerCase();
  if (!SAFE_SEGMENT_REGEX.test(normalizedExtension)) {
    throw new AppError('Invalid upload extension', 400, 'INVALID_UPLOAD_EXTENSION');
  }
  return `${tenantId}/${folder}/${randomUUID()}.${normalizedExtension}`;
};

export const resolveSafeUploadPath = (uploadDir: string, relativePath: string): string => {
  const root = path.resolve(uploadDir);
  const target = path.resolve(root, relativePath);
  const rootWithSeparator = root.endsWith(path.sep) ? root : `${root}${path.sep}`;
  if (!target.startsWith(rootWithSeparator)) {
    throw new AppError('Invalid upload path', 400, 'INVALID_UPLOAD_PATH');
  }
  return target;
};
