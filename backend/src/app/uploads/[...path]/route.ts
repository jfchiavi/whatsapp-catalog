import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { getLocalStorageSettings } from '@/modules/storage/storage-config.service';
import { resolveSafeUploadPath } from '@/modules/storage/storage-utils';

export const runtime = 'nodejs';

const MIME_BY_EXTENSION: Record<string, string> = {
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
};

function notFound() {
  return NextResponse.json(
    { success: false, error: { code: 'NOT_FOUND', message: 'File not found' } },
    { status: 404 }
  );
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path: segments } = await params;
    if (!Array.isArray(segments) || segments.length === 0) return notFound();
    if (
      segments.some(
        (segment) =>
          !segment ||
          segment === '.' ||
          segment === '..' ||
          segment.includes('\\') ||
          segment.includes('\0')
      )
    ) {
      return notFound();
    }

    const relativeKey = segments.join('/');
    const { uploadDir } = getLocalStorageSettings();
    const target = resolveSafeUploadPath(uploadDir, relativeKey);
    const extension = path.extname(target).toLowerCase();
    const contentType = MIME_BY_EXTENSION[extension];
    if (!contentType) return notFound();

    const fileStat = await stat(target).catch(() => null);
    if (!fileStat || !fileStat.isFile()) return notFound();

    const data = await readFile(target);
    const headers: Record<string, string> = {
      'Content-Type': contentType,
      'Content-Length': String(data.byteLength),
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    };
    if (extension === '.svg') {
      headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
    }

    return new NextResponse(new Uint8Array(data), { status: 200, headers });
  } catch {
    return notFound();
  }
}
