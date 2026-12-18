import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Printer, ReceiptText } from 'lucide-react';
import { useSale } from '@/hooks/useSales';
import { useMoney } from '@/hooks/useMoney';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Alert } from '@/components/dashboard/ui/Alert';
import { EmptyState } from '@/components/dashboard/ui/EmptyState';
import { Skeleton } from '@/components/dashboard/ui/Skeleton';
import { Badge } from '@/components/dashboard/ui/Badge';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { openSaleReceipt } from '@/utils/pdfGenerator';

export default function SaleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { format } = useMoney();
  const saleQuery = useSale(id || '');
  const sale = saleQuery.data;
  const [printing, setPrinting] = useState(false);
  const wasCreated = Boolean(
    (location.state as { created?: boolean } | null)?.created
  );

  const handlePrint = async () => {
    if (!sale) return;
    setPrinting(true);
    try {
      await openSaleReceipt(sale);
    } catch {
      toast.error('No se pudo generar el comprobante', 'Intentá nuevamente.');
    } finally {
      setPrinting(false);
    }
  };

  if (saleQuery.isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (!sale) {
    return (
      <Card>
        <EmptyState
          icon={<ReceiptText size={20} strokeWidth={1.5} aria-hidden="true" />}
          title="Venta no encontrada"
          description="La venta no existe o no tenés acceso a su sucursal."
          action={
            <Button variant="outline" onClick={() => navigate('/sales')}>
              Volver a ventas
            </Button>
          }
        />
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Venta #${sale.id.slice(0, 8)}`}
        description={`Registrada el ${new Date(sale.createdAt).toLocaleString('es-BO')}`}
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('/sales')}>
              <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
              Volver a ventas
            </Button>
            <Button onClick={() => void handlePrint()} loading={printing} disabled={printing}>
              {!printing && <Printer size={15} strokeWidth={1.75} aria-hidden="true" />}
              {printing ? 'Generando...' : 'Imprimir comprobante'}
            </Button>
          </>
        }
      />

      {wasCreated && (
        <Alert variant="success" title="Venta registrada correctamente">
          El stock fue descontado y el comprobante quedó disponible para imprimir.
        </Alert>
      )}

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-zinc-900">Datos de la venta</h2>
          <Badge variant="success">Completada</Badge>
        </div>
        <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs font-medium text-zinc-500">Sucursal</dt>
            <dd className="mt-0.5 text-zinc-800">{sale.branch?.name ?? sale.branchId ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-zinc-500">Vendedor</dt>
            <dd className="mt-0.5 text-zinc-800">{sale.user?.name ?? 'Sistema'}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-zinc-500">Moneda</dt>
            <dd className="mt-0.5 text-zinc-800">{sale.currencyCode}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-zinc-500">Comprobante</dt>
            <dd className="mt-0.5 font-mono text-xs text-zinc-800">
              <Link
                to={`/sales/${sale.id}`}
                className="underline-offset-4 hover:underline"
              >
                {sale.id}
              </Link>
            </dd>
          </div>
        </dl>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-zinc-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-zinc-900">Productos vendidos</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="bg-zinc-50 text-xs font-medium text-zinc-500">
                <th scope="col" className="px-4 py-2.5 text-left">Producto</th>
                <th scope="col" className="px-3 py-2.5 text-left">SKU</th>
                <th scope="col" className="px-3 py-2.5 text-center">Cantidad</th>
                <th scope="col" className="px-3 py-2.5 text-right">Precio unitario</th>
                <th scope="col" className="px-4 py-2.5 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {sale.items.map((item) => (
                <tr key={item.id} className="border-t border-zinc-100">
                  <td className="px-4 py-3 font-medium text-zinc-900">
                    {item.variant?.product.name ?? 'Producto'}
                  </td>
                  <td className="px-3 py-3 font-mono text-xs text-zinc-500">
                    {item.variant?.sku ?? item.variantId.slice(0, 8)}
                  </td>
                  <td className="px-3 py-3 text-center tabular-nums">{item.quantity}</td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {format(item.price, { currencyCode: sale.currencyCode })}
                  </td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-zinc-900">
                    {format(item.price * item.quantity, {
                      currencyCode: sale.currencyCode,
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
                  {format(sale.total, { currencyCode: sale.currencyCode })}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>
    </div>
  );
}
