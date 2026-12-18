import { useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Pencil, Plus, Power, Search, Users } from 'lucide-react';
import {
  useUsers,
  useDeleteUser,
  useUpdateUser,
} from '@/hooks/useUsers';
import { useBranches } from '@/hooks/useBranches';
import { useDebounce } from '@/hooks/useDebounce';
import type { UserRole } from '@/types/auth';
import type { UserData } from '@/services/users.api';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Badge, type BadgeVariant } from '@/components/dashboard/ui/Badge';
import { Alert } from '@/components/dashboard/ui/Alert';
import { Input, Select } from '@/components/dashboard/ui/Field';
import { DataTable } from '@/components/dashboard/ui/DataTable';
import { ActionMenu, type ActionMenuItem } from '@/components/dashboard/ui/ActionMenu';
import { ConfirmDialog } from '@/components/dashboard/ui/Dialog';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { UserEditorModal } from './UserEditorModal';
import { describeOperationError } from '@/utils/operationErrors';

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super admin',
  ADMIN: 'Administrador',
  BRANCH_MANAGER: 'Encargado',
  SELLER: 'Vendedor',
};

const ROLE_VARIANTS: Record<string, BadgeVariant> = {
  SUPER_ADMIN: 'purple',
  ADMIN: 'info',
  BRANCH_MANAGER: 'success',
  SELLER: 'neutral',
};

const ROLE_FILTERS: UserRole[] = ['ADMIN', 'BRANCH_MANAGER', 'SELLER'];

type EditorState = { mode: 'create' } | { mode: 'edit'; userId: string } | null;

