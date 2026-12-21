import sharp from 'sharp';
import { AppError } from '@/lib/errors';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const RASTER_FORMATS: Record<string, string[]> = {
  'image/jpeg': ['jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
};

const ALLOWED_MIME_TYPES = new Set([
  ...Object.keys(RASTER_FORMATS),
  'image/svg+xml',
]);

const DANGEROUS_SVG_PATTERNS = [
  /<script\b/i,
  /<foreignObject\b/i,
  /<iframe\b/i,
  /<object\b/i,
  /<embed\b/i,
  /\son[a-z]+\s*=/i,
  /javascript:/i,
  /data:text\/html/i,
  /<!ENTITY\b/i,
  /<\?xml-stylesheet\b/i,
];

export interface ProcessedImage {
  buffer: Buffer;
  extension: string;
  mimeType: string;
}

export const normalizeImageMimeType = (rawMimeType: string): string =>
  rawMimeType.trim().toLowerCase() === 'image/jpg'
    ? 'image/jpeg'
    : rawMimeType.trim().toLowerCase();

export const isAllowedImageMimeType = (rawMimeType: string): boolean =>
  ALLOWED_MIME_TYPES.has(normalizeImageMimeType(rawMimeType));

const sanitizeSvgBuffer = (buffer: Buffer): Buffer => {
  const text = buffer.toString('utf8');
  if (!text.trim() || text.includes('\0') || !/<svg[\s>]/i.test(text)) {
    throw new AppError('Invalid SVG file', 400, 'UPLOAD_INVALID_IMAGE');
  }
  if (DANGEROUS_SVG_PATTERNS.some((pattern) => pattern.test(text))) {
    throw new AppError('SVG contains disallowed content', 400, 'UPLOAD_INVALID_IMAGE');
  }
  return Buffer.from(text, 'utf8');
};

const optimizeRasterImage = async (
  buffer: Buffer,
  mimeType: string
): Promise<ProcessedImage> => {
  try {
    const metadata = await sharp(buffer, { limitInputPixels: 40_000_000 }).metadata();
    const allowedFormats = RASTER_FORMATS[mimeType] ?? [];
    if (!metadata.format || !allowedFormats.includes(metadata.format)) {
      throw new AppError('Image content does not match its MIME type', 400, 'UPLOAD_INVALID_IMAGE');
    }

    const optimized = await sharp(buffer, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({
        width: 1600,
        height: 1600,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();

    return { buffer: optimized, extension: 'webp', mimeType: 'image/webp' };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('Invalid or unsupported image file', 400, 'UPLOAD_INVALID_IMAGE');
  }
};

export const processImageUpload = async (input: {
  buffer: Buffer;
  mimeType: string;
}): Promise<ProcessedImage> => {
  const mimeType = normalizeImageMimeType(input.mimeType);
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    throw new AppError(
      'Unsupported file type. Allowed: JPEG, PNG, WebP and SVG',
      400,
      'UPLOAD_UNSUPPORTED_TYPE'
    );
  }
  if (input.buffer.byteLength === 0) {
    throw new AppError('File is empty', 400, 'UPLOAD_FILE_REQUIRED');
  }
  if (input.buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new AppError('File exceeds the 5 MB limit', 413, 'UPLOAD_TOO_LARGE');
  }

  if (mimeType === 'image/svg+xml') {
    return {
      buffer: sanitizeSvgBuffer(input.buffer),
      extension: 'svg',
      mimeType,
    };
  }

  return optimizeRasterImage(input.buffer, mimeType);
};
