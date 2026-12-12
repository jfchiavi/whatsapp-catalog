import { NextRequest, NextResponse } from 'next/server';
import { handleError } from '@/lib/errors';
import { listMarketplaceProducts } from '@/modules/marketplace/marketplace.service';
import { marketplaceProductQuerySchema } from '@/validators/marketplace.schema';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const parsed = marketplaceProductQuerySchema.safeParse(
      Object.fromEntries(searchParams.entries())
    );

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid marketplace query parameters',
            details: parsed.error.flatten(),
          },
        },
        { status: 400 }
      );
    }

    const result = await listMarketplaceProducts(parsed.data);

    return NextResponse.json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  } catch (error) {
    return handleError(error);
  }
}
