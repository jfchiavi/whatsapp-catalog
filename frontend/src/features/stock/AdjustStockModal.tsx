import { useState } from 'react';
import { useAdjustStock } from '../../hooks/useStock';
import type { StockByBranch } from '@/types/stock';
import { Dialog } from '@/components/dashboard/ui/Dialog';
import { Button } from '@/components/dashboard/ui/Button';
import { Alert } from '@/components/dashboard/ui/Alert';
import { FormField, Input } from '@/components/dashboard/ui/Field';

export function AdjustStockModal({
  item,
  branchId,
  onClose,
}: {
  item: StockByBranch;
  branchId: string;
  onClose: () => void;
}) {
  const [quantity, setQuantity] = useState(0);
  const adjustStock = useAdjustStock();

  const attributes = Object.entries(item.variant.attributes)
    .map(([key, value]) => `${key}: ${value}`)
    .join(', ');
  const resultingStock = item.quantity + quantity;
  const invalidResult = resultingStock < 0;

  const handleSubmit = () => {
    if (quantity === 0 || invalidResult) return;
    adjustStock.mutate(
      { variantId: item.variantId, branchId, quantity },
      { onSuccess: () => onClose() }
    );
  };

  return (
    <Dialog
      onClose={onClose}
      title="Ajustar stock"
      description={item.variant.product.name}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form="adjust-stock-form"
            loading={adjustStock.isPending}
            disabled={quantity === 0 || invalidResult || adjustStock.isPending}
          >
            {adjustStock.isPending ? 'Ajustando...' : 'Ajustar stock'}
          </Button>
        </>
      }
    >
      <form
        id="adjust-stock-form"
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit();
        }}
        className="space-y-4"
      >
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm">
          <dt className="text-zinc-500">SKU</dt>
          <dd className="font-mono text-xs text-zinc-800">{item.variant.sku}</dd>
          <dt className="text-zinc-500">Atributos</dt>
          <dd className="text-zinc-800">{attributes || '—'}</dd>
          <dt className="text-zinc-500">Stock actual</dt>
          <dd className="font-medium tabular-nums text-zinc-950">{item.quantity}</dd>
        </dl>

        <FormField
          label="Cantidad"
          htmlFor="adjust-stock-quantity"
          hint="Usá un valor positivo para agregar o negativo para quitar."
          error={invalidResult ? 'El stock no puede quedar negativo.' : undefined}
        >
          <Input
            id="adjust-stock-quantity"
            type="number"
            value={quantity}
            onChange={(event) => setQuantity(Number.parseInt(event.target.value, 10) || 0)}
            data-autofocus
          />
        </FormField>

        {quantity !== 0 && !invalidResult && (
          <p className="text-sm text-zinc-600">
            Stock resultante:{' '}
            <span className="font-medium tabular-nums text-zinc-950">{resultingStock}</span>
          </p>
        )}

        {adjustStock.isError && (
          <Alert variant="error">
            Error al ajustar stock. Verificá los datos e intentá de nuevo.
          </Alert>
        )}
      </form>
    </Dialog>
  );
}
