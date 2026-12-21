import { z } from 'zod';

const MAX_IMAGE_URL_LENGTH = 2048;
const LOCAL_UPLOAD_PATH_REGEX = /^\/uploads\/[A-Za-z0-9][A-Za-z0-9/_-]*\.[A-Za-z0-9]+$/;

export const isValidImageUrl = (value: string): boolean => {
  if (!value || value.length > MAX_IMAGE_URL_LENGTH) return false;

  if (value.startsWith('/uploads/')) {
    if (
      value.includes('..') ||
      value.includes('//') ||
      value.includes('\\') ||
      value.includes('\0')
    ) {
      return false;
    }
    return LOCAL_UPLOAD_PATH_REGEX.test(value);
  }

  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

export const imageUrlSchema = z
  .string()
  .trim()
  .max(MAX_IMAGE_URL_LENGTH)
  .refine((value) => !value || isValidImageUrl(value), {
    message: 'Image URL must use HTTP/HTTPS or a valid /uploads path',
  })
  .transform((value) => value || null);
