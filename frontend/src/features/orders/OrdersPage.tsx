import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import {
  CheckCircle2,
  Eye,
  MessageCircle,
  PhoneCall,
  Search,
  XCircle,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { useBranches } from '@/hooks/useBranches';
import { useDebounce } from '@/hooks/useDebounce';
import { useMoney } from '@/hooks/useMoney';
import { useOrders, useUpdateOrderStatus, useConfirmOrder } from '@/hooks/useCart';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { DataTable } from '@/components/dashboard/ui/DataTable';
import { Badge } from '@/components/dashboard/ui/Badge';
import { Button } from '@/components/dashboard/ui/Button';
import { Alert } from '@/components/dashboard/ui/Alert';
import { Select, Input } from '@/components/dashboard/ui/Field';
import { ConfirmDialog } from '@/components/dashboard/ui/Dialog';
import { ActionMenu, type ActionMenuItem } from '@/components/dashboard/ui/ActionMenu';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { orderStatusLabel, orderStatusVariant } from '@/utils/orderStatus';
import { describeOperationError } from '@/utils/operationErrors';
import type { OrderData } from '@/services/cart.api';

type PendingAction = { kind: 'cancel' | 'complete'; order: OrderData };

export default function OrdersPage() {
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const toast = useToast();
  const { format } = useMoney();
  const tenantId = user?.tenantId ?? '';
  const branchesQuery = useBranches();
  const branches = (branchesQuery.data ?? []).filter((branch) => branch.active);
  const lockedBranchId = user?.branchId ?? '';

  const [status, setStatus] = useState('');
  const [branchId, setBranchId] = useState(lockedBranchId);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [customer, setCustomer] = useState('');
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const debouncedCustomer = useDebounce(customer, 300);

  const ordersQuery = useOrders(tenantId, {
    branchId: lockedBranchId || branchId || undefined,
    status: status || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    customer: debouncedCustomer.trim() || undefined,
  });
  const updateStatus = useUpdateOrderStatus();
  const confirmOrderMutation = useConfirmOrder();

  const updateOrderStatus = (order: OrderData, nextStatus: string) => {
    updateStatus.mutate(
      { tenantId, orderId: order.id, status: nextStatus },
      {
        onSuccess: () => {
          toast.success(
            'Pedido actualizado',
            `El pedido #${order.id.slice(0, 8)} quedó ${orderStatusLabel(nextStatus).toLowerCase()}.`
          );
        },
        onError: (error) => {
          toast.error(
            'No se pudo actualizar el pedido',
            describeOperationError(error, 'Intentá nuevamente.')
          );
        },
      }
    );
  };

  const confirmAction = () => {
    if (!pendingAction) return;
    const { kind, order } = pendingAction;

    if (kind === 'cancel') {
      updateStatus.mutate(
        { tenantId, orderId: order.id, status: 'cancelled' },
        {
          onSuccess: () => {
            toast.success('Pedido cancelado', `El pedido #${order.id.slice(0, 8)} fue cancelado.`);
          },
          onError: (error) => {
            toast.error(
              'No se pudo cancelar el pedido',
              describeOperationError(error, 'Intentá nuevamente.')
            );
          },
          onSettled: () => setPendingAction(null),
        }
      );
      return;
    }

    confirmOrderMutation.mutate(
      { tenantId, orderId: order.id },
      {
        onSuccess: (sale) => {
          toast.success(
            'Venta creada',
            `Se registró la venta #${sale.id.slice(0, 8)} y se descontó stock.`
          );
        },
        onError: (error) => {
          toast.error(
            'No se pudo completar la venta',
            describeOperationError(error, 'Revisá el stock e intentá nuevamente.')
          );
        },
        onSettled: () => setPendingAction(null),
      }
    );
  };

  const columns: ColumnDef<OrderData>[] = [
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
      accessorKey: 'customerName',
      header: 'Cliente',
      cell: ({ row }) => (
        <Link
          to={`/orders/${row.original.id}`}
          className="font-medium text-zinc-900 underline-offset-4 transition hover:text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
        >
          {row.original.customerName}
        </Link>
      ),
    },
    {
      accessorKey: 'customerPhone',
      header: 'Teléfono',
      meta: { hideBelow: 'md' },
      cell: ({ row }) => (
        <span className="tabular-nums text-zinc-500">{row.original.customerPhone}</span>
      ),
    },
    {
      id: 'branch',
      accessorFn: (order) => order.branch.name,
      header: 'Sucursal',
      meta: { hideBelow: 'lg' },
      cell: ({ row }) => <span className="text-zinc-600">{row.original.branch.name}</span>,
    },
    {
      accessorKey: 'totalSnapshot',
      header: 'Total',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <span className="font-medium text-zinc-900">
          {format(row.original.totalSnapshot, { currencyCode: row.original.currencyCode })}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Estado',
      cell: ({ row }) => (
        <Badge variant={orderStatusVariant(row.original.status)}>
          {orderStatusLabel(row.original.status)}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: '',
      meta: { align: 'right' },
      cell: ({ row }) => {
        const order = row.original;
        const rowBusy =
          (updateStatus.isPending && updateStatus.variables?.orderId === order.id) ||
          (confirmOrderMutation.isPending &&
            confirmOrderMutation.variables?.orderId === order.id);

        const items: ActionMenuItem[] = [
          {
            id: 'view',
            label: 'Ver detalle',
            icon: Eye,
            onClick: () => navigate(`/orders/${order.id}`),
          },
        ];

        if (order.status === 'pending') {
          items.push({
            id: 'contacted',
            label: 'Marcar contactado',
            icon: PhoneCall,
            disabled: rowBusy,
            onClick: () => updateOrderStatus(order, 'contacted'),
          });
        }

        if (order.status === 'contacted') {
          items.push({
            id: 'confirmed',
            label: 'Confirmar pedido',
            icon: CheckCircle2,
            disabled: rowBusy,
            onClick: () => updateOrderStatus(order, 'confirmed'),
          });
        }

        if (order.status === 'confirmed') {
          items.push({
            id: 'complete',
            label: 'Completar venta',
            icon: CheckCircle2,
            disabled: rowBusy,
            onClick: () => setPendingAction({ kind: 'complete', order }),
          });
        }

        if (['pending', 'contacted', 'confirmed'].includes(order.status)) {
          items.push({
            id: 'cancel',
            label: 'Cancelar pedido',
            icon: XCircle,
            variant: 'danger',
            disabled: rowBusy,
            onClick: () => setPendingAction({ kind: 'cancel', order }),
          });
        }

        if (order.whatsappUrl) {
          items.push({
            id: 'whatsapp',
            label: 'Abrir WhatsApp',
            icon: MessageCircle,
            onClick: () => window.open(order.whatsappUrl, '_blank', 'noopener,noreferrer'),
          });
        }

        return (
          <div className="flex justify-end">
            <ActionMenu
              items={items}
              loading={rowBusy}
              ariaLabel={`Acciones del pedido de ${order.customerName}`}
            />
          </div>
        );
      },
    },
  ];

  if (!tenantId) {
    return (
      <Alert variant="warning" title="Sesión sin tenant activo">
        Iniciá sesión con un usuario de una tienda para administrar pedidos.
      </Alert>
    );
  }

  const hasFilters = Boolean(
    status || (!lockedBranchId && branchId) || dateFrom || dateTo || customer
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pedidos"
        description="Gestioná pedidos, contactá clientes y completá la venta descontando stock."
        actions={
          <Button variant="outline" onClick={() => navigate('/sales/new')}>
            Nueva venta
          </Button>
        }
      />

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="relative lg:col-span-2">
            <span className="sr-only">Buscar cliente</span>
            <Search
              size={16}
              strokeWidth={1.75}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <Input
              value={customer}
              onChange={(event) => setCustomer(event.target.value)}
              placeholder="Buscar por cliente o teléfono"
              className="pl-9"
            />
          </label>

          <label>
            <span className="sr-only">Filtrar por estado</span>
            <Select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">Todos los estados</option>
              {Object.entries(ORDER_STATUS_OPTIONS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </label>

          <label>
            <span className="sr-only">Filtrar por sucursal</span>
            <Select
              value={lockedBranchId || branchId}
              onChange={(event) => setBranchId(event.target.value)}
              disabled={Boolean(lockedBranchId)}
            >
              <option value="">Todas las sucursales</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </Select>
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label>
              <span className="sr-only">Desde</span>
              <Input
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(event) => setDateFrom(event.target.value)}
                aria-label="Fecha desde"
              />
            </label>
            <label>
              <span className="sr-only">Hasta</span>
              <Input
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(event) => setDateTo(event.target.value)}
                aria-label="Fecha hasta"
              />
            </label>
          </div>
        </div>

        {hasFilters && (
          <div className="mt-3 flex justify-end border-t border-zinc-100 pt-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setStatus('');
                setBranchId(lockedBranchId);
                setDateFrom('');
                setDateTo('');
                setCustomer('');
              }}
            >
              Limpiar filtros
            </Button>
          </div>
        )}
      </Card>

      <DataTable
        ariaLabel="Listado de pedidos"
        columns={columns}
        data={ordersQuery.data ?? []}
        getRowId={(order) => order.id}
        isLoading={ordersQuery.isLoading}
        isFetching={ordersQuery.isFetching}
        error={
          ordersQuery.isError
            ? 'No se pudieron cargar los pedidos. Revisá la conexión e intentá nuevamente.'
            : undefined
        }
        onRetry={() => void ordersQuery.refetch()}
        emptyTitle="No hay pedidos"
        emptyDescription={
          hasFilters
            ? 'Probá ajustar o limpiar los filtros aplicados.'
            : 'Los pedidos nuevos aparecerán acá para su seguimiento.'
        }
        initialPageSize={15}
      />

      <ConfirmDialog
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        onConfirm={confirmAction}
        title={
          pendingAction?.kind === 'complete' ? 'Completar venta' : 'Cancelar pedido'
        }
        description={
          pendingAction?.kind === 'complete'
            ? `Se creará una venta por el pedido #${pendingAction.order.id.slice(0, 8)} y se descontará el stock de ${pendingAction.order.branch.name}.`
            : `Se cancelará el pedido #${pendingAction?.order.id.slice(0, 8) ?? ''} de ${pendingAction?.order.customerName ?? ''}.`
        }
        confirmLabel={
          pendingAction?.kind === 'complete' ? 'Completar venta' : 'Cancelar pedido'
        }
        cancelLabel="Volver"
        variant={pendingAction?.kind === 'cancel' ? 'danger' : 'primary'}
        loading={
          pendingAction?.kind === 'cancel'
            ? updateStatus.isPending
            : confirmOrderMutation.isPending
        }
      />
    </div>
  );
}

const ORDER_STATUS_OPTIONS: Record<string, string> = {
  pending: 'Pendiente',
  contacted: 'Contactado',
  confirmed: 'Confirmado',
  completed: 'Completado',
  cancelled: 'Cancelado',
};
