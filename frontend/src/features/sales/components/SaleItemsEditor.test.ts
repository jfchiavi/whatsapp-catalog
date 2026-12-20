import { describe, expect, it } from 'vitest';
import { isSaleDraftValid, saleDraftTotal } from '../saleDraft';
import type { SaleDraftItem } from '@/types/orders';

const baseItem: SaleDraftItem = {
  variantId: 'variant-1',
  productName: 'Producto',
  sku: 'SKU-1',
  unitPrice: 100,
  quantity: 2,
  availableStock: 3,
};

describe('SaleItemsEditor helpers', () => {
  it('validates quantities against stock and requires at least one item', () => {
    expect(isSaleDraftValid([])).toBe(false);
    expect(isSaleDraftValid([baseItem])).toBe(true);
    expect(isSaleDraftValid([{ ...baseItem, quantity: 0 }])).toBe(false);
    expect(isSaleDraftValid([{ ...baseItem, quantity: 1.5 }])).toBe(false);
    expect(isSaleDraftValid([{ ...baseItem, quantity: 4 }])).toBe(false);
    expect(isSaleDraftValid([{ ...baseItem, unitPrice: -1 }])).toBe(false);
    expect(isSaleDraftValid([{ ...baseItem, unitPrice: Number.NaN }])).toBe(false);
    expect(isSaleDraftValid([{ ...baseItem, unitPrice: 0 }])).toBe(true);
  });

  it('calculates the cart total from unit price and quantity', () => {
    expect(
      saleDraftTotal([
        baseItem,
        { ...baseItem, variantId: 'variant-2', unitPrice: 50, quantity: 1 },
      ])
    ).toBe(250);
  });
});
