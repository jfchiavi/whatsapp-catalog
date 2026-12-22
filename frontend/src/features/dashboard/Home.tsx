import type { LucideIcon } from 'lucide-react';
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Package,
  ShoppingCart,
  TrendingUp,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '@/store/auth.store';
import { useSalesReport, useProductsReport, useBranchComparison } from '@/hooks/useReports';
import { useOrders } from '@/hooks/useCart';
import { useNotifications } from '@/hooks/useNotifications';
import { useProducts } from '@/hooks/useProducts';
import { useMoney } from '@/hooks/useMoney';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { Badge, type BadgeVariant } from '@/components/dashboard/ui/Badge';
import { Alert } from '@/components/dashboard/ui/Alert';
import { Button } from '@/components/dashboard/ui/Button';
import { EmptyState } from '@/components/dashboard/ui/EmptyState';
import { Skeleton } from '@/components/dashboard/ui/Skeleton';
import { SalesLineChart } from '@/features/reports/components/SalesLineChart';
import { cn } from '@/utils/cn';
import type {
  OrderChannel,
  OrderFulfillmentStatus,
  OrderPaymentStatus,
} from '@/services/cart.api';

const NOW = new Date();
const FROM_30 = new Date(NOW.getTime() - 30 * 86_400_000);
const FROM_7 = new Date(NOW.getTime() - 7 * 86_400_000);

const LINK_BUTTON_CLASS =
  'inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900';

const SECTION_LINK_CLASS =
  'inline-flex items-center gap-1 text-xs font-medium text-zinc-500 transition hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900';

const CHANNEL_LABELS: Record<OrderChannel, string> = {
  WEB_CHECKOUT: 'Web',
  WHATSAPP: 'WhatsApp',
  POS_LOCAL: 'POS local',
};

const PAYMENT_LABELS: Record<OrderPaymentStatus, string> = {
  PENDING: 'Cobro pendiente',
  PARTIAL: 'Cobro parcial',
  PAID: 'Pagado',
  REFUNDED: 'Reembolsado',
};

const PAYMENT_VARIANTS: Record<OrderPaymentStatus, BadgeVariant> = {
  PENDING: 'warning',
  PARTIAL: 'info',
  PAID: 'success',
  REFUNDED: 'neutral',
};

const FULFILLMENT_LABELS: Record<OrderFulfillmentStatus, string> = {
  PENDING: 'Pendiente',
  CONFIRMED: 'Confirmado',
  PREPARING: 'Preparando',
  READY_FOR_PICKUP: 'Listo retiro',
  SHIPPED: 'Enviado',
  DELIVERED: 'Entregado',
  CANCELLED: 'Cancelado',
};

const FULFILLMENT_VARIANTS: Record<OrderFulfillmentStatus, BadgeVariant> = {
  PENDING: 'warning',
  CONFIRMED: 'info',
  PREPARING: 'info',
  READY_FOR_PICKUP: 'info',
  SHIPPED: 'purple',
  DELIVERED: 'success',
  CANCELLED: 'danger',
};

function KpiCard({
  label,
  value,
  detail,
  icon: Icon,
  loading = false,
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: LucideIcon;
  loading?: boolean;
}) {
  if (loading) {
    return (
      <Card className="p-4">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-3 h-8 w-32" />
        <Skeleton className="mt-2 h-3 w-40" />
      </Card>
    );
  }

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-zinc-500">{label}</p>
          <p className="mt-1.5 truncate text-2xl font-semibold tabular-nums tracking-[-0.03em] text-zinc-950">
            {value}
          </p>
          <p className="mt-1 truncate text-xs text-zinc-500">{detail}</p>
        </div>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-500">
          <Icon size={17} strokeWidth={1.75} aria-hidden="true" />
        </span>
      </div>
    </Card>
  );
}

function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center justify-between gap-4">
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