export default function UsersPage() {
  const toast = useToast();
  const branchesQuery = useBranches();
  const branches = branchesQuery.data ?? [];

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [branchFilter, setBranchFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [editor, setEditor] = useState<EditorState>(null);
  const [userToDeactivate, setUserToDeactivate] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const debouncedSearch = useDebounce(search, 300);
  const usersQuery = useUsers({
    search: debouncedSearch.trim() || undefined,
    role: roleFilter || undefined,
    branchId: branchFilter || undefined,
    active: activeFilter === 'all' ? undefined : activeFilter === 'active',
  });
  const updateUser = useUpdateUser();
  const deleteUser = useDeleteUser();

  const users = usersQuery.data ?? [];
  const editingUser =
    editor?.mode === 'edit'
      ? (users.find((user) => user.id === editor.userId) ?? null)
      : null;

  const handleReactivate = async (user: UserData) => {
    setActionError(null);
    try {
      await updateUser.mutateAsync({ id: user.id, data: { active: true } });
      toast.success('Usuario reactivado', `${user.name} puede volver a iniciar sesión.`);
    } catch (error) {
      const message = describeOperationError(error, 'No se pudo reactivar el usuario.');
      setActionError(message);
      toast.error('No se pudo reactivar el usuario', message);
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!userToDeactivate) return;
    setActionError(null);
    try {
      await deleteUser.mutateAsync(userToDeactivate.id);
      toast.success(
        'Usuario desactivado',
        `${userToDeactivate.name} ya no puede iniciar sesión.`
      );
    } catch (error) {
      const message = describeOperationError(error, 'No se pudo desactivar el usuario.');
      setActionError(message);
      toast.error('No se pudo desactivar el usuario', message);
    } finally {
      setUserToDeactivate(null);
    }
  };

  const columns: ColumnDef<UserData>[] = [
    {
      accessorKey: 'name',
      header: 'Usuario',
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-zinc-900">{row.original.name}</p>
          <p className="truncate text-xs text-zinc-500 sm:hidden">{row.original.email}</p>
        </div>
      ),
    },
    {
      accessorKey: 'email',
      header: 'Email',
      meta: { hideBelow: 'sm' },
      cell: ({ row }) => <span className="text-zinc-500">{row.original.email}</span>,
    },
    {
      accessorKey: 'role',
      header: 'Rol',
      cell: ({ row }) => (
        <Badge variant={ROLE_VARIANTS[row.original.role] ?? 'neutral'}>
          {ROLE_LABELS[row.original.role] ?? row.original.role}
        </Badge>
      ),
    },
    {
      id: 'branch',
      accessorFn: (user) => user.branch?.name ?? '',
      header: 'Sucursal',
      meta: { hideBelow: 'md' },
      cell: ({ row }) => (
        <span className="text-zinc-600">{row.original.branch?.name ?? '—'}</span>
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
        const user = row.original;
        const rowBusy =
          (updateUser.isPending && updateUser.variables?.id === user.id) ||
          (deleteUser.isPending && deleteUser.variables === user.id);
        const items: ActionMenuItem[] = [
          {
            id: 'edit',
            label: 'Editar usuario',
            icon: Pencil,
            onClick: () => setEditor({ mode: 'edit', userId: user.id }),
          },
          user.active
            ? {
                id: 'deactivate',
                label: 'Desactivar acceso',
                icon: Power,
                variant: 'danger',
                disabled: rowBusy,
                onClick: () =>
                  setUserToDeactivate({ id: user.id, name: user.name }),
              }
            : {
                id: 'reactivate',
                label: 'Reactivar acceso',
                icon: Power,
                disabled: rowBusy,
                onClick: () => void handleReactivate(user),
              },
        ];

        return (
          <div className="flex justify-end">
            <ActionMenu
              items={items}
              loading={rowBusy}
              ariaLabel={`Acciones de ${user.name}`}
            />
          </div>
        );
      },
    },
  ];

  const hasFilters = Boolean(
    search || roleFilter || branchFilter || activeFilter !== 'all'
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Usuarios"
        description="Administrá accesos, roles y sucursales asignadas. Vendedores y encargados requieren sucursal activa."
        actions={
          <Button onClick={() => setEditor({ mode: 'create' })}>
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
            Crear usuario
          </Button>
        }
      />

      {actionError && (
        <Alert variant="error" title="No se pudo completar la acción">
          {actionError}
        </Alert>
      )}

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="relative lg:col-span-2">
            <span className="sr-only">Buscar usuarios</span>
            <Search
              size={16}
              strokeWidth={1.75}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por nombre o email"
              className="pl-9"
            />
          </label>

          <label>
            <span className="sr-only">Filtrar por rol</span>
            <Select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value as UserRole | '')}
            >
              <option value="">Todos los roles</option>
              {ROLE_FILTERS.map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </Select>
          </label>

          <label>
            <span className="sr-only">Filtrar por sucursal</span>
            <Select
              value={branchFilter}
              onChange={(event) => setBranchFilter(event.target.value)}
            >
              <option value="">Todas las sucursales</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </Select>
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
        </div>

        {hasFilters && (
          <div className="mt-3 flex justify-end border-t border-zinc-100 pt-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('');
                setRoleFilter('');
                setBranchFilter('');
                setActiveFilter('all');
              }}
            >
              Limpiar filtros
            </Button>
          </div>
        )}
      </Card>

      <DataTable
        ariaLabel="Listado de usuarios"
        columns={columns}
        data={users}
        getRowId={(user) => user.id}
        isLoading={usersQuery.isLoading}
        isFetching={usersQuery.isFetching}
        error={
          usersQuery.isError
            ? 'No se pudieron cargar los usuarios. Revisá la conexión e intentá nuevamente.'
            : undefined
        }
        onRetry={() => void usersQuery.refetch()}
        emptyState={
          <div className="px-4 py-12 text-center">
            <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-zinc-100 text-zinc-400">
              <Users size={20} strokeWidth={1.5} aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-semibold text-zinc-800">
              {hasFilters ? 'No encontramos usuarios con esos filtros' : 'Todavía no hay usuarios'}
            </p>
            <p className="mt-1 text-sm text-zinc-500">
              {hasFilters
                ? 'Probá ajustar la búsqueda, rol, sucursal o estado.'
                : 'Creá el primer usuario para que tu equipo pueda operar el backoffice.'}
            </p>
            {!hasFilters && (
              <Button className="mt-4" onClick={() => setEditor({ mode: 'create' })}>
                Crear usuario
              </Button>
            )}
          </div>
        }
        initialPageSize={15}
      />

      {editor?.mode === 'create' && (
        <UserEditorModal key="new-user" onClose={() => setEditor(null)} />
      )}
      {editor?.mode === 'edit' && editingUser && (
        <UserEditorModal
          key={editingUser.id}
          user={editingUser}
          onClose={() => setEditor(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(userToDeactivate)}
        onClose={() => setUserToDeactivate(null)}
        onConfirm={() => void handleConfirmDeactivate()}
        title="Desactivar usuario"
        description={`Se desactivará el acceso de ${userToDeactivate?.name ?? 'este usuario'}. No podrá iniciar sesión hasta que lo reactives.`}
        confirmLabel="Desactivar usuario"
        cancelLabel="Volver"
        loading={deleteUser.isPending}
      />
    </div>
  );
}
