import { api } from './api';
import { publicApi } from './publicApi';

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
    product: { id: string; name: string; imageUrl?: string };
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
  id: string; tenantId: string; sessionId: string; branchId: string | null; status: string;
  expiresAt: string; items: CartItemData[]; branch?: { id: string; name: string } | null; pricing?: CartPricing;
}
export interface OrderItemData {
  id: string; variantId: string; quantity: number; unitPriceSnapshot: number;
  skuSnapshot: string; productNameSnapshot?: string | null; attributesSnapshot: Record<string, string>;
  variant: { id: string; sku: string; product: { id: string; name: string; imageUrl?: string } };
}
export type PaymentMethod = 'CASH' | 'TRANSFER' | 'CARD' | 'QR_GATEWAY' | 'OTHER';
export type PaymentStatus = 'COMPLETED' | 'PENDING' | 'FAILED' | 'REFUNDED';
export interface PaymentData {
  id: string; tenantId: string; branchId: string; orderId: string; amount: number; currencyCode: string;
  method: PaymentMethod; status: PaymentStatus; reference?: string | null; gateway?: string | null;
  gatewayTransactionId?: string | null; notes?: string | null; paidAt?: string | null; createdAt: string;
  refundOfPaymentId?: string | null; createdByUser?: { id: string; name: string; email?: string } | null;
}
export type OrderChannel = 'WEB_CHECKOUT' | 'WHATSAPP' | 'POS_LOCAL';
export type OrderPaymentStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'REFUNDED';
export type OrderFulfillmentStatus = 'PENDING' | 'CONFIRMED' | 'PREPARING' | 'READY_FOR_PICKUP' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
export interface OrderData {
  id: string; tenantId: string; channel: OrderChannel; branchId: string; branch: { id: string; name: string };
  customerId?: string | null; customer?: { id: string; name: string; phone: string } | null;
  customerName?: string | null; customerPhone?: string | null; customerEmail?: string | null; customerNotes?: string | null;
  paymentStatus: OrderPaymentStatus; fulfillmentStatus: OrderFulfillmentStatus;
  paymentCollectionMode: 'PREPAID' | 'CASH_ON_DELIVERY'; allowCreditDelivery: boolean;
  creditDeliveryNote?: string | null; creditDeliveryAuthorizedAt?: string | null;
  totalSnapshot: number; currencyCode: string; whatsappMessage?: string | null; whatsappUrl?: string | null;
  billingInvoiceId?: string | null; billingInvoiceUrl?: string | null;
  finalizedAt?: string | null; deliveredAt?: string | null; cancelledAt?: string | null; createdAt: string;
  items: OrderItemData[]; payments: PaymentData[]; captured?: number; refunded?: number; netPaid?: number; balanceDue?: number;
}
export interface OrderFilters {
  branchId?: string; channel?: OrderChannel; paymentStatus?: OrderPaymentStatus;
  fulfillmentStatus?: OrderFulfillmentStatus; dateFrom?: string; dateTo?: string; customer?: string;
}
export interface PosPaymentInput { amount: number; method: PaymentMethod; reference?: string | null; notes?: string | null; }
export interface CreatePosOrderInput {
  branchId: string; customerName?: string; customerPhone?: string; customerEmail?: string | null;
  customerNotes?: string | null; items: Array<{ variantId: string; quantity: number }>; payments: PosPaymentInput[];
}
const tenantHeader = (tenantId: string) => ({ 'X-Tenant-ID': tenantId });
export const createCart = async (tenantId: string, sessionId: string): Promise<CartData> => (await publicApi.post('/carts', { sessionId }, { headers: tenantHeader(tenantId) })).data;
export const getCart = async (cartId: string, tenantId: string): Promise<CartData> => (await publicApi.get(`/carts/${cartId}`, { headers: tenantHeader(tenantId) })).data;
export const addToCart = async (cartId: string, tenantId: string, variantId: string, quantity: number): Promise<CartItemData> => (await publicApi.post(`/carts/${cartId}/items`, { variantId, quantity }, { headers: tenantHeader(tenantId) })).data;
export const updateCartItem = async (cartId: string, tenantId: string, itemId: string, quantity: number): Promise<CartItemData> => (await publicApi.patch(`/carts/${cartId}/items/${itemId}`, { quantity }, { headers: tenantHeader(tenantId) })).data;
export const removeCartItem = async (cartId: string, tenantId: string, itemId: string): Promise<void> => { await publicApi.delete(`/carts/${cartId}/items/${itemId}`, { headers: tenantHeader(tenantId) }); };
export const setCartBranch = async (cartId: string, tenantId: string, branchId: string): Promise<CartData> => (await publicApi.patch(`/carts/${cartId}/branch`, { branchId }, { headers: tenantHeader(tenantId) })).data;
export const submitCartOrder = async (tenantId: string, cartId: string, customerName: string, customerPhone: string, customerNotes?: string, paymentCollectionMode?: 'PREPAID'|'CASH_ON_DELIVERY'): Promise<OrderData> => (await publicApi.post('/orders', { cartId, customerName, customerPhone, customerNotes, paymentCollectionMode }, { headers: tenantHeader(tenantId) })).data;

