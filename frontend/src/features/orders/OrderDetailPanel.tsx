import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CreditCard, Printer, RefreshCw, RotateCcw } from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import {
  useOrder, useUpdateOrderFulfillment, useCancelOrder, useRecordOrderPayment,
  useRefundOrderPayment, useRetryOrderBilling, useAuthorizeCreditDelivery, useRevokeCreditDelivery, useReturnOrder,
} from '@/hooks/useCart';
import { useSyncPayment } from '@/hooks/usePayments';
import { useMoney } from '@/hooks/useMoney';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Badge, type BadgeVariant } from '@/components/dashboard/ui/Badge';
import { Alert } from '@/components/dashboard/ui/Alert';
import { Input, Select } from '@/components/dashboard/ui/Field';
import { ConfirmDialog } from '@/components/dashboard/ui/Dialog';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { describeOperationError } from '@/utils/operationErrors';
import { openOrderReceipt } from '@/utils/pdfGenerator';
import { WhatsappItemsModal } from './WhatsappItemsModal';
import type { OrderFulfillmentStatus, OrderPaymentStatus, OrderChannel, PaymentMethod } from '@/services/cart.api';

const CHANNEL_LABELS: Record<OrderChannel, string> = { WEB_CHECKOUT: 'Web', WHATSAPP: 'WhatsApp', POS_LOCAL: 'POS local' };
const PAYMENT_LABELS: Record<OrderPaymentStatus, string> = { PENDING: 'Pendiente', PARTIAL: 'Parcial', PAID: 'Pagado', REFUNDED: 'Reembolsado' };
const PAYMENT_VARIANTS: Record<OrderPaymentStatus, BadgeVariant> = { PENDING: 'warning', PARTIAL: 'info', PAID: 'success', REFUNDED: 'neutral' };
const FULFILLMENT_LABELS: Record<OrderFulfillmentStatus, string> = { PENDING: 'Pendiente', CONFIRMED: 'Confirmado', PREPARING: 'Preparando', READY_FOR_PICKUP: 'Listo retiro', SHIPPED: 'Enviado', DELIVERED: 'Entregado', CANCELLED: 'Cancelado' };
const FULFILLMENT_VARIANTS: Record<OrderFulfillmentStatus, BadgeVariant> = { PENDING: 'warning', CONFIRMED: 'info', PREPARING: 'info', READY_FOR_PICKUP: 'info', SHIPPED: 'purple', DELIVERED: 'success', CANCELLED: 'danger' };
const METHODS: Record<PaymentMethod, string> = { CASH: 'Efectivo', TRANSFER: 'Transferencia', CARD: 'Tarjeta', QR_GATEWAY: 'QR pasarela', OTHER: 'Otro' };
const NEXT: Record<OrderFulfillmentStatus, OrderFulfillmentStatus[]> = { PENDING: ['CONFIRMED'], CONFIRMED: ['PREPARING'], PREPARING: ['READY_FOR_PICKUP', 'SHIPPED'], READY_FOR_PICKUP: ['DELIVERED'], SHIPPED: ['DELIVERED'], DELIVERED: [], CANCELLED: [] };

