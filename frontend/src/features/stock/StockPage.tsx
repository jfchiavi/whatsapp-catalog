import { useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import {
  ArrowLeftRight,
  History,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { useBranches } from '@/hooks/useBranches';
import { useProducts } from '@/hooks/useProducts';
import {
  useStockByBranch,
  useStockByProduct,
  usePendingTransfers,
  useCancelTransfer,
} from '@/hooks/useStock';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Alert } from '@/components/dashboard/ui/Alert';
import { EmptyState } from '@/components/dashboard/ui/EmptyState';
import { Badge } from '@/components/dashboard/ui/Badge';
import { Input, Select } from '@/components/dashboard/ui/Field';
import { DataTable } from '@/components/dashboard/ui/DataTable';
import { ActionMenu, type ActionMenuItem } from '@/components/dashboard/ui/ActionMenu';
import { ConfirmDialog } from '@/components/dashboard/ui/Dialog';
import { StockBadge } from '@/components/dashboard/ui/StockBadge';
import { AdjustStockModal } from './AdjustStockModal';
import { TransferStockModal } from './TransferStockModal';
import { ReceiveTransferModal } from './ReceiveTransferModal';
import { StockHistoryModal } from './StockHistoryModal';
import { describeOperationError } from '@/utils/operationErrors';
import type { StockByBranch, StockMovement } from '@/types/stock';

type ActiveTab = 'stock' | 'product' | 'transfers';

export default function StockPage() {
  const user = useAuthStore((state) => state.user);
  const toast = useToast();
  const lockedBranchId = user?.branchId || '';

  const branchesQuery = useBranches();
  const productsQuery = useProducts();
  const branches = branchesQuery.data ?? [];
  const products = productsQuery.data ?? [];

  const [activeTab, setActiveTab] = useState<ActiveTab>('stock');
  const [selectedBranchId, setSelectedBranchId] = useState(lockedBranchId);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [stockSearch, setStockSearch] = useState('');
  const [transferSearch, setTransferSearch] = useState('');

  const stockQuery = useStockByBranch(selectedBranchId);
  const productStockQuery = useStockByProduct(selectedProductId);
  const transfersQuery = usePendingTransfers(lockedBranchId || undefined);
  const cancelTransfer = useCancelTransfer();

  const [actionError, setActionError] = useState<string | null>(null);
  const [adjustModal, setAdjustModal] = useState<{ item?: StockByBranch } | null>(null);
  const [transferModal, setTransferModal] = useState<{ item?: StockByBranch } | null>(null);
  const [receiveModal, setReceiveModal] = useState<{ movement?: StockMovement } | null>(null);
  const [historyModal, setHistoryModal] = useState<{ variantId?: string } | null>(null);
  const [transferToCancel, setTransferToCancel] = useState<{
    id: string;
    label: string;
  } | null>(null);

  const normalizedStockSearch = stockSearch.trim().toLowerCase();
  const filteredStock = (stockQuery.data ?? []).filter((item) => {
    if (!normalizedStockSearch) return true;
    return (
      item.variant.product.name.toLowerCase().includes(normalizedStockSearch) ||
      item.variant.sku.toLowerCase().includes(normalizedStockSearch)
    );
  });

  const normalizedTransferSearch = transferSearch.trim().toLowerCase();
  const filteredTransfers = (transfersQuery.data ?? []).filter((movement) => {
    if (!normalizedTransferSearch) return true;
    return (
      movement.variant.product.name.toLowerCase().includes(normalizedTransferSearch) ||
      movement.variant.sku.toLowerCase().includes(normalizedTransferSearch) ||
      (movement.fromBranch?.name ?? '').toLowerCase().includes(normalizedTransferSearch) ||
      (movement.toBranch?.name ?? '').toLowerCase().includes(normalizedTransferSearch) ||
      (movement.user?.name ?? '').toLowerCase().includes(normalizedTransferSearch)
    );
  });

  const handleConfirmCancel = async () => {
    if (!transferToCancel) return;
    setActionError(null);
    try {
      await cancelTransfer.mutateAsync(transferToCancel.id);
      toast.success(
        'Transferencia cancelada',
        'El stock transferido volvió a la sucursal de origen.'
      );
    } catch (error) {
      const message = describeOperationError(
        error,
        'No se pudo cancelar la transferencia.'
      );
      setActionError(message);
      toast.error('No se pudo cancelar la transferencia', message);
    } finally {
      setTransferToCancel(null);
    }
  };

  const stockColumns: ColumnDef<StockByBranch>[] = [
    {
      id: 'product',
      accessorFn: (item) => item.variant.product.name,
      header: 'Producto',
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-zinc-900">
            {row.original.variant.product.name}
          </p>
          {!row.original.variant.product.active && (
            <Badge variant="neutral" className="mt-1">
              Inactivo
            </Badge>
          )}
        </div>
      ),
    },
    {
      id: 'sku',
      accessorFn: (item) => item.variant.sku,
      header: 'SKU',
      meta: { hideBelow: 'sm' },
      cell: ({ row }) => (
        <span className="font-mono text-xs text-zinc-600">{row.original.variant.sku}</span>
      ),
    },
    {
      id: 'attributes',
      accessorFn: (item) =>
        Object.entries(item.variant.attributes ?? {})
          .map(([key, value]) => `${key}: ${String(value)}`)
          .join(', '),
      header: 'Atributos',
      meta: { hideBelow: 'lg' },
      cell: ({ row }) => {
        const attributes = Object.entries(row.original.variant.attributes ?? {});
        return (
          <span
            className="block max-w-64 truncate text-xs text-zinc-500"
            title={attributes.map(([key, value]) => `${key}: ${String(value)}`).join(', ')}
          >
            {attributes.length > 0
              ? attributes.map(([key, value]) => `${key}: ${String(value)}`).join(', ')
              : '—'}
          </span>
        );
      },
    },
    {
      accessorKey: 'quantity',
      header: 'Stock',
      meta: { align: 'right' },
      cell: ({ row }) => <StockBadge quantity={row.original.quantity} />,
    },
    {
      id: 'actions',
      header: '',
      meta: { align: 'right' },
      cell: ({ row }) => {
        const item = row.original;
        const items: ActionMenuItem[] = [
          {
            id: 'adjust',
            label: 'Ajustar stock',
            icon: SlidersHorizontal,
            onClick: () => setAdjustModal({ item }),
          },
          {
            id: 'transfer',
            label: 'Transferir',
            icon: ArrowLeftRight,
            onClick: () => setTransferModal({ item }),
          },
          {
            id: 'history',
            label: 'Ver historial',
            icon: History,
            onClick: () => setHistoryModal({ variantId: item.variantId }),
          },
        ];

        return (
          <div className="flex justify-end">
            <ActionMenu
              items={items}
              ariaLabel={`Acciones de stock de ${item.variant.product.name} ${item.variant.sku}`}
            />
          </div>
        );
      },
    },
  ];

  const productStockColumns: ColumnDef<StockByBranch>[] = [
    {
      id: 'product',
      accessorFn: (item) => item.variant.product.name,
      header: 'Producto',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-zinc-900">{row.original.variant.product.name}</p>
          <p className="font-mono text-xs text-zinc-500">{row.original.variant.sku}</p>
        </div>
      ),
    },
    {
      id: 'branch',
      accessorFn: (item) => item.branch?.name ?? item.branchId,
      header: 'Sucursal',
      cell: ({ row }) => (
        <span className="text-zinc-600">
          {row.original.branch?.name ?? row.original.branchId}
        </span>
      ),
    },
    {
      accessorKey: 'quantity',
      header: 'Stock',
      meta: { align: 'right' },
      cell: ({ row }) => <StockBadge quantity={row.original.quantity} />,
    },
  ];

  const transferColumns: ColumnDef<StockMovement>[] = [
    {
      accessorKey: 'createdAt',
      header: 'Fecha',
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-zinc-500">
          {new Date(row.original.createdAt).toLocaleDateString('es-BO')}
        </span>
      ),
    },
    {
      id: 'variant',
      accessorFn: (movement) => movement.variant.product.name,
      header: 'Variante',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-zinc-900">{row.original.variant.product.name}</p>
          <p className="font-mono text-xs text-zinc-500">{row.original.variant.sku}</p>
        </div>
      ),
    },
    {
      id: 'from',
      accessorFn: (movement) => movement.fromBranch?.name ?? '',
      header: 'Origen',
      meta: { hideBelow: 'sm' },
      cell: ({ row }) => row.original.fromBranch?.name ?? '—',
    },
    {
      id: 'to',
      accessorFn: (movement) => movement.toBranch?.name ?? '',
      header: 'Destino',
      meta: { hideBelow: 'sm' },
      cell: ({ row }) => row.original.toBranch?.name ?? '—',
    },
    {
      accessorKey: 'quantity',
      header: 'Cantidad',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">{row.original.quantity}</span>
      ),
    },
    {
      id: 'user',
      accessorFn: (movement) => movement.user?.name ?? '',
      header: 'Solicitado por',
      meta: { hideBelow: 'lg' },
      cell: ({ row }) => row.original.user?.name ?? '—',
    },
    {
      id: 'actions',
      header: '',
      meta: { align: 'right' },
      cell: ({ row }) => {
        const movement = row.original;
        const canReceive = !lockedBranchId || movement.toBranchId === lockedBranchId;
        const canCancel = !lockedBranchId || movement.fromBranchId === lockedBranchId;
        const cancelling =
          cancelTransfer.isPending && cancelTransfer.variables === movement.id;

        return (
          <div className="flex justify-end gap-1.5">
            {canReceive && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setReceiveModal({ movement })}
              >
                Recibir
              </Button>
            )}
            {canCancel && (
              <Button
                size="sm"
                variant="outline"
                loading={cancelling}
                disabled={cancelling}
                onClick={() =>
                  setTransferToCancel({
                    id: movement.id,
                    label: `${movement.variant.product.name} (${movement.variant.sku})`,
                  })
                }
                className="border-red-200 text-red-700 hover:border-red-300 hover:bg-red-50"
              >
                Cancelar
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  const tabs: Array<{ id: ActiveTab; label: string }> = [
    { id: 'stock', label: 'Stock por sucursal' },
    { id: 'product', label: 'Stock por producto' },
    { id: 'transfers', label: 'Transferencias' },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Stock"
        description="Consultá existencias por sucursal o producto, ajustá cantidades y gestioná transferencias."
      />

      {actionError && (
        <Alert variant="error" title="No se pudo completar la operación">
          {actionError}
        </Alert>
      )}

      <Card className="space-y-4 p-4">
        <div className="flex w-fit flex-wrap gap-1 rounded-lg bg-zinc-100 p-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={activeTab === tab.id}
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 ${
                activeTab === tab.id
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              {tab.label}
              {tab.id === 'transfers' && (transfersQuery.data?.length ?? 0) > 0 && (
                <Badge variant="warning" className="px-1.5 py-0">
                  {transfersQuery.data?.length}
                </Badge>
              )}
            </button>
          ))}
        </div>

        {activeTab === 'stock' && (
          <div className="grid gap-3 sm:grid-cols-[240px_minmax(0,1fr)]">
            <label className="space-y-1.5">
              <span className="block text-xs font-medium text-zinc-500">Sucursal</span>
              <Select
                value={selectedBranchId}
                onChange={(event) => setSelectedBranchId(event.target.value)}
                disabled={Boolean(lockedBranchId)}
              >
                <option value="">Seleccionar sucursal</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name} ({branch.type})
                  </option>
                ))}
                {lockedBranchId && !branches.some((branch) => branch.id === lockedBranchId) && (
                  <option value={lockedBranchId}>Sucursal asignada</option>
                )}
              </Select>
            </label>

            <label className="relative space-y-1.5">
              <span className="block text-xs font-medium text-zinc-500">
                Buscar por producto o SKU
              </span>
              <Search
                size={16}
                strokeWidth={1.75}
                className="pointer-events-none absolute left-3 top-[2.15rem] text-zinc-400"
                aria-hidden="true"
              />
              <Input
                value={stockSearch}
                onChange={(event) => setStockSearch(event.target.value)}
                placeholder="Nombre del producto o SKU"
                className="pl-9"
              />
            </label>
          </div>
        )}

        {activeTab === 'product' && (
          <div className="grid gap-3 sm:grid-cols-[minmax(0,360px)_1fr] sm:items-end">
            <label className="space-y-1.5">
              <span className="block text-xs font-medium text-zinc-500">Producto</span>
              <Select
                value={selectedProductId}
                onChange={(event) => setSelectedProductId(event.target.value)}
                disabled={productsQuery.isLoading}
              >
                <option value="">Seleccionar producto</option>
                {[...products]
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name}
                    </option>
                  ))}
              </Select>
            </label>
            <p className="text-xs leading-5 text-zinc-500">
              {lockedBranchId
                ? 'Se muestra el stock del producto seleccionado en tu sucursal asignada.'
                : 'Se muestra el stock del producto seleccionado en todas las sucursales activas.'}
            </p>
          </div>
        )}

        {activeTab === 'transfers' && (
          <label className="relative block max-w-md">
            <span className="sr-only">Buscar transferencias</span>
            <Search
              size={16}
              strokeWidth={1.75}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <Input
              value={transferSearch}
              onChange={(event) => setTransferSearch(event.target.value)}
              placeholder="Buscar por producto, SKU, sucursal o usuario"
              className="pl-9"
            />
          </label>
        )}

        {branchesQuery.isError && (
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
        )}
        {productsQuery.isError && activeTab === 'product' && (
          <Alert
            variant="error"
            action={
              <Button variant="outline" size="sm" onClick={() => void productsQuery.refetch()}>
                Reintentar
              </Button>
            }
          >
            No se pudieron cargar los productos.
          </Alert>
        )}
      </Card>

      {activeTab === 'stock' && (
        <>
          {!selectedBranchId ? (
            <Card>
              <EmptyState
                title="Seleccioná una sucursal para ver el stock"
                description="Elegí una sucursal activa para consultar sus existencias y operar ajustes o transferencias."
              />
            </Card>
          ) : (
            <DataTable
              ariaLabel="Stock por sucursal"
              columns={stockColumns}
              data={filteredStock}
              getRowId={(item) => item.id}
              isLoading={stockQuery.isLoading}
              isFetching={stockQuery.isFetching}
              error={
                stockQuery.isError
                  ? 'No se pudo cargar el stock de la sucursal.'
                  : undefined
              }
              onRetry={() => void stockQuery.refetch()}
              emptyTitle="No hay stock en esta sucursal"
              emptyDescription={
                stockSearch
                  ? 'Probá con otro nombre de producto o SKU.'
                  : 'Ajustá o transferí stock para comenzar a operar esta sucursal.'
              }
              initialPageSize={15}
            />
          )}
        </>
      )}

      {activeTab === 'product' && (
        <>
          {!selectedProductId ? (
            <Card>
              <EmptyState
                title="Elegí un producto para ver su stock"
                description="La vista muestra la cantidad disponible en cada sucursal activa."
              />
            </Card>
          ) : (
            <DataTable
              ariaLabel="Stock por producto"
              columns={productStockColumns}
              data={productStockQuery.data ?? []}
              getRowId={(item) => item.id}
              isLoading={productStockQuery.isLoading}
              isFetching={productStockQuery.isFetching}
              error={
                productStockQuery.isError
                  ? 'No se pudo cargar el stock del producto.'
                  : undefined
              }
              onRetry={() => void productStockQuery.refetch()}
              emptyTitle="Este producto no tiene stock registrado"
              emptyDescription="Cuando se cargue stock en alguna sucursal aparecerá acá."
              initialPageSize={15}
            />
          )}
        </>
      )}

      {activeTab === 'transfers' && (
        <DataTable
          ariaLabel="Transferencias pendientes"
          columns={transferColumns}
          data={filteredTransfers}
          getRowId={(movement) => movement.id}
          isLoading={transfersQuery.isLoading}
          isFetching={transfersQuery.isFetching}
          error={
            transfersQuery.isError
              ? 'No se pudieron cargar las transferencias pendientes.'
              : undefined
          }
          onRetry={() => void transfersQuery.refetch()}
          emptyTitle="No hay transferencias pendientes"
          emptyDescription={
            transferSearch
              ? 'Probá con otro producto, SKU, sucursal o usuario.'
              : 'Las transferencias creadas entre sucursales aparecerán acá hasta ser recibidas o canceladas.'
          }
          initialPageSize={15}
        />
      )}

      {adjustModal?.item && selectedBranchId && (
        <AdjustStockModal
          item={adjustModal.item}
          branchId={selectedBranchId}
          onClose={() => setAdjustModal(null)}
        />
      )}

      {transferModal?.item && selectedBranchId && (
        <TransferStockModal
          item={transferModal.item}
          fromBranchId={selectedBranchId}
          branches={branches.filter(
            (branch) => branch.id !== selectedBranchId && branch.active
          )}
          onClose={() => setTransferModal(null)}
        />
      )}

      {receiveModal?.movement && (
        <ReceiveTransferModal
          movement={receiveModal.movement}
          onClose={() => setReceiveModal(null)}
        />
      )}

      {historyModal?.variantId && (
        <StockHistoryModal
          variantId={historyModal.variantId}
          onClose={() => setHistoryModal(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(transferToCancel)}
        onClose={() => setTransferToCancel(null)}
        onConfirm={() => void handleConfirmCancel()}
        title="Cancelar transferencia"
        description={`Se cancelará la transferencia pendiente de ${transferToCancel?.label ?? 'esta variante'} y el stock volverá a la sucursal de origen.`}
        confirmLabel="Cancelar transferencia"
        cancelLabel="Volver"
        loading={cancelTransfer.isPending}
      />
    </div>
  );
}
