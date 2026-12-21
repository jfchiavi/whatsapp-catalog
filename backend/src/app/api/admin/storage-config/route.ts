import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isPlatformAdmin } from '@/lib/auth';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { handleError } from '@/lib/errors';
import {
  assertStorageDriverConfigured,
  getStorageConfig,
  setStoredStorageDriver,
} from '@/modules/storage/storage-config.service';

const updateStorageConfigSchema = z
  .object({
    driver: z.enum(['local', 'cdn']),
  })
  .strict();

const requirePlatformAdmin = (req: NextRequest) => {
  const auth = authMiddleware(req);
  if (auth instanceof NextResponse) return auth;
  if (!isPlatformAdmin(auth)) {
    return NextResponse.json(
      { success: false, error: { code: 'FORBIDDEN', message: 'Platform admin access required' } },
      { status: 403 }
    );
  }
  return auth;
};

export async function GET(req: NextRequest) {
  const auth = requirePlatformAdmin(req);
  if (auth instanceof NextResponse) return auth;

  try {
    const config = await getStorageConfig();
    return NextResponse.json({ success: true, data: config });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(req: NextRequest) {
  const auth = requirePlatformAdmin(req);
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await req.json().catch(() => null);
    const parsed = updateStorageConfigSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'driver must be local or cdn',
            details: parsed.error.flatten(),
          },
        },
        { status: 400 }
      );
    }

    await assertStorageDriverConfigured(parsed.data.driver);
    await setStoredStorageDriver(parsed.data.driver, auth.userId);
    const config = await getStorageConfig();
    return NextResponse.json({ success: true, data: config });
  } catch (error) {
    return handleError(error);
  }
}
