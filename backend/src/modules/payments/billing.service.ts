import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import { logAction } from '@/modules/audit/audit.service';
import { BillingContext } from './payment-context';
import { registerBuiltinStrategies } from './builtin-strategies';
import { toOrderContext } from './order-context';
import type { EmitInvoiceResult } from './payment-types';

const billingOrderInclude = {
  tenant: { select: { active: true } },
  items: {
    include: {
      variant: {
        select: {
          codigoProductoSin: true,
          taxMetadata: true,
          product: { select: { name: true } },
        },
      },
    },
  },
} as const;

const logBillingFailure = async (tenantId: string, orderId: string, error: unknown): Promise<void> => {
  const message = error instanceof Error ? error.message : String(error);
  const code = error instanceof AppError ? error.code : 'UNKNOWN';
  console.error(`[billing] retry failed for order ${orderId} (${code}):`, message);
  await logAction({
    tenantId,
    action: 'BILLING_FAILED',
    entity: 'Order',
    entityId: orderId,
    changes: { code, error: message },
  }).catch(() => undefined);
};

/**
 * Reintenta la emisión del comprobante de una orden ya confirmada. La clave de
 * idempotencia es `order.id`, así que un reintento reconcilia una emisión
 * indeterminada en ARCA en lugar de emitir un comprobante duplicado.
 */
export const retryOrderBilling = async (
  tenantId: string,
  orderId: string,
  branchId?: string | null
): Promise<EmitInvoiceResult> => {
  const order = await prisma.order.findFirst({
    where: { id: orderId, tenantId, ...(branchId ? { branchId } : {}) },
    include: billingOrderInclude,
  });

  if (!order) {
    throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
  }

  if (!order.tenant.active) {
    throw new AppError('Tenant is inactive', 400, 'TENANT_INACTIVE');
  }

  if (order.paymentStatus !== 'PAID') {
    throw new AppError('Order is not paid yet', 400, 'BILLING_NOT_PAID');
  }

  if (order.billingInvoiceId) {
    throw new AppError('Order already has an invoice', 400, 'BILLING_ALREADY_EMITTED');
  }

  registerBuiltinStrategies();

  try {
    const invoice = await BillingContext.emitInvoice(tenantId, toOrderContext(order));

    if (!invoice) {
      throw new AppError('No billing provider is enabled for this tenant', 400, 'BILLING_NOT_CONFIGURED');
    }

    await prisma.order.update({
      where: { id: order.id },
      data: {
        billingInvoiceId: invoice.invoiceId,
        billingInvoiceUrl: invoice.invoiceUrl,
      },
    });

    return invoice;
  } catch (error) {
    await logBillingFailure(tenantId, order.id, error);
    throw error;
  }
};
