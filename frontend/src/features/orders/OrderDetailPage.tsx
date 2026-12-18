import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  MessageCircle,
  RefreshCw,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import {
  useOrder,
  useUpdateOrderStatus,
  useConfirmOrder,
  useRetryOrderBilling,
} from '@/hooks/useCart';
import { useSyncPayment } from '@/hooks/usePayments';
import { useMoney } from '@/hooks/useMoney';
import { RoleBasedRender } from '@/components/dashboard/auth/RoleBasedRender';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Badge, type BadgeVariant } from '@/components/dashboard/ui/Badge';
import { Alert } from '@/components/dashboard/ui/Alert';
import { EmptyState } from '@/components/dashboard/ui/EmptyState';
import { Skeleton } from '@/components/dashboard/ui/Skeleton';
import { ConfirmDialog } from '@/components/dashboard/ui/Dialog';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { orderStatusLabel, orderStatusVariant } from '@/utils/orderStatus';
import { describeOperationError } from '@/utils/operationErrors';

type PendingAction = 'cancel' | 'complete' | null;

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const { format } = useMoney();
  const toast = useToast();
  const tenantId = user?.tenantId ?? '';

  const orderQuery = useOrder(tenantId, id || '');
  const order = orderQuery.data;
  const updateStatus = useUpdateOrderStatus();
  const confirmOrderMutation = useConfirmOrder();
  const syncPayment = useSyncPayment();
  const retryBilling = useRetryOrderBilling();
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [lastSaleId, setLastSaleId] = useState<string | null>(null);

  const gatewayMeta = (gatewayStatus: string): { label: string; variant: BadgeVariant } => {
    const labels: Record<string, string> = {
      initiated: 'Pago iniciado',
      paid: 'Pagado',
      failed: 'Pago fallido',
    };
    const variants: Record<string, BadgeVariant> = {
      initiated: 'warning',
      paid: 'success',
      failed: 'danger',
    };
    return {
      label: labels[gatewayStatus] ?? gatewayStatus,
      variant: variants[gatewayStatus] ?? 'neutral',
    };
  };

  const changeStatus = (nextStatus: string) => {
    if (!order) return;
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

  const confirmPendingAction = () => {
    if (!order || !pendingAction) return;

    if (pendingAction === 'cancel') {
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
          setLastSaleId(sale.id);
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

  if (!tenantId) {
    return (
      <Alert variant="warning" title="Sesión sin tenant activo">
        Iniciá sesión con un usuario de una tienda para ver este pedido.
      </Alert>
    );
  }

  if (orderQuery.isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (!order) {
    return (
      <Card>
        <EmptyState
          icon={<FileText size={20} strokeWidth={1.5} aria-hidden="true" />}
          title="Pedido no encontrado"
          description="El pedido no existe o no tenés acceso a su sucursal."
          action={
            <Button variant="outline" onClick={() => navigate('/orders')}>
              Volver a pedidos
            </Button>
          }
        />
      </Card>
    );
  }

  const isUpdating =
    (updateStatus.isPending && updateStatus.variables?.orderId === order.id) ||
    (confirmOrderMutation.isPending && confirmOrderMutation.variables?.orderId === order.id);
  const isSyncing = syncPayment.isPending && syncPayment.variables === order.id;
  const isBilling = retryBilling.isPending && retryBilling.variables?.orderId === order.id;
  const statusError =
    updateStatus.isError && updateStatus.variables?.orderId === order.id
      ? updateStatus.error
      : confirmOrderMutation.isError && confirmOrderMutation.variables?.orderId === order.id
        ? confirmOrderMutation.error
        : null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Pedido #${order.id.slice(0, 8)}`}
        description={`Creado el ${new Date(order.createdAt).toLocaleString('es-BO')}`}
        actions={
          <div className="flex items-center gap-2">
            <Badge variant={orderStatusVariant(order.status)}>
              {orderStatusLabel(order.status)}
            </Badge>
            <Button variant="outline" size="sm" onClick={() => navigate('/orders')}>
              <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
              Volver
            </Button>
          </div>
        }
      />

      {lastSaleId && (
        <Alert
          variant="success"
          title="Venta registrada"
          action={
            <Link
              to={`/sales/${lastSaleId}`}
              className="inline-flex min-h-8 items-center rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              Ver comprobante
            </Link>
          }
        >
          La venta #{lastSaleId.slice(0, 8)} quedó asociada al pedido y el stock fue actualizado.
        </Alert>
      )}

      {statusError && (
        <Alert variant="error">
          {describeOperationError(statusError, 'No se pudo actualizar el pedido.')}
        </Alert>
      )}

      {order.gatewayStatus === 'paid' && order.status === 'confirmed' && (
        <Alert variant="warning" title="Pago confirmado, venta pendiente">
          El pago online fue confirmado, pero la venta todavía no se cerró. Completá la venta para
          descontar stock y generar el comprobante.
        </Alert>
      )}

      {order.gatewayStatus === 'paid' && order.status === 'completed' && (
        <Alert variant="success" title="Pago y venta completados">
          El pago fue confirmado, la venta quedó registrada y el stock fue descontado.
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <h2 className="text-sm font-semibold text-zinc-900">Cliente</h2>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
            <dt className="text-zinc-500">Nombre</dt>
            <dd className="text-zinc-800">{order.customerName}</dd>
            <dt className="text-zinc-500">Teléfono</dt>
            <dd className="tabular-nums text-zinc-800">{order.customerPhone}</dd>
            {order.customerNotes && (
              <>
                <dt className="text-zinc-500">Notas</dt>
                <dd className="whitespace-pre-wrap text-zinc-800">{order.customerNotes}</dd>
              </>
            )}
          </dl>
        </Card>

        <Card className="p-4">
          <h2 className="text-sm font-semibold text-zinc-900">Sucursal</h2>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
            <dt className="text-zinc-500">Nombre</dt>
            <dd className="text-zinc-800">{order.branch.name}</dd>
            <dt className="text-zinc-500">Moneda</dt>
            <dd className="text-zinc-800">{order.currencyCode}</dd>
            {order.customer && (
              <>
                <dt className="text-zinc-500">Cliente registrado</dt>
                <dd>
                  <Link
                    to={`/customers/${order.customer.id}`}
                    className="text-blue-700 underline-offset-4 hover:underline"
                  >
                    Ver ficha
                  </Link>
                </dd>
              </>
            )}
          </dl>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-zinc-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-zinc-900">Productos</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="bg-zinc-50 text-xs font-medium text-zinc-500">
                <th scope="col" className="px-4 py-2.5 text-left">Producto</th>
                <th scope="col" className="px-3 py-2.5 text-left">SKU</th>
                <th scope="col" className="px-3 py-2.5 text-center">Cantidad</th>
                <th scope="col" className="px-3 py-2.5 text-right">Precio</th>
                <th scope="col" className="px-4 py-2.5 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id} className="border-t border-zinc-100">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      {item.variant.product.imageUrl && (
                        <img
                          src={item.variant.product.imageUrl}
                          alt=""
                          className="size-10 rounded-md object-cover"
                        />
                      )}
                      <div>
                        <p className="font-medium text-zinc-900">{item.variant.product.name}</p>
                        {Object.keys(item.attributesSnapshot).length > 0 && (
                          <p className="text-xs text-zinc-500">
                            {Object.entries(item.attributesSnapshot)
                              .map(([key, value]) => `${key}: ${String(value)}`)
                              .join(', ')}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 font-mono text-xs text-zinc-500">
                    {item.skuSnapshot}
                  </td>
                  <td className="px-3 py-3 text-center tabular-nums">{item.quantity}</td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {format(item.unitPriceSnapshot, { currencyCode: order.currencyCode })}
                  </td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-zinc-900">
                    {format(item.unitPriceSnapshot * item.quantity, {
                      currencyCode: order.currencyCode,
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-zinc-200 bg-zinc-50">
                <td colSpan={4} className="px-4 py-3 text-right text-sm font-medium text-zinc-600">
                  Total
                </td>
                <td className="px-4 py-3 text-right text-base font-semibold tabular-nums text-zinc-950">
                  {format(order.totalSnapshot, { currencyCode: order.currencyCode })}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      {(order.gatewayStatus || order.gatewayTransactionId) && (
        <Card className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-zinc-900">Pago y facturación</h2>
            <div className="flex flex-wrap items-center gap-2">
              {order.gatewayStatus && (
                <Badge variant={gatewayMeta(order.gatewayStatus).variant}>
                  {gatewayMeta(order.gatewayStatus).label}
                </Badge>
              )}
              {order.billingInvoiceId && <Badge variant="success">Factura emitida</Badge>}
            </div>
          </div>

          {order.gatewayTransactionId && (
            <p className="font-mono text-xs text-zinc-500">
              Transacción: {order.gatewayTransactionId}
            </p>
          )}

          {syncPayment.data?.orderId === order.id && (
            <Alert
              variant={
                syncPayment.data.paid && syncPayment.data.changed
                  ? 'success'
                  : syncPayment.data.paid
                    ? 'info'
                    : 'warning'
              }
            >
              {syncPayment.data.paid && syncPayment.data.changed
                ? 'Pago sincronizado: la orden quedó confirmada.'
                : syncPayment.data.paid
                  ? 'La orden ya estaba pagada; no hubo cambios.'
                  : 'La pasarela todavía no reporta el pago de esta orden.'}
            </Alert>
          )}

          {syncPayment.isError && syncPayment.variables === order.id && (
            <Alert variant="error">No se pudo sincronizar el pago con la pasarela.</Alert>
          )}

          {retryBilling.isError && retryBilling.variables?.orderId === order.id && (
            <Alert variant="error">
              No se pudo emitir la factura. Revisá la configuración de facturación del tenant.
            </Alert>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <RoleBasedRender permission="settings">
              {order.gatewayTransactionId && order.gatewayStatus !== 'paid' && (
                <Button
                  variant="outline"
                  onClick={() =>
                    syncPayment.mutate(order.id, {
                      onSuccess: (result) => {
                        if (result.paid && result.changed) {
                          toast.success('Pago sincronizado', 'La orden quedó confirmada.');
                        } else if (result.paid) {
                          toast.info('Pago ya registrado', 'La orden estaba pagada; no hubo cambios.');
                        } else {
                          toast.warning(
                            'Pago pendiente',
                            'La pasarela todavía no reporta el pago de esta orden.'
                          );
                        }
                      },
                      onError: (error) =>
                        toast.error(
                          'No se pudo sincronizar el pago',
                          describeOperationError(error, 'Intentá nuevamente.')
                        ),
                    })
                  }
                  loading={isSyncing}
                  disabled={isSyncing}
                >
                  {!isSyncing && (
                    <RefreshCw size={15} strokeWidth={1.75} aria-hidden="true" />
                  )}
                  {isSyncing ? 'Sincronizando...' : 'Sincronizar pago'}
                </Button>
              )}
            </RoleBasedRender>

            <RoleBasedRender permission="sales">
              {order.gatewayStatus === 'paid' && !order.billingInvoiceId && (
                <Button
                  variant="outline"
                  onClick={() =>
                    retryBilling.mutate(
                      { tenantId, orderId: order.id },
                      {
                        onSuccess: () =>
                          toast.success('Factura emitida', 'El comprobante quedó asociado al pedido.'),
                        onError: (error) =>
                          toast.error(
                            'No se pudo emitir la factura',
                            describeOperationError(
                              error,
                              'Revisá la configuración de facturación.'
                            )
                          ),
                      }
                    )
                  }
                  loading={isBilling}
                  disabled={isBilling}
                >
                  {!isBilling && <FileText size={15} strokeWidth={1.75} aria-hidden="true" />}
                  {isBilling ? 'Emitiendo...' : 'Emitir factura'}
                </Button>
              )}
            </RoleBasedRender>

            {order.billingInvoiceUrl && (
              <a
                href={order.billingInvoiceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
              >
                <FileText size={15} strokeWidth={1.75} aria-hidden="true" />
                Ver factura
              </a>
            )}
          </div>
        </Card>
      )}

      <Card className="p-4">
        <h2 className="text-sm font-semibold text-zinc-900">Acciones del pedido</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {order.status === 'pending' && (
            <Button
              variant="secondary"
              onClick={() => changeStatus('contacted')}
              loading={isUpdating}
              disabled={isUpdating}
            >
              Marcar como contactado
            </Button>
          )}
          {order.status === 'contacted' && (
            <Button
              onClick={() => changeStatus('confirmed')}
              loading={isUpdating}
              disabled={isUpdating}
            >
              Confirmar pedido
            </Button>
          )}
          {order.status === 'confirmed' && (
            <Button
              onClick={() => setPendingAction('complete')}
              disabled={isUpdating}
            >
              <CheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" />
              Completar venta
            </Button>
          )}
          {['pending', 'contacted', 'confirmed'].includes(order.status) && (
            <Button
              variant="outline"
              className="border-red-200 text-red-700 hover:border-red-300 hover:bg-red-50"
              onClick={() => setPendingAction('cancel')}
              disabled={isUpdating}
            >
              Cancelar pedido
            </Button>
          )}
          {order.whatsappUrl && (
            <a
              href={order.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
            >
              <MessageCircle size={16} strokeWidth={1.75} aria-hidden="true" />
              Abrir en WhatsApp
            </a>
          )}
        </div>
      </Card>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        onConfirm={confirmPendingAction}
        title={pendingAction === 'complete' ? 'Completar venta' : 'Cancelar pedido'}
        description={
          pendingAction === 'complete'
            ? `Se creará una venta por el pedido #${order.id.slice(0, 8)} y se descontará el stock de ${order.branch.name}.`
            : `Se cancelará el pedido #${order.id.slice(0, 8)} de ${order.customerName}.`
        }
        confirmLabel={pendingAction === 'complete' ? 'Completar venta' : 'Cancelar pedido'}
        cancelLabel="Volver"
        variant={pendingAction === 'cancel' ? 'danger' : 'primary'}
        loading={
          pendingAction === 'cancel'
            ? updateStatus.isPending
            : confirmOrderMutation.isPending
        }
      />
    </div>
  );
}
