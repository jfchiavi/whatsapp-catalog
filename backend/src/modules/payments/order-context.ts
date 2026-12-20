import type { OrderContext } from './payment-types';

export type WebhookOrder = {
  id: string;
  tenantId: string;
  totalSnapshot: number;
  currencyCode: string;
  customerName: string | null;
  customerPhone: string | null;
  customerEmail: string | null;
  customerNit: string | null;
  items: Array<{
    skuSnapshot: string;
    productNameSnapshot: string | null;
    quantity: number;
    unitPriceSnapshot: number;
    variant: {
      codigoProductoSin: string | null;
      taxMetadata: unknown;
      product: { name: string };
    };
  }>;
};

export const normalizeTaxMetadata = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

export const toOrderContext = (order: WebhookOrder): OrderContext => ({
  id: order.id,
  tenantId: order.tenantId,
  totalSnapshot: order.totalSnapshot,
  currencyCode: order.currencyCode,
  customerName: order.customerName ?? 'Cliente',
  customerPhone: order.customerPhone ?? '',
  customerEmail: order.customerEmail,
  customerNit: order.customerNit,
  lines: order.items.map((item) => ({
    sku: item.skuSnapshot,
    description: `${item.productNameSnapshot ?? item.variant.product.name} (${item.skuSnapshot})`,
    quantity: item.quantity,
    unitPrice: item.unitPriceSnapshot,
    codigoProductoSin: item.variant.codigoProductoSin,
    taxMetadata: normalizeTaxMetadata(item.variant.taxMetadata),
  })),
});