export default function DashboardHome() {
  const user = useAuthStore((s) => s.user);
  const { format } = useMoney();
  const tenantId = user?.tenantId || '';
  const branchId = user?.branchId || undefined;

  const from30 = FROM_30;
  const from7 = FROM_7;
  const to = NOW;

  const sales30Query = useSalesReport(from30, to);
  const sales7Query = useSalesReport(from7, to);
  const productsReportQuery = useProductsReport(from30, to);
  const branchComparisonQuery = useBranchComparison(from30, to);
  const ordersQuery = useOrders(tenantId, { branchId });
  const notificationsQuery = useNotifications({
    pageSize: 50,
    type: 'LOW_STOCK',
  });
  const productsQuery = useProducts();

  const sales30 = sales30Query.data ?? [];
  const sales7 = sales7Query.data ?? [];
  const topProducts = productsReportQuery.data ?? [];
  const branchComparison = branchComparisonQuery.data ?? [];
  const orders = ordersQuery.data ?? [];
  const lowStockAlerts = (notificationsQuery.data?.notifications ?? []).filter(
    (item) => !item.read
  );
  const activeProducts = (productsQuery.data ?? []).filter((product) => product.active).length;

  const total7 = sales7.reduce((sum, item) => sum + item.totalAmount, 0);
  const total30 = sales30.reduce((sum, item) => sum + item.totalAmount, 0);
  const salesCount7 = sales7.reduce((sum, item) => sum + item.totalSales, 0);
  const salesCount30 = sales30.reduce((sum, item) => sum + item.totalSales, 0);
  const pendingOrders = orders.filter((order) => order.fulfillmentStatus === 'PENDING').length;

  const hasReportError =
    sales30Query.isError ||
    sales7Query.isError ||
    productsReportQuery.isError ||
    branchComparisonQuery.isError;

  const handleRetryReports = () => {
    void sales30Query.refetch();
    void sales7Query.refetch();
    void productsReportQuery.refetch();
    void branchComparisonQuery.refetch();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Resumen general"
        description={`Rendimiento de ${user?.tenant?.name ?? 'tu tienda'} durante los últimos 30 días.`}
        actions={
          <>
            <Link to="/reports" className={LINK_BUTTON_CLASS}>
              Ver reportes
            </Link>
            <Link to="/orders" className={LINK_BUTTON_CLASS}>
              Ver pedidos
            </Link>
          </>
        }
      />

      {hasReportError && (
        <Alert
          variant="error"
          title="No se pudieron cargar algunos indicadores"
          action={
            <Button variant="outline" size="sm" onClick={handleRetryReports}>
              Reintentar
            </Button>
          }
        >
          Revisá la conexión e intentá nuevamente. El resto del panel sigue disponible.
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Ventas últimos 7 días"
          value={format(total7)}
          detail={`${salesCount7} venta${salesCount7 === 1 ? '' : 's'} registradas`}
          icon={TrendingUp}
          loading={sales7Query.isLoading}
        />
        <KpiCard
          label="Ventas últimos 30 días"
          value={format(total30)}
          detail={`${salesCount30} venta${salesCount30 === 1 ? '' : 's'} registradas`}
          icon={ShoppingCart}
          loading={sales30Query.isLoading}
        />
        <KpiCard
          label="Pedidos pendientes"
          value={pendingOrders}
          detail={pendingOrders === 0 ? 'Sin pedidos por atender' : 'Requieren seguimiento'}
          icon={ClipboardList}
          loading={ordersQuery.isLoading}
        />
        <KpiCard
          label="Alertas de stock bajo"
          value={lowStockAlerts.length}
          detail={lowStockAlerts.length === 0 ? 'Sin alertas pendientes' : 'Productos con stock crítico'}
          icon={AlertTriangle}
          loading={notificationsQuery.isLoading}
        />
      </div>

      <Card className="p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Ventas de los últimos 30 días</h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Cantidad de ventas e ingresos diarios del período.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="neutral">
              {activeProducts} producto{activeProducts === 1 ? '' : 's'} activo{activeProducts === 1 ? '' : 's'}
            </Badge>
            <Link to="/reports" className={SECTION_LINK_CLASS}>
              Detalle
              <ArrowUpRight size={13} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </div>
        {sales30Query.isLoading ? (
          <Skeleton className="h-80 w-full rounded-lg" />
        ) : sales30.length > 0 ? (
          <SalesLineChart data={sales30} />
        ) : (
          <EmptyState
            icon={<TrendingUp size={19} strokeWidth={1.75} aria-hidden="true" />}
            title="Sin ventas en el período"
            description="Cuando se confirmen ventas en los últimos 30 días vas a ver el gráfico acá."
            className="py-12"
          />
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">Productos más vendidos</h2>
              <p className="mt-0.5 text-xs text-zinc-500">Top 5 por unidades e ingresos.</p>
            </div>
            <Link to="/reports" className={SECTION_LINK_CLASS}>
              Ver reporte
              <ArrowUpRight size={13} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
          {productsReportQuery.isLoading ? (
            <TableSkeleton />
          ) : topProducts.length === 0 ? (
            <EmptyState
              icon={<Package size={19} strokeWidth={1.75} aria-hidden="true" />}
              title="Sin datos de ventas"
              description="Los productos vendidos en el período aparecerán acá."
              className="py-8"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                    <th className="pb-2.5 font-medium">Producto</th>
                    <th className="pb-2.5 text-center font-medium">Unidades</th>
                    <th className="pb-2.5 text-right font-medium">Ingresos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {topProducts.slice(0, 5).map((product) => (
                    <tr key={product.productId} className="transition-colors hover:bg-zinc-50/60">
                      <td className="max-w-[220px] truncate py-2.5 pr-3 font-medium text-zinc-800">
                        {product.name}
                      </td>
                      <td className="px-2 py-2.5 text-center tabular-nums text-zinc-600">
                        {product.quantitySold}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-medium tabular-nums text-zinc-950">
                        {format(product.totalRevenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">Comparación de sucursales</h2>
              <p className="mt-0.5 text-xs text-zinc-500">Ventas e ingresos por sucursal.</p>
            </div>
            <Link to="/reports" className={SECTION_LINK_CLASS}>
              Ver reporte
              <ArrowUpRight size={13} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
          {branchComparisonQuery.isLoading ? (
            <TableSkeleton />
          ) : branchComparison.length === 0 ? (
            <EmptyState
              icon={<Boxes size={19} strokeWidth={1.75} aria-hidden="true" />}
              title="Sin datos por sucursal"
              description="La actividad de cada sucursal aparecerá acá."
              className="py-8"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 text-left text-xs font-medium text-zinc-500">
                    <th className="pb-2.5 font-medium">Sucursal</th>
                    <th className="pb-2.5 text-center font-medium">Ventas</th>
                    <th className="pb-2.5 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {branchComparison.map((branch) => (
                    <tr key={branch.branchId} className="transition-colors hover:bg-zinc-50/60">
                      <td className="max-w-[220px] truncate py-2.5 pr-3 font-medium text-zinc-800">
                        {branch.branchName}
                      </td>
                      <td className="px-2 py-2.5 text-center tabular-nums text-zinc-600">
                        {branch.totalSales}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-medium tabular-nums text-zinc-950">
                        {format(branch.totalAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">Pedidos recientes</h2>
              <p className="mt-0.5 text-xs text-zinc-500">Últimos movimientos del canal de ventas.</p>
            </div>
            <Link to="/orders" className={SECTION_LINK_CLASS}>
              Ver todos
              <ArrowUpRight size={13} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
          {ordersQuery.isLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="flex items-center justify-between gap-4">
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-40" />
                  </div>
                  <div className="space-y-2">
                    <Skeleton className="ml-auto h-4 w-20" />
                    <Skeleton className="ml-auto h-4 w-16" />
                  </div>
                </div>
              ))}
            </div>
          ) : orders.length === 0 ? (
            <EmptyState
              icon={<ClipboardList size={19} strokeWidth={1.75} aria-hidden="true" />}
              title="No hay pedidos"
              description="Las ventas POS, pedidos web y WhatsApp aparecerán acá."
              className="py-8"
            />
          ) : (
            <div className="divide-y divide-zinc-100">
              {orders.slice(0, 5).map((order) => (
                <Link
                  key={order.id}
                  to={`/orders/${order.id}`}
                  className={cn(
                    'flex items-center justify-between gap-3 rounded-md px-2 py-3 transition-colors',
                    'hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900'
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-900">
                      {order.customerName || 'Cliente ocasional'}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {new Date(order.createdAt).toLocaleString('es-BO')} · {CHANNEL_LABELS[order.channel]}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <p className="text-sm font-semibold tabular-nums text-zinc-950">
                      {format(order.totalSnapshot, { currencyCode: order.currencyCode })}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={PAYMENT_VARIANTS[order.paymentStatus]}>
                        {PAYMENT_LABELS[order.paymentStatus]}
                      </Badge>
                      <Badge variant={FULFILLMENT_VARIANTS[order.fulfillmentStatus]}>
                        {FULFILLMENT_LABELS[order.fulfillmentStatus]}
                      </Badge>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">Alertas de stock bajo</h2>
              <p className="mt-0.5 text-xs text-zinc-500">Productos que necesitan reposición.</p>
            </div>
            <Link to="/notifications" className={SECTION_LINK_CLASS}>
              Ver todas
              <ArrowUpRight size={13} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
          {notificationsQuery.isLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="flex items-start gap-3">
                  <Skeleton className="size-8 shrink-0 rounded-lg" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : lowStockAlerts.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 size={19} strokeWidth={1.75} aria-hidden="true" />}
              title="Sin alertas pendientes"
              description="El stock de tus productos está dentro de los niveles esperados."
              className="py-8"
            />
          ) : (
            <div className="divide-y divide-zinc-100">
              {lowStockAlerts.slice(0, 5).map((alert) => (
                <div key={alert.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-600">
                    <AlertTriangle size={15} strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-900">{alert.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-zinc-500">
                      {alert.message}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <p className="flex items-start gap-2 text-xs leading-5 text-zinc-500">
        <Boxes size={14} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden="true" />
        Los datos provienen de ventas confirmadas y pedidos registrados en el sistema.
      </p>
    </div>
  );
}
