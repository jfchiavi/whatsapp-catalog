import { NextRequest, NextResponse } from 'next/server';
import { handlePaymentWebhook, type WebhookRequest } from '@/modules/payments/payment-webhook.service';

const readRequest = async (req: NextRequest, body?: unknown): Promise<WebhookRequest> => {
  const query: Record<string, string | undefined> = {};
  req.nextUrl.searchParams.forEach((value, key) => {
    query[key] = value;
  });

  const headers: Record<string, string> = {};
  req.headers.forEach((value, key) => {
    headers[key] = value;
  });

  return { query, headers, body };
};

const readJsonBody = async (req: NextRequest): Promise<unknown> => {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
};

const respond = (outcome: Awaited<ReturnType<typeof handlePaymentWebhook>>) => {
  if (!outcome.accepted) {
    return NextResponse.json(
      { success: false, error: { code: outcome.code, message: outcome.message } },
      { status: outcome.status }
    );
  }

  void outcome.billingTask;

  return new NextResponse('OK', {
    status: 200,
    headers: { 'Content-Type': 'text/plain' },
  });
};

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ gateway: string }> }
) {
  const { gateway } = await params;
  const outcome = await handlePaymentWebhook(gateway, await readRequest(req));
  return respond(outcome);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ gateway: string }> }
) {
  const { gateway } = await params;
  const outcome = await handlePaymentWebhook(gateway, await readRequest(req, await readJsonBody(req)));
  return respond(outcome);
}
