import type { MarketplaceProduct } from '@/types/marketplace';

export function makeMarketplaceProduct(
  overrides: Partial<MarketplaceProduct> = {}
): MarketplaceProduct {
  return {
    id: 'product-1',
    tenantId: 'tenant-1',
    name: 'Yeso decorativo',
    imageUrl: null,
    batch: null,
    expirationDate: null,
    baseAttributes: { material: 'Lana', medida: 'Invierno' },
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    variants: [
      {
        id: 'variant-1',
        tenantId: 'tenant-1',
        productId: 'product-1',
        sku: 'SKU-1',
        imageUrl: null,
        price: 80,
        cost: 40,
        codigoProductoSin: null,
        taxMetadata: null,
        attributes: {},
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'variant-2',
        tenantId: 'tenant-1',
        productId: 'product-1',
        sku: 'SKU-2',
        imageUrl: null,
        price: 120,
        cost: 50,
        codigoProductoSin: null,
        taxMetadata: null,
        attributes: {},
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    tenant: {
      id: 'tenant-1',
      name: 'Athelnova',
      slug: 'athelnova',
      active: true,
      logoUrl: null,
      primaryColor: '#2b4bb5',
      currencyCode: null,
      locale: null,
      country: {
        code: 'BO',
        slug: 'bo',
        defaultCurrencyCode: 'BOB',
        locale: 'es-BO',
      },
    },
    ...overrides,
  };
}
