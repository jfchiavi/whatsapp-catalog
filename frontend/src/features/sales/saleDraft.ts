import type { SaleDraftItem } from '@/types/orders';

export function isSaleDraftValid(items: SaleDraftItem[]) {
  return (
    items.length > 0 &&
    items.every(
      (item) =>
        Number.isFinite(item.unitPrice) &&
        item.unitPrice >= 0 &&
        Number.isInteger(item.quantity) &&
        item.quantity >= 1 &&
        item.quantity <= item.availableStock
    )
  );
}

export function saleDraftTotal(items: SaleDraftItem[]) {
  return items.reduce((total, item) => total + item.unitPrice * item.quantity, 0);
}
