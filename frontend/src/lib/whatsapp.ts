import { formatMoney } from "@/utils/money";

interface CartItem {
  productName: string;
  variantSku: string;
  variantAttributes: Record<string, string>;
  unitPriceSnapshot: number;
  quantity: number;
}

interface TenantConfig {
  name: string;
  whatsappNumber: string | null;
  currencyCode?: string;
  locale?: string;
}

interface MoneyOptions {
  currencyCode?: string;
  locale?: string;
}

const buildMessage = (
  items: CartItem[],
  tenantName: string,
  money: MoneyOptions
) => {
  const text = items
    .map(
      (i) =>
        `📦 ${i.productName} (${Object.entries(i.variantAttributes).map(([k, v]) => `${k}: ${v}`).join(', ')})
SKU: ${i.variantSku}
Cantidad: ${i.quantity}
Subtotal: ${formatMoney(i.unitPriceSnapshot * i.quantity, money)}`
    )
    .join("\n\n");

  const total = items.reduce((a, i) => a + i.unitPriceSnapshot * i.quantity, 0);

  return `Hola! Quiero comprar de ${tenantName}:

${text}

Total: ${formatMoney(total, money)}`;
};

export const whatsappUrl = (items: CartItem[], tenantConfig?: TenantConfig) => {
  const message = buildMessage(
    items,
    tenantConfig?.name || "la tienda",
    {
      currencyCode: tenantConfig?.currencyCode ?? "BOB",
      locale: tenantConfig?.locale ?? "es-BO",
    }
  );

  const whatsappNumber = tenantConfig?.whatsappNumber || "5491112345678";
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
};

export const buildWhatsAppMessage = (
  items: CartItem[],
  tenantName?: string,
  money: MoneyOptions = {}
) => buildMessage(items, tenantName || "la tienda", money);
