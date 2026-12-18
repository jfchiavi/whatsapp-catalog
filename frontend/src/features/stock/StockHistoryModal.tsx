import { useStockHistory } from '../../hooks/useStock';
import { Dialog } from '@/components/dashboard/ui/Dialog';
import { Button } from '@/components/dashboard/ui/Button';
import { Badge, type BadgeVariant } from '@/components/dashboard/ui/Badge';

export function StockHistoryModal({
  variantId,
  onClose,
}: {
  variantId: string;
  onClose: () => void;
}) {
  const { data: history, isLoading } = useStockHistory(variantId);

  const statusBadge = (status: string) => {
    const variants: Record<string, BadgeVariant> = {
      PENDING: 'warning',
      COMPLETED: 'success',
      CANCELLED: 'danger',
    };
    return <Badge variant={variants[status] ?? 'neutral'}>{status}</Badge>;
  };

  const typeLabel = (type: string) => {
    const labels: Record<string, string> = {
      ADJUST: 'Ajuste',
      TRANSFER: 'Transferencia',
      SALE: 'Venta',
    };
    return labels[type] || type;
  };

  return (
    <Dialog
      onClose={onClose}
      title="Historial de movimientos"
      description="Ajustes, transferencias y ventas registradas para esta variante."
      size="xl"
      footer={
        <Button variant="outline" onClick={onClose}>
          Cerrar
        </Button>
      }
    >
      {isLoading ? (
        <div className="py-10 text-center text-sm text-zinc-500">Cargando historial...</div>
      ) : !history || history.length === 0 ? (
        <div className="py-10 text-center text-sm text-zinc-500">
          No hay movimientos registrados.
        </div>
      ) : (
        <div className="overflow-auto rounded-lg border border-zinc-200">
          <table className="min-w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                {[
                  'Fecha',
                  'Tipo',
                  'Estado',
                  'Origen',
                  'Destino',
                  'Cantidad',
                  'Recibida',
                  'Usuario',
                ].map((label) => (
                  <th
                    key={label}
                    scope="col"
                    className="sticky top-0 z-10 border-b border-zinc-200 bg-zinc-50/95 px-3 py-2.5 text-left text-xs font-medium text-zinc-500 backdrop-blur first:pl-4 last:pr-4"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {history.map((movement) => (
                <tr key={movement.id} className="transition-colors hover:bg-zinc-50/70">
                  <td className="whitespace-nowrap border-b border-zinc-100 px-3 py-2.5 text-xs text-zinc-500 first:pl-4">
                    {new Date(movement.createdAt).toLocaleDateString()}{' '}
                    {new Date(movement.createdAt).toLocaleTimeString()}
                  </td>
                  <td className="border-b border-zinc-100 px-3 py-2.5">
                    {typeLabel(movement.type)}
                  </td>
                  <td className="border-b border-zinc-100 px-3 py-2.5">
                    {statusBadge(movement.status)}
                  </td>
                  <td className="border-b border-zinc-100 px-3 py-2.5 text-zinc-500">
                    {movement.fromBranch?.name || '—'}
                  </td>
                  <td className="border-b border-zinc-100 px-3 py-2.5 text-zinc-500">
                    {movement.toBranch?.name || '—'}
                  </td>
                  <td className="border-b border-zinc-100 px-3 py-2.5 text-right tabular-nums">
                    {movement.quantity}
                  </td>
                  <td className="border-b border-zinc-100 px-3 py-2.5 text-right tabular-nums">
                    {movement.receivedQuantity ?? '—'}
                  </td>
                  <td className="border-b border-zinc-100 px-3 py-2.5 text-zinc-500 last:pr-4">
                    {movement.user?.name || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Dialog>
  );
}
