import { NextRequest, NextResponse } from 'next/server';
import { handleError } from '@/lib/errors';
import { listMarketplaceTenants } from '@/modules/marketplace/marketplace.service';
import { marketplaceTenantQuerySchema } from '@/validators/marketplace.schema';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const parsed = marketplaceTenantQuerySchema.safeParse(
      Object.fromEntries(searchParams.entries())
    );

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid marketplace tenant query parameters',
            details: parsed.error.flatten(),
          },
        },
        { status: 400 }
      );
    }

    const tenants = await listMarketplaceTenants(parsed.data);

    return NextResponse.json({
      success: true,
      data: tenants,
    });
  } catch (error) {
    return handleError(error);
  }
}
