export interface SaleItemProduct {
  id: string;
  name: string;
  imageUrl?: string | null;
}

export interface SaleItemVariant {
  id: string;
  sku: string;
  product: SaleItemProduct;
}

export interface SaleItem {
  id: string;
  saleId: string;
  variantId: string;
  quantity: number;
  price: number;
  tenantId: string;
  variant?: SaleItemVariant | null;
}

export interface Sale {
  id: string;
  tenantId: string;
  createdAt: string;
  branchId: string | null;
  userId: string | null;
  user?: { id: string; name: string; email?: string; role?: string } | null;
  branch?: { id: string; name: string } | null;
  items: SaleItem[];
  currencyCode: string;
  total: number;
}

export type CreateSaleBody = {
  branchId?: string | null;
  items: Array<{
    variantId: string;
    quantity: number;
  }>;
};

export interface SaleDraftItem {
  variantId: string;
  productName: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  availableStock: number;
}