export const fetchOrders = async (tenantId: string, filters: OrderFilters = {}): Promise<OrderData[]> => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => { if (value) params.append(key, String(value)); });
  const query = params.toString();
  return (await api.get(`/orders${query ? `?${query}` : ''}`, { headers: tenantHeader(tenantId) })).data;
};
export const fetchOrderById = async (tenantId: string, orderId: string): Promise<OrderData> => (await api.get(`/orders/${orderId}`, { headers: tenantHeader(tenantId) })).data;
export const createPosOrder = async (tenantId: string, payload: CreatePosOrderInput): Promise<OrderData> =>
  (await api.post('/orders/pos', payload, { headers: { ...tenantHeader(tenantId), 'Idempotency-Key': crypto.randomUUID() } })).data;
export const updateOrderFulfillment = async (tenantId: string, orderId: string, fulfillmentStatus: OrderFulfillmentStatus): Promise<OrderData> =>
  (await api.patch(`/orders/${orderId}/fulfillment`, { fulfillmentStatus }, { headers: tenantHeader(tenantId) })).data;
export const cancelOrder = async (tenantId: string, orderId: string): Promise<OrderData> =>
  (await api.post(`/orders/${orderId}/cancel`, {}, { headers: tenantHeader(tenantId) })).data;
export const returnOrder = async (tenantId: string, orderId: string, items: Array<{ variantId: string; quantity: number }>, note?: string): Promise<OrderData> =>
  (await api.post(`/orders/${orderId}/return`, { items, note }, { headers: tenantHeader(tenantId) })).data;
export const authorizeCreditDelivery = async (tenantId: string, orderId: string, note: string): Promise<OrderData> =>
  (await api.post(`/orders/${orderId}/credit-delivery`, { note }, { headers: tenantHeader(tenantId) })).data;
export const revokeCreditDelivery = async (tenantId: string, orderId: string): Promise<OrderData> =>
  (await api.delete(`/orders/${orderId}/credit-delivery`, { headers: tenantHeader(tenantId) })).data;
export const recordOrderPayment = async (tenantId: string, orderId: string, payload: { amount: number; method: PaymentMethod; reference?: string | null; notes?: string | null }) =>
  (await api.post(`/orders/${orderId}/payments`, { ...payload, idempotencyKey: crypto.randomUUID() }, { headers: tenantHeader(tenantId) })).data;
export const refundOrderPayment = async (tenantId: string, orderId: string, paymentId: string, payload: { amount?: number; notes?: string | null }) =>
  (await api.post(`/orders/${orderId}/payments/${paymentId}/refund`, { ...payload, idempotencyKey: crypto.randomUUID() }, { headers: tenantHeader(tenantId) })).data;
export const retryOrderBilling = async (tenantId: string, orderId: string): Promise<{ invoiceId: string; invoiceUrl: string | null }> =>
  (await api.post(`/orders/${orderId}/billing/retry`, {}, { headers: tenantHeader(tenantId) })).data;

export const updateWhatsappOrderItems = async (tenantId: string, orderId: string, items: Array<{ variantId: string; quantity: number; unitPrice?: number }>): Promise<OrderData> =>
  (await api.patch(`/orders/${orderId}/items`, { items }, { headers: tenantHeader(tenantId) })).data;
