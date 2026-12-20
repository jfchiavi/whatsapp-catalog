import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, Search } from 'lucide-react';
import { Dialog } from '@/components/dashboard/ui/Dialog';
import { OrderDetailPanel } from './OrderDetailPanel';
import { useAuthStore } from '@/store/auth.store';
import { useOrders } from '@/hooks/useCart';
import { useMoney } from '@/hooks/useMoney';
import { useDebounce } from '@/hooks/useDebounce';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Badge, type BadgeVariant } from '@/components/dashboard/ui/Badge';
import { Input, Select } from '@/components/dashboard/ui/Field';
import { DataTable } from '@/components/dashboard/ui/DataTable';
import { Alert } from '@/components/dashboard/ui/Alert';
import { PosOrderModal } from './PosOrderModal';
import type { OrderData, OrderChannel, OrderPaymentStatus, OrderFulfillmentStatus } from '@/services/cart.api';

const CHANNEL_LABELS: Record<OrderChannel, string> = { WEB_CHECKOUT: 'Web', WHATSAPP: 'WhatsApp', POS_LOCAL: 'POS local' };
const CHANNEL_VARIANTS: Record<OrderChannel, BadgeVariant> = { WEB_CHECKOUT: 'info', WHATSAPP: 'success', POS_LOCAL: 'purple' };
const PAYMENT_LABELS: Record<OrderPaymentStatus, string> = { PENDING: 'Pendiente', PARTIAL: 'Parcial', PAID: 'Pagado', REFUNDED: 'Reembolsado' };
const PAYMENT_VARIANTS: Record<OrderPaymentStatus, BadgeVariant> = { PENDING: 'warning', PARTIAL: 'info', PAID: 'success', REFUNDED: 'neutral' };
const FULFILLMENT_LABELS: Record<OrderFulfillmentStatus, string> = { PENDING: 'Pendiente', CONFIRMED: 'Confirmado', PREPARING: 'Preparando', READY_FOR_PICKUP: 'Listo retiro', SHIPPED: 'Enviado', DELIVERED: 'Entregado', CANCELLED: 'Cancelado' };
const FULFILLMENT_VARIANTS: Record<OrderFulfillmentStatus, BadgeVariant> = { PENDING: 'warning', CONFIRMED: 'info', PREPARING: 'info', READY_FOR_PICKUP: 'info', SHIPPED: 'purple', DELIVERED: 'success', CANCELLED: 'danger' };

export default function OrdersPage() {
  const user = useAuthStore((s) => s.user);
  const tenantId = user?.tenantId ?? '';
  const { format } = useMoney();
  const [channel, setChannel] = useState<OrderChannel | ''>('');
  const [paymentStatus, setPaymentStatus] = useState<OrderPaymentStatus | ''>('');
  const [fulfillmentStatus, setFulfillmentStatus] = useState<OrderFulfillmentStatus | ''>('');
  const [customer, setCustomer] = useState('');
  const [posOpen, setPosOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const debouncedCustomer = useDebounce(customer, 300);

  const ordersQuery = useOrders(tenantId, {
    channel: channel || undefined,
    paymentStatus: paymentStatus || undefined,
    fulfillmentStatus: fulfillmentStatus || undefined,
    customer: debouncedCustomer.trim() || undefined,
  });

  const columns: ColumnDef<OrderData>[] = [
    { accessorKey: 'createdAt', header: 'Fecha', cell: ({ row }) => <span className="whitespace-nowrap text-zinc-500">{new Date(row.original.createdAt).toLocaleDateString('es-BO')}</span> },
    { accessorKey: 'channel', header: 'Canal', cell: ({ row }) => <Badge variant={CHANNEL_VARIANTS[row.original.channel]}>{CHANNEL_LABELS[row.original.channel]}</Badge> },
    { accessorKey: 'customerName', header: 'Cliente', cell: ({ row }) => <Link to={`/orders/${row.original.id}`} className="font-medium text-zinc-900 hover:underline">{row.original.customerName || 'Cliente ocasional'}</Link> },
    { id: 'branch', accessorFn: (o) => o.branch.name, header: 'Sucursal', meta: { hideBelow: 'lg' }, cell: ({ row }) => <span className="text-zinc-600">{row.original.branch.name}</span> },
    { accessorKey: 'totalSnapshot', header: 'Total', meta: { align: 'right' }, cell: ({ row }) => <span className="font-medium tabular-nums">{format(row.original.totalSnapshot, { currencyCode: row.original.currencyCode })}</span> },
    { accessorKey: 'paymentStatus', header: 'Cobro', cell: ({ row }) => <Badge variant={PAYMENT_VARIANTS[row.original.paymentStatus]}>{PAYMENT_LABELS[row.original.paymentStatus]}</Badge> },
    { accessorKey: 'fulfillmentStatus', header: 'Logística', cell: ({ row }) => <Badge variant={FULFILLMENT_VARIANTS[row.original.fulfillmentStatus]}>{FULFILLMENT_LABELS[row.original.fulfillmentStatus]}</Badge> },
    { id: 'actions', header: '', meta: { align: 'right' }, cell: ({ row }) => <Button variant="outline" size="sm" onClick={() => setSelectedOrderId(row.original.id)}>Abrir</Button> },
  ];

  if (!tenantId) return <Alert variant="warning" title="Sesión sin tenant activo">Iniciá sesión con un usuario de una tienda.</Alert>;

  return (
    <div className="space-y-5">
      <PageHeader title="Órdenes" description="Gestioná pedidos web, WhatsApp y ventas POS con cobros y logística en un solo lugar." actions={<Button onClick={() => setPosOpen(true)}><Plus size={16} />Nueva venta POS</Button>} />
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="relative"><span className="sr-only">Buscar cliente</span><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" /><Input value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="Buscar cliente o teléfono" className="pl-9" /></label>
          <Select aria-label="Canal" value={channel} onChange={(e) => setChannel(e.target.value as OrderChannel | '')}><option value="">Todos los canales</option><option value="WEB_CHECKOUT">Web</option><option value="WHATSAPP">WhatsApp</option><option value="POS_LOCAL">POS local</option></Select>
          <Select aria-label="Estado de cobro" value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value as OrderPaymentStatus | '')}><option value="">Todos los cobros</option>{Object.entries(PAYMENT_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
          <Select aria-label="Estado logístico" value={fulfillmentStatus} onChange={(e) => setFulfillmentStatus(e.target.value as OrderFulfillmentStatus | '')}><option value="">Todos los estados</option>{Object.entries(FULFILLMENT_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
        </div>
      </Card>
      <DataTable ariaLabel="Listado de órdenes" columns={columns} data={ordersQuery.data ?? []} getRowId={(o) => o.id} isLoading={ordersQuery.isLoading} isFetching={ordersQuery.isFetching} error={ordersQuery.isError ? 'No se pudieron cargar las órdenes.' : undefined} onRetry={() => void ordersQuery.refetch()} emptyTitle="No hay órdenes" emptyDescription="Las ventas POS, pedidos web y WhatsApp aparecerán acá." initialPageSize={15} />
      {posOpen && <PosOrderModal onClose={() => setPosOpen(false)} />}
      {selectedOrderId && (
        <Dialog placement="right" size="xl" title="Detalle de orden" onClose={() => setSelectedOrderId(null)}>
          <OrderDetailPanel orderId={selectedOrderId} onClose={() => setSelectedOrderId(null)} />
        </Dialog>
      )}
    </div>
  );
}
