import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/auth.store';
import { useBranches } from '@/hooks/useBranches';
import { useMoney } from '@/hooks/useMoney';
import { useWhatsAppOrders } from '@/hooks/useWhatsAppOrders';
import { Dialog } from '@/components/dashboard/ui/Dialog';
import { Button } from '@/components/dashboard/ui/Button';
import { Alert } from '@/components/dashboard/ui/Alert';
import { EmptyState } from '@/components/dashboard/ui/EmptyState';
import { FormField, Select } from '@/components/dashboard/ui/Field';
import { Skeleton } from '@/components/dashboard/ui/Skeleton';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { SaleItemsEditor } from '@/features/sales/components/SaleItemsEditor';
import { isSaleDraftValid, saleDraftTotal } from '@/features/sales/saleDraft';
import { describeOperationError } from '@/utils/operationErrors';
import type { SaleDraftItem } from '@/types/sales';
import type { WhatsAppOrder } from '@/types/whatsapp';

interface ConvertWhatsAppModalProps {
  order: WhatsAppOrder;
  onClose: () => void;
}

export function ConvertWhatsAppModal({ order, onClose }: ConvertWhatsAppModalProps) {
  const navigate = useNavigate();
  const toast = useToast();
  const { format } = useMoney();
  const user = useAuthStore((state) => state.user);
  const branchesQuery = useBranches();
  const { convertToSale } = useWhatsAppOrders();

  const lockedBranchId = user?.branchId ?? '';
  const activeBranches = (branchesQuery.data ?? []).filter((branch) => branch.active);
  const [selectedBranchId, setSelectedBranchId] = useState(lockedBranchId);
  const [items, setItems] = useState<SaleDraftItem[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const total = saleDraftTotal(items);
  const validItems = isSaleDraftValid(items);

  const handleConvert = async () => {
    if (!selectedBranchId || !validItems || convertToSale.isPending) return;
    setSubmitError(null);

    try {
      const sale = await convertToSale.mutateAsync({
        id: order.id,
        payload: {
          branchId: selectedBranchId,
          items: items.map((item) => ({
            variantId: item.variantId,
            quantity: item.quantity,
          })),
        },
      });
      toast.success(
        'Pedido convertido en venta',
        `Se registró la venta #${sale.id.slice(0, 8)} y se descontó stock.`
      );
      onClose();
      navigate(`/sales/${sale.id}`, { state: { created: true } });
    } catch (error) {
      const message = describeOperationError(
        error,
        'No se pudo convertir el pedido en venta. Revisá el stock e intentá nuevamente.'
      );
      setSubmitError(message);
      toast.error('No se pudo convertir el pedido', message);
    }
  };

  return (
    <Dialog
      onClose={onClose}
      title="Convertir pedido a venta"
      description={`${order.customerName} · Total informado: ${format(order.total)}`}
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={convertToSale.isPending}>
            Cancelar
          </Button>
          <Button
            onClick={() => void handleConvert()}
            loading={convertToSale.isPending}
            disabled={!selectedBranchId || !validItems || convertToSale.isPending}
          >
            {convertToSale.isPending ? 'Convirtiendo...' : 'Convertir a venta'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium text-zinc-900">{order.customerName}</p>
            <p className="text-xs text-zinc-500">
              {order.customerPhone} · {new Date(order.createdAt).toLocaleString('es-BO')}
            </p>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-5 text-zinc-600">
            {order.message}
          </p>
        </div>

        {submitError && (
          <Alert variant="error" title="No se pudo convertir el pedido">
            {submitError}
          </Alert>
        )}

        {branchesQuery.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-full max-w-md" />
          </div>
        ) : branchesQuery.isError ? (
          <Alert
            variant="error"
            action={
              <Button variant="outline" size="sm" onClick={() => void branchesQuery.refetch()}>
                Reintentar
              </Button>
            }
          >
            No se pudieron cargar las sucursales.
          </Alert>
        ) : (
          <FormField
            label="Sucursal"
            htmlFor="whatsapp-convert-branch"
            required
            hint={
              lockedBranchId
                ? 'Tu usuario está asociado a esta sucursal; el stock se descontará de acá.'
                : 'Seleccioná la sucursal desde la que se registrará la venta.'
            }
            className="max-w-md"
          >
            <Select
              id="whatsapp-convert-branch"
              value={selectedBranchId}
              onChange={(event) => {
                setSelectedBranchId(event.target.value);
                setItems([]);
                setSubmitError(null);
              }}
              disabled={Boolean(lockedBranchId) || convertToSale.isPending}
              required
            >
              <option value="">Seleccionar sucursal</option>
              {activeBranches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name} ({branch.type})
                </option>
              ))}
              {lockedBranchId &&
                !activeBranches.some((branch) => branch.id === lockedBranchId) && (
                  <option value={lockedBranchId}>Sucursal asignada</option>
                )}
            </Select>
          </FormField>
        )}

        {!selectedBranchId ? (
          <EmptyState
            title="Elegí una sucursal para continuar"
            description="El catálogo disponible y el stock se cargan según la sucursal seleccionada."
            className="rounded-xl border border-dashed border-zinc-200"
          />
        ) : (
          <SaleItemsEditor
            key={selectedBranchId}
            branchId={selectedBranchId}
            items={items}
            onChange={(nextItems) => {
              setItems(nextItems);
              setSubmitError(null);
            }}
            disabled={convertToSale.isPending}
          />
        )}

        <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm">
          <span className="font-medium text-zinc-600">Total de la venta</span>
          <span className="text-lg font-semibold tabular-nums text-zinc-950">
            {format(total)}
          </span>
        </div>
      </div>
    </Dialog>
  );
}
