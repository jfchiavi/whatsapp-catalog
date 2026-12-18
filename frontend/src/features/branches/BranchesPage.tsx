import { useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Pencil, Plus, Power, Search, Store } from 'lucide-react';
import { useBranches, useDeleteBranch } from '@/hooks/useBranches';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Badge } from '@/components/dashboard/ui/Badge';
import { Alert } from '@/components/dashboard/ui/Alert';
import { Input } from '@/components/dashboard/ui/Field';
import { DataTable } from '@/components/dashboard/ui/DataTable';
import { ActionMenu, type ActionMenuItem } from '@/components/dashboard/ui/ActionMenu';
import { ConfirmDialog } from '@/components/dashboard/ui/Dialog';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { BranchFormModal } from './BranchFormModal';
import { describeOperationError } from '@/utils/operationErrors';
import type { Branch } from '@/types/stock';

type EditorState = { mode: 'create' } | { mode: 'edit'; branchId: string } | null;

export default function BranchesPage() {
  const toast = useToast();
  const branchesQuery = useBranches();
  const deleteBranch = useDeleteBranch();

  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState<EditorState>(null);
  const [branchToDeactivate, setBranchToDeactivate] = useState<Branch | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const branches = branchesQuery.data ?? [];
  const editingBranch =
    editor?.mode === 'edit'
      ? (branches.find((branch) => branch.id === editor.branchId) ?? null)
      : null;

  const normalizedSearch = search.trim().toLowerCase();
  const filteredBranches = branches.filter((branch) => {
    if (!normalizedSearch) return true;
    return (
      branch.name.toLowerCase().includes(normalizedSearch) ||
      (branch.address ?? '').toLowerCase().includes(normalizedSearch) ||
      (branch.hours ?? '').toLowerCase().includes(normalizedSearch)
    );
  });

  const handleDeactivate = async () => {
    if (!branchToDeactivate) return;
    setActionError(null);
    try {
      await deleteBranch.mutateAsync(branchToDeactivate.id);
      toast.success(
        'Sucursal desactivada',
        `${branchToDeactivate.name} ya no aparecerá como sucursal activa.`
      );
    } catch (error) {
      const message = describeOperationError(
        error,
        'No se pudo desactivar la sucursal.'
      );
      setActionError(message);
      toast.error('No se pudo desactivar la sucursal', message);
    } finally {
      setBranchToDeactivate(null);
    }
  };

  const columns: ColumnDef<Branch>[] = [
    {
      accessorKey: 'name',
      header: 'Sucursal',
      cell: ({ row }) => (
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-500">
            <Store size={17} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-medium text-zinc-900">{row.original.name}</p>
            <p className="truncate text-xs text-zinc-500">
              {row.original.address || 'Sin dirección cargada'}
            </p>
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'type',
      header: 'Tipo',
      cell: ({ row }) => (
        <Badge variant={row.original.type === 'physical' ? 'info' : 'purple'}>
          {row.original.type === 'physical' ? 'Física' : 'Virtual'}
        </Badge>
      ),
    },
    {
      accessorKey: 'hours',
      header: 'Horario',
      meta: { hideBelow: 'md' },
      cell: ({ row }) => (
        <span className="line-clamp-2 max-w-64 text-zinc-500">
          {row.original.hours || '—'}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Estado',
      cell: () => <Badge variant="success">Activa</Badge>,
    },
    {
      id: 'actions',
      header: '',
      meta: { align: 'right' },
      cell: ({ row }) => {
        const branch = row.original;
        const items: ActionMenuItem[] = [
          {
            id: 'edit',
            label: 'Editar sucursal',
            icon: Pencil,
            onClick: () => setEditor({ mode: 'edit', branchId: branch.id }),
          },
          {
            id: 'deactivate',
            label: 'Desactivar',
            icon: Power,
            variant: 'danger',
            onClick: () => setBranchToDeactivate(branch),
          },
        ];

        return (
          <div className="flex justify-end">
            <ActionMenu
              items={items}
              ariaLabel={`Acciones de ${branch.name}`}
            />
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sucursales"
        description="Administrá locales físicos y puntos de venta virtuales que operan sobre el stock."
        actions={
          <Button onClick={() => setEditor({ mode: 'create' })}>
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
            Nueva sucursal
          </Button>
        }
      />

      {actionError && (
        <Alert variant="error" title="No se pudo desactivar la sucursal">
          {actionError}
        </Alert>
      )}

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative min-w-64 flex-1 max-w-md">
            <span className="sr-only">Buscar sucursales</span>
            <Search
              size={16}
              strokeWidth={1.75}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por nombre, dirección u horario"
              className="pl-9"
            />
          </label>
          {search && (
            <Button variant="ghost" size="sm" onClick={() => setSearch('')}>
              Limpiar búsqueda
            </Button>
          )}
        </div>
      </Card>

      <DataTable
        ariaLabel="Listado de sucursales"
        columns={columns}
        data={filteredBranches}
        getRowId={(branch) => branch.id}
        isLoading={branchesQuery.isLoading}
        isFetching={branchesQuery.isFetching}
        error={
          branchesQuery.isError
            ? 'No se pudieron cargar las sucursales. Revisá la conexión e intentá nuevamente.'
            : undefined
        }
        onRetry={() => void branchesQuery.refetch()}
        emptyTitle={search ? 'No hay sucursales para esa búsqueda' : 'No hay sucursales activas'}
        emptyDescription={
          search
            ? 'Probá con otro nombre, dirección u horario.'
            : 'Creá la primera sucursal para empezar a operar stock y ventas.'
        }
        initialPageSize={15}
      />

      {editor?.mode === 'create' && (
        <BranchFormModal key="new-branch" onClose={() => setEditor(null)} />
      )}
      {editor?.mode === 'edit' && editingBranch && (
        <BranchFormModal
          key={editingBranch.id}
          branch={editingBranch}
          onClose={() => setEditor(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(branchToDeactivate)}
        onClose={() => setBranchToDeactivate(null)}
        onConfirm={() => void handleDeactivate()}
        title="Desactivar sucursal"
        description={`Se desactivará ${branchToDeactivate?.name ?? 'la sucursal'}. Solo es posible si no tiene stock, transferencias pendientes, pedidos abiertos ni usuarios activos asignados.`}
        confirmLabel="Desactivar sucursal"
        cancelLabel="Volver"
        loading={deleteBranch.isPending}
      />
    </div>
  );
}
