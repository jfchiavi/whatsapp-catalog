import { useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Pencil, Percent, Plus, Power, Search, Trash2 } from 'lucide-react';
import {
  useDeleteDiscount,
  useDiscounts,
  useUpdateDiscount,
} from '@/hooks/useDiscounts';
import { useMoney } from '@/hooks/useMoney';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Badge } from '@/components/dashboard/ui/Badge';
import { Alert } from '@/components/dashboard/ui/Alert';
import { Input, Select } from '@/components/dashboard/ui/Field';
import { DataTable } from '@/components/dashboard/ui/DataTable';
import { ActionMenu, type ActionMenuItem } from '@/components/dashboard/ui/ActionMenu';
import { ConfirmDialog } from '@/components/dashboard/ui/Dialog';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { DiscountEditorModal } from './DiscountEditorModal';
import { describeOperationError } from '@/utils/operationErrors';
import type { DiscountData } from '@/services/discounts.api';

type EditorState =
  | { mode: 'create' }
  | { mode: 'edit'; discountId: string }
  | null;

function scopeLabel(discount: DiscountData) {
  if (discount.variant?.sku) return `Variante ${discount.variant.sku}`;
  if (discount.product?.name) return `Producto ${discount.product.name}`;
  return 'Todo el catálogo';
}

