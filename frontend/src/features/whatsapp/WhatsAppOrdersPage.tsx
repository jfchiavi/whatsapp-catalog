import { useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { ArrowRight, Play } from 'lucide-react';
import { useWhatsAppOrders } from '@/hooks/useWhatsAppOrders';
import { useMoney } from '@/hooks/useMoney';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { DataTable } from '@/components/dashboard/ui/DataTable';
import { Badge, type BadgeVariant } from '@/components/dashboard/ui/Badge';
import { Button } from '@/components/dashboard/ui/Button';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { ConvertWhatsAppModal } from './ConvertWhatsAppModal';
import { describeOperationError } from '@/utils/operationErrors';
import type { WhatsAppOrder, WhatsAppOrderStatus } from '@/types/whatsapp';

const STATUS_LABELS: Record<WhatsAppOrderStatus, string> = {
  pending: 'Pendiente',
  processing: 'En proceso',
  completed: 'Convertido',
  cancelled: 'Cancelado',
};

const STATUS_VARIANTS: Record<WhatsAppOrderStatus, BadgeVariant> = {
  pending: 'warning',
  processing: 'info',
  completed: 'success',
  cancelled: 'danger',
};

export default function WhatsAppOrdersPage() {
  const toast = useToast();
  const { orders, updateStatus } = useWhatsAppOrders();
  const { format } = useMoney();
  const [convertingOrder, setConvertingOrder] = useState<WhatsAppOrder | null>(null);

  const handleProcess = (order: WhatsAppOrder) => {
    updateStatus.mutate(
      { id: order.id, status: 'processing' },
      {
        onSuccess: () => {
          toast.success('Pedido en proceso', `${order.customerName} quedó marcado para conversión.`);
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

  const columns: ColumnDef<WhatsAppOrder>[] = [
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
        <div>
          <p className="font-medium text-zinc-900">{row.original.customerName}</p>
          <p className="text-xs tabular-nums text-zinc-500 sm:hidden">
            {row.original.customerPhone}
          </p>
        </div>
      ),
    },
    {
      accessorKey: 'customerPhone',
      header: 'Teléfono',
      meta: { hideBelow: 'sm' },
      cell: ({ row }) => (
        <span className="tabular-nums text-zinc-500">{row.original.customerPhone}</span>
      ),
    },
    {
      accessorKey: 'message',
      header: 'Mensaje',
      meta: { hideBelow: 'lg' },
      cell: ({ row }) => (
        <p
          className="max-w-xs truncate text-zinc-600 xl:max-w-sm"
          title={row.original.message}
        >
          {row.original.message}
        </p>
      ),
    },
    {
      accessorKey: 'total',
      header: 'Total',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <span className="font-medium text-zinc-900">{format(row.original.total)}</span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Estado',
      cell: ({ row }) => (
        <Badge variant={STATUS_VARIANTS[row.original.status] ?? 'neutral'}>
          {STATUS_LABELS[row.original.status] ?? row.original.status}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: '',
      meta: { align: 'right' },
      cell: ({ row }) => {
        const order = row.original;
        const isProcessing =
          updateStatus.isPending && updateStatus.variables?.id === order.id;

        if (order.status === 'pending') {
          return (
            <div className="flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleProcess(order)}
                loading={isProcessing}
                disabled={isProcessing}
              >
                {!isProcessing && <Play size={14} strokeWidth={1.75} aria-hidden="true" />}
                {isProcessing ? 'Procesando...' : 'Procesar'}
              </Button>
            </div>
          );
        }

        if (order.status === 'processing') {
          return (
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setConvertingOrder(order)}>
                Convertir a venta
                <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </div>
          );
        }

        return null;
      },
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pedidos WhatsApp"
        description="Revisá los pedidos recibidos y convertilos en ventas con productos y stock reales."
      />

      <DataTable
        ariaLabel="Pedidos de WhatsApp"
        columns={columns}
        data={orders.data ?? []}
        getRowId={(order) => order.id}
        isLoading={orders.isLoading}
        isFetching={orders.isFetching}
        error={
          orders.isError
            ? 'No se pudieron cargar los pedidos de WhatsApp. Revisá la conexión e intentá nuevamente.'
            : undefined
        }
        onRetry={() => void orders.refetch()}
        emptyTitle="No hay pedidos de WhatsApp"
        emptyDescription="Los pedidos recibidos aparecerán acá para revisarlos y convertirlos en venta."
        initialPageSize={15}
      />

      {convertingOrder && (
        <ConvertWhatsAppModal
          order={convertingOrder}
          onClose={() => setConvertingOrder(null)}
        />
      )}
    </div>
  );
}
