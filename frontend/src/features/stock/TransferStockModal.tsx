import { useState } from 'react';
import { useCreateTransfer } from '../../hooks/useStock';
import type { StockByBranch, Branch } from '@/types/stock';
import { Dialog } from '@/components/dashboard/ui/Dialog';
import { Button } from '@/components/dashboard/ui/Button';
import { Alert } from '@/components/dashboard/ui/Alert';
import { FormField, Input, Select } from '@/components/dashboard/ui/Field';

export function TransferStockModal({
  item,
  fromBranchId,
  branches,
  onClose,
}: {
  item: StockByBranch;
  fromBranchId: string;
  branches: Branch[];
  onClose: () => void;
}) {
  const [toBranchId, setToBranchId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const createTransfer = useCreateTransfer();

  const attributes = Object.entries(item.variant.attributes)
    .map(([key, value]) => `${key}: ${value}`)
    .join(', ');
  const exceedsStock = quantity > item.quantity;

  const handleSubmit = () => {
    if (!toBranchId || quantity <= 0 || exceedsStock) return;
    createTransfer.mutate(
      {
        variantId: item.variantId,
        fromBranchId,
        toBranchId,
        quantity,
      },
      { onSuccess: () => onClose() }
    );
  };

  return (
    <Dialog
      onClose={onClose}
      title="Transferir stock"
      description={item.variant.product.name}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form="transfer-stock-form"
            loading={createTransfer.isPending}
            disabled={
              !toBranchId ||
              quantity <= 0 ||
              exceedsStock ||
              createTransfer.isPending
            }
          >
            {createTransfer.isPending ? 'Transfiriendo...' : 'Transferir'}
          </Button>
        </>
      }
    >
      <form
        id="transfer-stock-form"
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
          <dt className="text-zinc-500">Stock disponible</dt>
          <dd className="font-medium tabular-nums text-zinc-950">{item.quantity}</dd>
        </dl>

        <FormField label="Sucursal destino" htmlFor="transfer-stock-branch" required>
          <Select
            id="transfer-stock-branch"
            value={toBranchId}
            onChange={(event) => setToBranchId(event.target.value)}
            data-autofocus
            required
          >
            <option value="">Seleccionar destino</option>
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </Select>
        </FormField>

        <FormField
          label="Cantidad"
          htmlFor="transfer-stock-quantity"
          required
          error={exceedsStock ? 'No hay suficiente stock disponible.' : undefined}
        >
          <Input
            id="transfer-stock-quantity"
            type="number"
            min={1}
            max={item.quantity}
            value={quantity}
            onChange={(event) =>
              setQuantity(Number.parseInt(event.target.value, 10) || 1)
            }
            required
          />
        </FormField>

        {createTransfer.isError && (
          <Alert variant="error">
            Error al transferir. Verificá los datos e intentá de nuevo.
          </Alert>
        )}
      </form>
    </Dialog>
  );
}
