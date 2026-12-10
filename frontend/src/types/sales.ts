export type PaymentMethod = 'cash' | 'card' | 'transfer';


export interface SaleItem {
    productId: string;
    name: string;
    quantity: number;
    price: number;
    variant?: string;
}


export interface Sale {
    id: string;
    createdAt: string;
    branchId: string | null;
    userId: string | null;
    user?: { id: string; name: string; email?: string };
    branch?: { id: string; name: string };
    items: SaleItem[];
    currencyCode: string;
    subtotal: number;
    discount: number;
    total: number;
    paymentMethod: PaymentMethod;
    status: 'draft' | 'completed' | 'cancelled';
}

export type CreateSaleBody = {
  branchId?: string | null;
  items: Array<{
    variantId: string;
    quantity: number;
  }>;
};