export function OrderDetailPanel({ orderId, onClose }: { orderId: string; onClose?: () => void }) {
  const id = orderId;
  const navigate = useNavigate();
  const toast = useToast();
  const user = useAuthStore((s) => s.user);
  const tenantId = user?.tenantId ?? '';
  const canManageCredit =
    user?.role === 'ADMIN' || user?.role === 'BRANCH_MANAGER' || user?.role === 'SUPER_ADMIN';
  const { format } = useMoney();
  const orderQuery = useOrder(tenantId, id);
  const order = orderQuery.data;
  const transition = useUpdateOrderFulfillment();
  const cancel = useCancelOrder();
  const recordPayment = useRecordOrderPayment();
  const refundPayment = useRefundOrderPayment();
  const retryBilling = useRetryOrderBilling();
  const authorizeCredit = useAuthorizeCreditDelivery();
  const revokeCredit = useRevokeCreditDelivery();
  const returnOrderMutation = useReturnOrder();
  const syncPayment = useSyncPayment();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [creditNote, setCreditNote] = useState('');
  const [returnQuantities, setReturnQuantities] = useState<Record<string, number>>({});
  const [editItemsOpen, setEditItemsOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'cancel' | 'return' | 'refund' | null>(null);
  const [refundPaymentId, setRefundPaymentId] = useState<string | null>(null);

  if (orderQuery.isLoading) return <div>Cargando orden...</div>;
  if (!order) return <Card className="p-6 text-center text-sm text-zinc-500">Orden no encontrada o sin acceso.</Card>;

  const actionError = (error: unknown, fallback: string) => toast.error(fallback, describeOperationError(error, 'Intentá nuevamente.'));
  const remaining = order.balanceDue ?? Math.max(0, order.totalSnapshot - (order.netPaid ?? 0));

  const handleTransition = (next: OrderFulfillmentStatus) => {
    transition.mutate({ tenantId, orderId: order.id, fulfillmentStatus: next }, {
      onSuccess: () => toast.success('Estado actualizado', `La orden pasó a ${FULFILLMENT_LABELS[next]}.`),
      onError: (e) => actionError(e, 'No se pudo cambiar el estado'),
    });
  };
  const handleAddPayment = () => {
    const amount = Number(paymentAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    recordPayment.mutate({ tenantId, orderId: order.id, amount, method: paymentMethod, reference: paymentReference || null }, {
      onSuccess: () => { toast.success('Pago registrado'); setPaymentAmount(''); setPaymentReference(''); },
      onError: (e) => actionError(e, 'No se pudo registrar el pago'),
    });
  };
  const runConfirm = () => {
    if (confirmAction === 'cancel') {
      cancel.mutate({ tenantId, orderId: order.id }, { onSuccess: () => toast.success('Orden cancelada'), onError: (e) => actionError(e, 'No se pudo cancelar'), onSettled: () => setConfirmAction(null) });
    } else if (confirmAction === 'return') {
      returnOrderMutation.mutate({ tenantId, orderId: order.id, items: order.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })) }, { onSuccess: () => toast.success('Devolución registrada'), onError: (e) => actionError(e, 'No se pudo registrar devolución'), onSettled: () => setConfirmAction(null) });
    } else if (confirmAction === 'refund' && refundPaymentId) {
      refundPayment.mutate({ tenantId, orderId: order.id, paymentId: refundPaymentId }, { onSuccess: () => toast.success('Reembolso registrado'), onError: (e) => actionError(e, 'No se pudo reembolsar'), onSettled: () => { setConfirmAction(null); setRefundPaymentId(null); } });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title={`Orden #${order.id.slice(0, 8)}`} description={`${CHANNEL_LABELS[order.channel]} · ${new Date(order.createdAt).toLocaleString('es-BO')}`} actions={
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={PAYMENT_VARIANTS[order.paymentStatus]}>{PAYMENT_LABELS[order.paymentStatus]}</Badge>
          <Badge variant={FULFILLMENT_VARIANTS[order.fulfillmentStatus]}>{FULFILLMENT_LABELS[order.fulfillmentStatus]}</Badge>
          <Button variant="outline" size="sm" onClick={() => void openOrderReceipt(order).catch(() => toast.error('No se pudo generar el comprobante'))}><Printer size={15} />Comprobante</Button>
          <Button variant="outline" size="sm" onClick={() => (onClose ? onClose() : navigate('/orders'))}><ArrowLeft size={15} />Volver</Button>
        </div>
      } />

      {order.allowCreditDelivery && (
        <Alert
          variant="warning"
          title="Entrega con crédito autorizada"
          action={canManageCredit && order.fulfillmentStatus !== 'DELIVERED' ? (
            <Button variant="outline" size="sm" loading={revokeCredit.isPending} onClick={() => revokeCredit.mutate({ tenantId, orderId: order.id }, { onSuccess: () => toast.success('Crédito revocado'), onError: (e) => actionError(e, 'No se pudo revocar el crédito') })}>Revocar</Button>
          ) : undefined}
        >
          {order.creditDeliveryNote || 'Autorización registrada.'}
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <h2 className="text-sm font-semibold text-zinc-900">Cliente y sucursal</h2>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
            <dt className="text-zinc-500">Cliente</dt><dd>{order.customerName || 'Cliente ocasional'}</dd>
            <dt className="text-zinc-500">Teléfono</dt><dd>{order.customerPhone || '—'}</dd>
            <dt className="text-zinc-500">Sucursal</dt><dd>{order.branch.name}</dd>
            <dt className="text-zinc-500">Canal</dt><dd>{CHANNEL_LABELS[order.channel]}</dd>
            <dt className="text-zinc-500">Modo de cobro</dt><dd>{order.paymentCollectionMode === 'CASH_ON_DELIVERY' ? 'Pago contra entrega' : 'Prepago'}</dd>
          </dl>
        </Card>
        <Card className="p-4">
          <h2 className="text-sm font-semibold text-zinc-900">Totales</h2>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
            <dt className="text-zinc-500">Total</dt><dd className="font-semibold">{format(order.totalSnapshot, { currencyCode: order.currencyCode })}</dd>
            <dt className="text-zinc-500">Cobrado</dt><dd>{format(order.netPaid ?? 0, { currencyCode: order.currencyCode })}</dd>
            <dt className="text-zinc-500">Saldo</dt><dd className="font-medium text-amber-700">{format(remaining, { currencyCode: order.currencyCode })}</dd>
            {order.billingInvoiceUrl && <><dt className="text-zinc-500">Factura</dt><dd><a className="text-blue-700 hover:underline" href={order.billingInvoiceUrl} target="_blank" rel="noreferrer">Ver factura</a></dd></>}
          </dl>
          <div className="mt-3 flex flex-wrap gap-2">
            {order.paymentStatus === 'PAID' && !order.billingInvoiceId && (
              <Button variant="outline" size="sm" loading={retryBilling.isPending} onClick={() => retryBilling.mutate({ tenantId, orderId: order.id }, { onSuccess: () => toast.success('Factura emitida'), onError: (e) => actionError(e, 'No se pudo emitir factura') })}>Emitir factura</Button>
            )}
            {order.payments.some((p) => p.gateway) && order.paymentStatus !== 'PAID' && (
              <Button variant="outline" size="sm" loading={syncPayment.isPending} onClick={() => syncPayment.mutate(order.id, { onSuccess: (r) => toast.success(r.paid ? 'Pago sincronizado' : 'Pago pendiente'), onError: (e) => actionError(e, 'No se pudo sincronizar') })}><RefreshCw size={14} />Sincronizar pago</Button>
            )}
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-zinc-200 px-4 py-3"><h2 className="text-sm font-semibold text-zinc-900">Ítems</h2></div>
        <table className="min-w-full text-sm">
          <thead><tr className="bg-zinc-50 text-xs text-zinc-500"><th className="px-4 py-2 text-left">Producto</th><th className="px-3 py-2 text-left">SKU</th><th className="px-3 py-2 text-center">Cantidad</th><th className="px-3 py-2 text-right">Precio</th><th className="px-4 py-2 text-right">Subtotal</th></tr></thead>
          <tbody>{order.items.map((item) => (
            <tr key={item.id} className="border-t border-zinc-100"><td className="px-4 py-3">{item.productNameSnapshot ?? item.variant.product.name}</td><td className="px-3 py-3 font-mono text-xs text-zinc-500">{item.skuSnapshot}</td><td className="px-3 py-3 text-center">{item.quantity}</td><td className="px-3 py-3 text-right">{format(item.unitPriceSnapshot, { currencyCode: order.currencyCode })}</td><td className="px-4 py-3 text-right font-medium">{format(item.unitPriceSnapshot * item.quantity, { currencyCode: order.currencyCode })}</td></tr>
          ))}</tbody>
        </table>
      </Card>

      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between"><h2 className="text-sm font-semibold text-zinc-900">Pagos</h2><Badge variant={PAYMENT_VARIANTS[order.paymentStatus]}>{PAYMENT_LABELS[order.paymentStatus]}</Badge></div>
        {order.payments.length === 0 ? <p className="text-sm text-zinc-500">Todavía no hay pagos registrados.</p> : (
          <div className="space-y-2">{order.payments.map((payment) => (
            <div key={payment.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-sm">
              <div><span className="font-medium">{format(payment.amount, { currencyCode: payment.currencyCode })}</span> · {METHODS[payment.method]} <Badge variant={payment.status === 'COMPLETED' ? 'success' : payment.status === 'REFUNDED' ? 'neutral' : 'warning'} className="ml-1">{payment.status}</Badge>{payment.reference && <span className="ml-2 text-xs text-zinc-500">{payment.reference}</span>}{payment.refundOfPaymentId && <span className="ml-2 text-xs text-zinc-500">Reembolso</span>}</div>
              {payment.status === 'COMPLETED' && !payment.refundOfPaymentId && <Button variant="ghost" size="sm" onClick={() => { setRefundPaymentId(payment.id); setConfirmAction('refund'); }}>Reembolsar</Button>}
            </div>
          ))}</div>
        )}
        {order.channel !== 'POS_LOCAL' && order.paymentStatus !== 'PAID' && order.paymentStatus !== 'REFUNDED' && order.fulfillmentStatus !== 'CANCELLED' && (
          <div className="grid gap-2 border-t border-zinc-100 pt-3 sm:grid-cols-[140px_140px_1fr_auto]">
            <Select aria-label="Método de pago" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}>{Object.entries(METHODS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
            <Input aria-label="Importe" type="number" min="0" step="0.01" placeholder={remaining > 0 ? String(remaining) : 'Importe'} value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} />
            <Input aria-label="Referencia" placeholder="Referencia (opcional)" value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} />
            <Button onClick={handleAddPayment} loading={recordPayment.isPending} disabled={recordPayment.isPending || !(Number(paymentAmount) > 0)}><CreditCard size={15} />Registrar pago</Button>
          </div>
        )}
      </Card>

      {canManageCredit && order.channel === 'WHATSAPP' && order.fulfillmentStatus !== 'DELIVERED' && order.fulfillmentStatus !== 'CANCELLED' && order.paymentStatus !== 'PAID' && !order.allowCreditDelivery && (
        <Card className="p-4 space-y-2">
          <h2 className="text-sm font-semibold text-zinc-900">Autorizar entrega con crédito</h2>
          <div className="flex flex-wrap gap-2"><Input className="min-w-60 flex-1" placeholder="Nota obligatoria de autorización" value={creditNote} onChange={(e) => setCreditNote(e.target.value)} /><Button variant="outline" loading={authorizeCredit.isPending} disabled={creditNote.trim().length < 3} onClick={() => authorizeCredit.mutate({ tenantId, orderId: order.id, note: creditNote }, { onSuccess: () => { toast.success('Crédito autorizado'); setCreditNote(''); }, onError: (e) => actionError(e, 'No se pudo autorizar') })}>Autorizar crédito</Button></div>
        </Card>
      )}

      <Card className="p-4">
        <h2 className="text-sm font-semibold text-zinc-900">Acciones</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {NEXT[order.fulfillmentStatus].map((next) => (
            <Button key={next} onClick={() => handleTransition(next)} loading={transition.isPending} disabled={transition.isPending}>Pasar a {FULFILLMENT_LABELS[next]}</Button>
          ))}
          {order.fulfillmentStatus !== 'CANCELLED' && order.fulfillmentStatus !== 'DELIVERED' && (
            <Button variant="outline" className="border-red-200 text-red-700" onClick={() => setConfirmAction('cancel')} disabled={cancel.isPending}>Cancelar orden</Button>
          )}
          {order.channel === 'WHATSAPP' && order.fulfillmentStatus === 'PENDING' && !order.finalizedAt && !order.payments.some((p) => p.status === 'COMPLETED') && (
            <Button variant="outline" onClick={() => setEditItemsOpen(true)}>Editar ítems</Button>
          )}
          {order.finalizedAt && order.fulfillmentStatus !== 'CANCELLED' && (
            <Button variant="outline" onClick={() => setReturnQuantities(Object.fromEntries(order.items.map((item) => [item.id, item.quantity])))}><RotateCcw size={15} />Registrar devolución</Button>
          )}
        </div>
        <p className="mt-3 text-xs text-zinc-500">El POS nace pagado y entregado. En web prepago el stock se descuenta al pagarse; en pago contra entrega al preparar. En WhatsApp se exige pago completo para entregar salvo crédito autorizado.</p>
      </Card>

      {Object.keys(returnQuantities).length > 0 && (
        <Card className="p-4 space-y-3">
          <h2 className="text-sm font-semibold text-zinc-900">Devolución de ítems</h2>
          <p className="text-xs text-zinc-500">Indicá las cantidades que vuelven al stock. Esta acción no reembolsa pagos automáticamente.</p>
          <div className="space-y-2">
            {order.items.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-sm">
                <span>{item.productNameSnapshot ?? item.variant.product.name} <span className="font-mono text-xs text-zinc-500">({item.skuSnapshot})</span></span>
                <Input aria-label={`Cantidad a devolver de ${item.productNameSnapshot ?? item.variant.product.name}`} type="number" min={0} max={item.quantity} value={returnQuantities[item.id] ?? 0} onChange={(e) => setReturnQuantities((cur) => ({ ...cur, [item.id]: Math.max(0, Math.min(item.quantity, Number(e.target.value) || 0)) }))} className="h-9 w-24 text-center" />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => setReturnQuantities({})} disabled={returnOrderMutation.isPending}>Cancelar</Button>
            <Button
              onClick={() => {
                const items = order.items.map((item) => ({ variantId: item.variantId, quantity: returnQuantities[item.id] ?? 0 })).filter((item) => item.quantity > 0);
                if (items.length === 0) return;
                returnOrderMutation.mutate({ tenantId, orderId: order.id, items }, { onSuccess: () => { toast.success('Devolución registrada'); setReturnQuantities({}); }, onError: (e) => actionError(e, 'No se pudo registrar la devolución') });
              }}
              loading={returnOrderMutation.isPending}
              disabled={returnOrderMutation.isPending || !Object.values(returnQuantities).some((q) => q > 0)}
            >
              Confirmar devolución
            </Button>
          </div>
        </Card>
      )}

      {editItemsOpen && <WhatsappItemsModal order={order} onClose={() => setEditItemsOpen(false)} />}

      <ConfirmDialog open={Boolean(confirmAction)} onClose={() => { setConfirmAction(null); setRefundPaymentId(null); }} onConfirm={runConfirm} title={confirmAction === 'cancel' ? 'Cancelar orden' : confirmAction === 'return' ? 'Registrar devolución' : 'Reembolsar pago'} description={confirmAction === 'cancel' ? 'Si la orden aún no tiene salida de stock se liberará la reserva; si ya salió, se generará una devolución.' : confirmAction === 'return' ? 'Se repondrá el stock de todos los ítems de la orden.' : 'Se registrará un reembolso por el saldo disponible del pago seleccionado.'} confirmLabel={confirmAction === 'cancel' ? 'Cancelar orden' : confirmAction === 'return' ? 'Confirmar devolución' : 'Confirmar reembolso'} cancelLabel="Volver" variant="danger" loading={cancel.isPending || returnOrderMutation.isPending || refundPayment.isPending} />
    </div>
  );
}
