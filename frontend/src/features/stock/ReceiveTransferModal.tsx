import { useState } from 'react';
import { useReceiveTransfer } from '../../hooks/useStock';
import type { StockMovement } from '@/types/stock';
import { Dialog } from '@/components/dashboard/ui/Dialog';
import { Button } from '@/components/dashboard/ui/Button';
import { Alert } from '@/components/dashboard/ui/Alert';
import { FormField, Input } from '@/components/dashboard/ui/Field';

export function ReceiveTransferModal({
  movement,
  onClose,
}: {
  movement: StockMovement;
  onClose: () => void;
}) {
  const [receivedQuantity, setReceivedQuantity] = useState(movement.quantity);
  const receiveTransfer = useReceiveTransfer();
  const invalidQuantity =
    !Number.isInteger(receivedQuantity) ||
    receivedQuantity < 0 ||
    receivedQuantity > movement.quantity;

  const handleSubmit = () => {
    if (invalidQuantity) return;
    receiveTransfer.mutate(
      { movementId: movement.id, receivedQuantity },
      { onSuccess: () => onClose() }
    );
  };

  return (
    <Dialog
      onClose={onClose}
      title="Recibir transferencia"
      description={movement.variant.product.name}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form="receive-transfer-form"
            loading={receiveTransfer.isPending}
            disabled={receiveTransfer.isPending || invalidQuantity}
          >
            {receiveTransfer.isPending ? 'Recibiendo...' : 'Confirmar recepción'}
          </Button>
        </>
      }
    >
      <form
        id="receive-transfer-form"
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit();
        }}
        className="space-y-4"
      >
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm">
          <dt className="text-zinc-500">SKU</dt>
          <dd className="font-mono text-xs text-zinc-800">{movement.variant.sku}</dd>
          <dt className="text-zinc-500">Origen</dt>
          <dd className="text-zinc-800">{movement.fromBranch?.name ?? '—'}</dd>
          <dt className="text-zinc-500">Destino</dt>
          <dd className="text-zinc-800">{movement.toBranch?.name ?? '—'}</dd>
          <dt className="text-zinc-500">Cantidad enviada</dt>
          <dd className="font-medium tabular-nums text-zinc-950">{movement.quantity}</dd>
          <dt className="text-zinc-500">Solicitado por</dt>
          <dd className="text-zinc-800">{movement.user?.name ?? '—'}</dd>
        </dl>

        <FormField
          label="Cantidad recibida"
          htmlFor="receive-transfer-quantity"
          error={
            invalidQuantity
              ? `Ingresá una cantidad entera entre 0 y ${movement.quantity}.`
              : undefined
          }
          hint={
            !invalidQuantity && receivedQuantity !== movement.quantity
              ? `Recepción parcial: ${receivedQuantity} de ${movement.quantity}.`
              : undefined
          }
        >
          <Input
            id="receive-transfer-quantity"
            type="number"
            min={0}
            max={movement.quantity}
            value={receivedQuantity}
            onChange={(event) =>
              setReceivedQuantity(Number.parseInt(event.target.value, 10) || 0)
            }
            data-autofocus
          />
        </FormField>

        {receiveTransfer.isError && (
          <Alert variant="error">
            Error al recibir. Verificá los datos e intentá de nuevo.
          </Alert>
        )}
      </form>
    </Dialog>
  );
}
