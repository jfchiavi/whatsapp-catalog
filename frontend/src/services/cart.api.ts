import { api } from './api';

export interface CartItemData {
  id: string;
  variantId: string;
  quantity: number;
  unitPriceSnapshot: number;
  variant: {
    id: string;
    sku: string;
    price: number;
    attributes: Record<string, string>;
    product: {
      id: string;
      name: string;
      imageUrl?: string;
    };
  };
}

export interface CartPricing {
  items: {
    variantId: string;
    quantity: number;
    unitPrice: number;
    discount: { id: string; name: string; type: string; value: number } | null;
    unitPriceAfterDiscount: number;
    lineTotal: number;
  }[];
  subtotal: number;
  discountTotal: number;
  total: number;
}

export interface CartData {
  id: string;
  tenantId: string;
  sessionId: string;
  branchId: string | null;
  status: string;
  expiresAt: string;
  items: CartItemData[];
  branch?: {
    id: string;
    name: string;
  } | null;
  pricing?: CartPricing;
}

export interface OrderItemData {
  id: string;
  variantId: string;
  quantity: number;
  unitPriceSnapshot: number;
  skuSnapshot: string;
  attributesSnapshot: Record<string, string>;
  variant: {
    id: string;
    sku: string;
    product: { name: string; imageUrl?: string };
  };
}

export interface OrderData {
  id: string;
  tenantId: string;
  branchId: string;
  customerName: string;
  customerPhone: string;
  customerNotes?: string;
  customerEmail?: string | null;
  customerNit?: string | null;
  status: string;
  currencyCode: string;
  totalSnapshot: number;
  whatsappMessage: string;
  whatsappUrl: string;
  gatewayTransactionId?: string | null;
  gatewayStatus?: string | null;
  billingInvoiceId?: string | null;
  billingInvoiceUrl?: string | null;
  createdAt: string;
  items: OrderItemData[];
  branch: { id: string; name: string };
  customer?: { id: string; name: string; phone: string } | null;
}

// El tenant siempre viaja como contexto validado en el header `X-Tenant-ID`;
// nunca se envía en el body ni en la query string.
const tenantHeader = (tenantId: string) => ({ 'X-Tenant-ID': tenantId });

export const createCart = async (tenantId: string, sessionId: string): Promise<CartData> => {
  const { data } = await api.post('/carts', { sessionId }, { headers: tenantHeader(tenantId) });
  return data;
};

export const getCart = async (cartId: string, tenantId: string): Promise<CartData> => {
  const { data } = await api.get(`/carts/${cartId}`, { headers: tenantHeader(tenantId) });
  return data;
};

export const addToCart = async (
  cartId: string,
  tenantId: string,
  variantId: string,
  quantity: number
): Promise<CartItemData> => {
  const { data } = await api.post(
    `/carts/${cartId}/items`,
    { variantId, quantity },
    { headers: tenantHeader(tenantId) }
  );
  return data;
};

export const updateCartItem = async (
  cartId: string,
  tenantId: string,
  itemId: string,
  quantity: number
): Promise<CartItemData> => {
  const { data } = await api.patch(
    `/carts/${cartId}/items/${itemId}`,
    { quantity },
    { headers: tenantHeader(tenantId) }
  );
  return data;
};

export const removeCartItem = async (
  cartId: string,
  tenantId: string,
  itemId: string
): Promise<void> => {
  await api.delete(`/carts/${cartId}/items/${itemId}`, { headers: tenantHeader(tenantId) });
};

export const setCartBranch = async (
  cartId: string,
  tenantId: string,
  branchId: string
): Promise<CartData> => {
  const { data } = await api.patch(
    `/carts/${cartId}/branch`,
    { branchId },
    { headers: tenantHeader(tenantId) }
  );
  return data;
};

export const submitCartOrder = async (
  tenantId: string,
  cartId: string,
  customerName: string,
  customerPhone: string,
  customerNotes?: string
): Promise<OrderData> => {
  const { data } = await api.post(
    '/orders',
    { cartId, customerName, customerPhone, customerNotes },
    { headers: tenantHeader(tenantId) }
  );
  return data;
};

export interface OrderFilters {
  branchId?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  customer?: string;
}

export const fetchOrders = async (
  tenantId: string,
  filters: OrderFilters = {}
): Promise<OrderData[]> => {
  const params = new URLSearchParams();
  if (filters.branchId) params.append('branchId', filters.branchId);
  if (filters.status) params.append('status', filters.status);
  if (filters.dateFrom) params.append('dateFrom', filters.dateFrom);
  if (filters.dateTo) params.append('dateTo', filters.dateTo);
  if (filters.customer) params.append('customer', filters.customer);
  const query = params.toString();
  const { data } = await api.get(`/orders${query ? `?${query}` : ''}`, {
    headers: tenantHeader(tenantId),
  });
  return data;
};

export const fetchOrderById = async (
  tenantId: string,
  orderId: string
): Promise<OrderData> => {
  const { data } = await api.get(`/orders/${orderId}`, { headers: tenantHeader(tenantId) });
  return data;
};

export const updateOrderStatus = async (
  tenantId: string,
  orderId: string,
  status: string
): Promise<OrderData> => {
  const { data } = await api.patch(
    `/orders/${orderId}/status`,
    { status },
    { headers: tenantHeader(tenantId) }
  );
  return data;
};

export const retryOrderBilling = async (
  tenantId: string,
  orderId: string
): Promise<{ invoiceId: string; invoiceUrl: string | null }> => {
  const { data } = await api.post(
    `/orders/${orderId}/billing/retry`,
    {},
    { headers: tenantHeader(tenantId) }
  );
  return data;
};

export const confirmOrder = async (
  tenantId: string,
  orderId: string
): Promise<{ id: string }> => {
  const { data } = await api.post(
    `/orders/${orderId}/confirm`,
    {},
    { headers: tenantHeader(tenantId) }
  );
  return data;
};
