import type { OrderContext } from './payment-types';

/** Orden con sus ítems y snapshot de variante, tal como la carga el webhook. */
export type WebhookOrder = {
  id: string;
  tenantId: string;
  status: string;
  gatewayStatus: string | null;
  totalSnapshot: number;
  currencyCode: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  customerNit: string | null;
  representativeId: string | null;
  items: Array<{
    skuSnapshot: string;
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
  customerName: order.customerName,
  customerPhone: order.customerPhone,
  customerEmail: order.customerEmail,
  customerNit: order.customerNit,
  lines: order.items.map((item) => ({
    sku: item.skuSnapshot,
    description: `${item.variant.product.name} (${item.skuSnapshot})`,
    quantity: item.quantity,
    unitPrice: item.unitPriceSnapshot,
    codigoProductoSin: item.variant.codigoProductoSin,
    taxMetadata: normalizeTaxMetadata(item.variant.taxMetadata),
  })),
});
