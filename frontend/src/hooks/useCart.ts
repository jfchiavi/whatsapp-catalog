import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  createCart, getCart, addToCart, updateCartItem, removeCartItem, setCartBranch,
  submitCartOrder, fetchOrders, fetchOrderById, createPosOrder, updateOrderFulfillment,
  cancelOrder, returnOrder, authorizeCreditDelivery, revokeCreditDelivery, recordOrderPayment, refundOrderPayment,
  updateWhatsappOrderItems, retryOrderBilling, type OrderFilters, type CreatePosOrderInput, type OrderFulfillmentStatus,
  type PaymentMethod,
} from '../services/cart.api';

export const useCart = (tenantId: string | null, sessionId: string | null) => {
  return useQuery({
    queryKey: ['cart', tenantId, sessionId],
    queryFn: async () => {
      if (!tenantId || !sessionId) return null;

      const storedCartId = localStorage.getItem(`cart-id-${tenantId}`) || '';
      if (storedCartId) {
        try {
          return await getCart(storedCartId, tenantId);
        } catch {
          // Carrito expirado o eliminado: limpiar el id y crear uno nuevo.
          localStorage.removeItem(`cart-id-${tenantId}`);
        }
      }

      const cart = await createCart(tenantId, sessionId);
      localStorage.setItem(`cart-id-${tenantId}`, cart.id);
      return cart;
    },
    enabled: !!tenantId && !!sessionId,
    staleTime: 30000,
  });
};

export const useAddToCart = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      cartId,
      tenantId,
      variantId,
      quantity,
    }: {
      cartId: string;
      tenantId: string;
      variantId: string;
      quantity: number;
    }) => addToCart(cartId, tenantId, variantId, quantity),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['cart', variables.tenantId],
      });
    },
  });
};

export const useUpdateCartItem = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      cartId,
      tenantId,
      itemId,
      quantity,
    }: {
      cartId: string;
      tenantId: string;
      itemId: string;
      quantity: number;
    }) => updateCartItem(cartId, tenantId, itemId, quantity),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['cart', variables.tenantId],
      });
    },
  });
};

export const useRemoveCartItem = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      cartId,
      tenantId,
      itemId,
    }: {
      cartId: string;
      tenantId: string;
      itemId: string;
    }) => removeCartItem(cartId, tenantId, itemId),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['cart', variables.tenantId],
      });
    },
  });
};

export const useSetCartBranch = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      cartId,
      tenantId,
      branchId,
    }: {
      cartId: string;
      tenantId: string;
      branchId: string;
    }) => setCartBranch(cartId, tenantId, branchId),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['cart', variables.tenantId],
      });
    },
  });
};

export const useSubmitCart = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      tenantId,
      cartId,
      customerName,
      customerPhone,
      customerNotes,
    }: {
      tenantId: string;
      cartId: string;
      customerName: string;
      customerPhone: string;
      customerNotes?: string;
    }) => submitCartOrder(tenantId, cartId, customerName, customerPhone, customerNotes),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['cart', variables.tenantId],
      });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });
};

export const useOrders = (tenantId: string, filters: OrderFilters = {}) => {
  return useQuery({
    queryKey: ['orders', tenantId, filters],
    queryFn: () => fetchOrders(tenantId, filters),
    enabled: !!tenantId,
  });
};

export const useOrder = (tenantId: string, orderId: string) => {
  return useQuery({
    queryKey: ['order', tenantId, orderId],
    queryFn: () => fetchOrderById(tenantId, orderId),
    enabled: !!tenantId && !!orderId,
  });
};

const invalidateOrderQueries = (queryClient: ReturnType<typeof useQueryClient>) => {
  ['orders', 'order', 'stock', 'stockHistory', 'reports', 'notifications', 'customers', 'customer-orders'].forEach((key) => {
    queryClient.invalidateQueries({ queryKey: [key] });
  });
};

export const useCreatePosOrder = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tenantId, payload }: { tenantId: string; payload: CreatePosOrderInput }) => createPosOrder(tenantId, payload),
    onSuccess: () => invalidateOrderQueries(queryClient),
  });
};

export const useUpdateOrderFulfillment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tenantId, orderId, fulfillmentStatus }: { tenantId: string; orderId: string; fulfillmentStatus: OrderFulfillmentStatus }) =>
      updateOrderFulfillment(tenantId, orderId, fulfillmentStatus),
    onSuccess: () => invalidateOrderQueries(queryClient),
  });
};

export const useCancelOrder = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tenantId, orderId }: { tenantId: string; orderId: string }) => cancelOrder(tenantId, orderId),
    onSuccess: () => invalidateOrderQueries(queryClient),
  });
};

export const useReturnOrder = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tenantId, orderId, items, note }: { tenantId: string; orderId: string; items: Array<{ variantId: string; quantity: number }>; note?: string }) =>
      returnOrder(tenantId, orderId, items, note),
    onSuccess: () => invalidateOrderQueries(queryClient),
  });
};

export const useAuthorizeCreditDelivery = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tenantId, orderId, note }: { tenantId: string; orderId: string; note: string }) =>
      authorizeCreditDelivery(tenantId, orderId, note),
    onSuccess: () => invalidateOrderQueries(queryClient),
  });
};

export const useRevokeCreditDelivery = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tenantId, orderId }: { tenantId: string; orderId: string }) => revokeCreditDelivery(tenantId, orderId),
    onSuccess: () => invalidateOrderQueries(queryClient),
  });
};

export const useRecordOrderPayment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tenantId, orderId, amount, method, reference, notes }: { tenantId: string; orderId: string; amount: number; method: PaymentMethod; reference?: string | null; notes?: string | null }) =>
      recordOrderPayment(tenantId, orderId, { amount, method, reference, notes }),
    onSuccess: () => invalidateOrderQueries(queryClient),
  });
};

export const useRefundOrderPayment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tenantId, orderId, paymentId, amount, notes }: { tenantId: string; orderId: string; paymentId: string; amount?: number; notes?: string | null }) =>
      refundOrderPayment(tenantId, orderId, paymentId, { amount, notes }),
    onSuccess: () => invalidateOrderQueries(queryClient),
  });
};

export const useUpdateWhatsappOrderItems = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tenantId, orderId, items }: { tenantId: string; orderId: string; items: Array<{ variantId: string; quantity: number; unitPrice?: number }> }) => updateWhatsappOrderItems(tenantId, orderId, items),
    onSuccess: () => invalidateOrderQueries(queryClient),
  });
};

export const useRetryOrderBilling = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ tenantId, orderId }: { tenantId: string; orderId: string }) => retryOrderBilling(tenantId, orderId),
    onSuccess: () => invalidateOrderQueries(queryClient),
  });
};
