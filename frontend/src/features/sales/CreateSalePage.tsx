import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSales } from '@/hooks/useSales';
import { useBranches } from '@/hooks/useBranches';
import { useMoney } from '@/hooks/useMoney';
import { useAuthStore } from '@/store/auth.store';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Alert } from '@/components/dashboard/ui/Alert';
import { EmptyState } from '@/components/dashboard/ui/EmptyState';
import { FormField, Select } from '@/components/dashboard/ui/Field';
import { Skeleton } from '@/components/dashboard/ui/Skeleton';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { SaleItemsEditor } from './components/SaleItemsEditor';
import { isSaleDraftValid, saleDraftTotal } from './saleDraft';
import { describeOperationError } from '@/utils/operationErrors';
import type { SaleDraftItem } from '@/types/sales';

export default function CreateSalePage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { create } = useSales();
  const { format } = useMoney();
  const user = useAuthStore((state) => state.user);
  const branchesQuery = useBranches();

  const lockedBranchId = user?.branchId ?? '';
  const activeBranches = (branchesQuery.data ?? []).filter((branch) => branch.active);

  const [selectedBranchId, setSelectedBranchId] = useState(lockedBranchId);
  const [items, setItems] = useState<SaleDraftItem[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const total = saleDraftTotal(items);
  const validItems = isSaleDraftValid(items);

  const handleBranchChange = (branchId: string) => {
    setSelectedBranchId(branchId);
    setItems([]);
    setSubmitError(null);
  };

  const handleConfirmSale = async () => {
    if (!selectedBranchId || !validItems || create.isPending) return;
    setSubmitError(null);

    try {
      const sale = await create.mutateAsync({
        branchId: selectedBranchId,
        items: items.map((item) => ({
          variantId: item.variantId,
          quantity: item.quantity,
        })),
      });
      toast.success('Venta registrada', 'El stock se actualizó y el comprobante está disponible.');
      navigate(`/sales/${sale.id}`, { state: { created: true } });
    } catch (error) {
      const message = describeOperationError(
        error,
        'No se pudo registrar la venta. Revisá el stock e intentá nuevamente.'
      );
      setSubmitError(message);
      toast.error('No se pudo registrar la venta', message);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Nueva venta"
        description="Seleccioná la sucursal, agregá productos activos con stock y confirmá el comprobante."
        actions={
          <Button variant="outline" onClick={() => navigate('/sales')}>
            Volver a ventas
          </Button>
        }
      />

      <Card className="p-4">
        {branchesQuery.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-4 w-28" />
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
            htmlFor="sale-branch"
            required
            hint={
              lockedBranchId
                ? 'Tu usuario está asociado a esta sucursal; el stock se descontará de acá.'
                : 'Seleccioná la sucursal desde la que se registrará la venta.'
            }
            className="max-w-md"
          >
            <Select
              id="sale-branch"
              value={selectedBranchId}
              onChange={(event) => handleBranchChange(event.target.value)}
              disabled={Boolean(lockedBranchId) || create.isPending}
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
      </Card>

      {submitError && (
        <Alert variant="error" title="No se pudo registrar la venta">
          {submitError}
        </Alert>
      )}

      {!selectedBranchId ? (
        <Card>
          <EmptyState
            title="Elegí una sucursal para comenzar"
            description="El catálogo disponible y el stock se cargan según la sucursal seleccionada."
          />
        </Card>
      ) : (
        <SaleItemsEditor
          key={selectedBranchId}
          branchId={selectedBranchId}
          items={items}
          onChange={(nextItems) => {
            setItems(nextItems);
            setSubmitError(null);
          }}
          disabled={create.isPending}
        />
      )}

      <Card className="flex flex-wrap items-center justify-between gap-4 p-4">
        <div>
          <p className="text-xs font-medium text-zinc-500">Total de la venta</p>
          <p className="text-2xl font-semibold tabular-nums tracking-[-0.03em] text-zinc-950">
            {format(total)}
          </p>
          {items.length > 0 && !validItems && (
            <p className="mt-1 text-xs text-red-600">
              Corregí las cantidades del carrito antes de confirmar.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => navigate('/sales')}
            disabled={create.isPending}
          >
            Cancelar
          </Button>
          <Button
            onClick={() => void handleConfirmSale()}
            loading={create.isPending}
            disabled={!selectedBranchId || !validItems || create.isPending}
          >
            {create.isPending ? 'Registrando...' : 'Confirmar venta'}
          </Button>
        </div>
      </Card>
    </div>
  );
}