export default function DiscountsPage() {
  const toast = useToast();
  const { format } = useMoney();
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState<EditorState>(null);
  const [discountToDelete, setDiscountToDelete] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const discountsQuery = useDiscounts(
    activeFilter === 'all' ? undefined : activeFilter === 'active'
  );
  const updateDiscount = useUpdateDiscount();
  const deleteDiscount = useDeleteDiscount();

  const discounts = discountsQuery.data ?? [];
  const editingDiscount =
    editor?.mode === 'edit'
      ? (discounts.find((discount) => discount.id === editor.discountId) ?? null)
      : null;

  const normalizedSearch = search.trim().toLowerCase();
  const filteredDiscounts = discounts.filter((discount) => {
    if (!normalizedSearch) return true;
    return (
      discount.name.toLowerCase().includes(normalizedSearch) ||
      scopeLabel(discount).toLowerCase().includes(normalizedSearch)
    );
  });

  const handleToggleActive = async (discount: DiscountData) => {
    setActionError(null);
    try {
      await updateDiscount.mutateAsync({
        id: discount.id,
        data: { active: !discount.active },
      });
      toast.success(
        discount.active ? 'Descuento desactivado' : 'Descuento activado',
        `${discount.name} quedó ${discount.active ? 'inactivo' : 'activo'}.`
      );
    } catch (error) {
      const message = describeOperationError(
        error,
        'No se pudo cambiar el estado del descuento.'
      );
      setActionError(message);
      toast.error('No se pudo cambiar el estado', message);
    }
  };

  const handleConfirmDelete = async () => {
    if (!discountToDelete) return;
    setActionError(null);
    try {
      await deleteDiscount.mutateAsync(discountToDelete.id);
      toast.success('Descuento eliminado', `Se eliminó ${discountToDelete.name}.`);
    } catch (error) {
      const message = describeOperationError(error, 'No se pudo eliminar el descuento.');
      setActionError(message);
      toast.error('No se pudo eliminar el descuento', message);
    } finally {
      setDiscountToDelete(null);
    }
  };

  const columns: ColumnDef<DiscountData>[] = [
    {
      accessorKey: 'name',
      header: 'Nombre',
      cell: ({ row }) => (
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-500">
            <Percent size={16} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="font-medium text-zinc-900">{row.original.name}</span>
        </div>
      ),
    },
    {
      accessorKey: 'type',
      header: 'Tipo',
      cell: ({ row }) => (
        <span className="text-zinc-600">
          {row.original.type === 'PERCENTAGE' ? 'Porcentaje' : 'Monto fijo'}
        </span>
      ),
    },
    {
      accessorKey: 'value',
      header: 'Valor',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <span className="font-medium tabular-nums text-zinc-900">
          {row.original.type === 'PERCENTAGE'
            ? `${row.original.value}%`
            : format(row.original.value)}
        </span>
      ),
    },
    {
      id: 'scope',
      accessorFn: (discount) => scopeLabel(discount),
      header: 'Ámbito',
      meta: { hideBelow: 'sm' },
      cell: ({ row }) => (
        <span className="text-zinc-600">{scopeLabel(row.original)}</span>
      ),
    },
    {
      id: 'range',
      accessorFn: (discount) => discount.startDate,
      header: 'Vigencia',
      meta: { hideBelow: 'md' },
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-xs text-zinc-500">
          {new Date(row.original.startDate).toLocaleDateString('es-BO')} —{' '}
          {new Date(row.original.endDate).toLocaleDateString('es-BO')}
        </span>
      ),
    },
    {
      accessorKey: 'active',
      header: 'Estado',
      cell: ({ row }) => (
        <Badge variant={row.original.active ? 'success' : 'neutral'}>
          {row.original.active ? 'Activo' : 'Inactivo'}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: '',
      meta: { align: 'right' },
      cell: ({ row }) => {
        const discount = row.original;
        const rowBusy =
          updateDiscount.isPending &&
          updateDiscount.variables?.id === discount.id;
        const items: ActionMenuItem[] = [
          {
            id: 'edit',
            label: 'Editar descuento',
            icon: Pencil,
            onClick: () => setEditor({ mode: 'edit', discountId: discount.id }),
          },
          {
            id: 'toggle',
            label: discount.active ? 'Desactivar' : 'Activar',
            icon: Power,
            disabled: rowBusy,
            onClick: () => void handleToggleActive(discount),
          },
          {
            id: 'delete',
            label: 'Eliminar',
            icon: Trash2,
            variant: 'danger',
            disabled: rowBusy,
            onClick: () =>
              setDiscountToDelete({ id: discount.id, name: discount.name }),
          },
        ];

        return (
          <div className="flex justify-end">
            <ActionMenu
              items={items}
              loading={rowBusy}
              ariaLabel={`Acciones de ${discount.name}`}
            />
          </div>
        );
      },
    },
  ];

  const hasFilters = Boolean(search || activeFilter !== 'all');

  return (
    <div className="space-y-5">
      <PageHeader
        title="Descuentos"
        description="Creá descuentos por porcentaje o monto fijo, definí su ámbito y controlá su vigencia."
        actions={
          <Button onClick={() => setEditor({ mode: 'create' })}>
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
            Crear descuento
          </Button>
        }
      />

      {actionError && (
        <Alert variant="error" title="No se pudo completar la acción">
          {actionError}
        </Alert>
      )}

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px_auto]">
          <label className="relative">
            <span className="sr-only">Buscar descuentos</span>
            <Search
              size={16}
              strokeWidth={1.75}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por nombre o ámbito"
              className="pl-9"
            />
          </label>

          <label>
            <span className="sr-only">Filtrar por estado</span>
            <Select
              value={activeFilter}
              onChange={(event) =>
                setActiveFilter(event.target.value as 'all' | 'active' | 'inactive')
              }
            >
              <option value="all">Todos los estados</option>
              <option value="active">Solo activos</option>
              <option value="inactive">Solo inactivos</option>
            </Select>
          </label>

          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('');
                setActiveFilter('all');
              }}
            >
              Limpiar filtros
            </Button>
          )}
        </div>
      </Card>

      <DataTable
        ariaLabel="Listado de descuentos"
        columns={columns}
        data={filteredDiscounts}
        getRowId={(discount) => discount.id}
        isLoading={discountsQuery.isLoading}
        isFetching={discountsQuery.isFetching}
        error={
          discountsQuery.isError
            ? 'No se pudieron cargar los descuentos. Revisá la conexión e intentá nuevamente.'
            : undefined
        }
        onRetry={() => void discountsQuery.refetch()}
        emptyTitle={
          hasFilters ? 'No hay descuentos para los filtros elegidos' : 'No hay descuentos configurados'
        }
        emptyDescription={
          hasFilters
            ? 'Probá ajustar el estado o la búsqueda.'
            : 'Creá un descuento para aplicarlo en el carrito y checkout.'
        }
        initialPageSize={15}
      />

      {editor?.mode === 'create' && (
        <DiscountEditorModal key="new-discount" onClose={() => setEditor(null)} />
      )}
      {editor?.mode === 'edit' && editingDiscount && (
        <DiscountEditorModal
          key={editingDiscount.id}
          discount={editingDiscount}
          onClose={() => setEditor(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(discountToDelete)}
        onClose={() => setDiscountToDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Eliminar descuento"
        description={`Se eliminará el descuento ${discountToDelete?.name ?? ''}. Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar descuento"
        loading={deleteDiscount.isPending}
      />
    </div>
  );
}
