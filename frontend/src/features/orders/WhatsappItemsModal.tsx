import { useState } from 'react';
import { useAuthStore } from '@/store/auth.store';
import { useStockByBranch } from '@/hooks/useStock';
import { useUpdateWhatsappOrderItems } from '@/hooks/useCart';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { Dialog } from '@/components/dashboard/ui/Dialog';
import { Button } from '@/components/dashboard/ui/Button';
import { Alert } from '@/components/dashboard/ui/Alert';
import { SaleItemsEditor } from '@/features/sales/components/SaleItemsEditor';
import { isSaleDraftValid } from '@/features/sales/saleDraft';
import type { SaleDraftItem } from '@/types/orders';
import type { OrderData } from '@/services/cart.api';
import { describeOperationError } from '@/utils/operationErrors';

export function WhatsappItemsModal({ order, onClose }: { order: OrderData; onClose: () => void }) {
  const stockQuery = useStockByBranch(order.branchId);
  if (stockQuery.isLoading) {
    return <Dialog onClose={onClose} title="Editar ítems del pedido" description="Cargando stock de la sucursal..."><p className="py-8 text-center text-sm text-zinc-500">Cargando stock...</p></Dialog>;
  }
  if (stockQuery.isError) {
    return <Dialog onClose={onClose} title="Editar ítems del pedido" description="No se pudo cargar el stock."><Alert variant="error">Cerrá y reintentá.</Alert></Dialog>;
  }
  return <WhatsappItemsForm order={order} stock={stockQuery.data ?? []} onClose={onClose} />;
}

function WhatsappItemsForm({ order, stock, onClose }: { order: OrderData; stock: NonNullable<ReturnType<typeof useStockByBranch>['data']>; onClose: () => void }) {
  const toast = useToast();
  const tenantId = useAuthStore((s) => s.user?.tenantId) ?? '';
  const updateItems = useUpdateWhatsappOrderItems();
  const [items, setItems] = useState<SaleDraftItem[]>(() =>
    order.items.map((item) => {
      const stockItem = stock.find((s) => s.variantId === item.variantId);
      return {
        variantId: item.variantId,
        productName: item.productNameSnapshot ?? item.variant.product.name,
        sku: item.skuSnapshot,
        unitPrice: item.unitPriceSnapshot,
        quantity: item.quantity,
        availableStock: Math.max(stockItem?.quantity ?? item.quantity, item.quantity),
      };
    })
  );
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!isSaleDraftValid(items)) return;
    setError(null);
    try {
      await updateItems.mutateAsync({
        tenantId,
        orderId: order.id,
        items: items.map((item) => ({ variantId: item.variantId, quantity: item.quantity, unitPrice: item.unitPrice })),
      });
      toast.success('Ítems actualizados', 'La reserva de stock y el total se recalcularon.');
      onClose();
    } catch (err) {
      const msg = describeOperationError(err, 'No se pudieron actualizar los ítems.');
      setError(msg);
      toast.error('No se pudieron actualizar los ítems', msg);
    }
  };

  return (
    <Dialog
      onClose={onClose}
      title="Editar ítems del pedido"
      description="Solo disponible mientras el pedido está pendiente y sin pagos completados."
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={updateItems.isPending}>Cancelar</Button>
          <Button onClick={() => void submit()} loading={updateItems.isPending} disabled={!isSaleDraftValid(items) || updateItems.isPending}>Guardar ítems</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Alert variant="error">{error}</Alert>}
        <SaleItemsEditor
          branchId={order.branchId}
          items={items}
          onChange={setItems}
          disabled={updateItems.isPending}
          allowPriceEdit
        />
      </div>
    </Dialog>
  );
}
