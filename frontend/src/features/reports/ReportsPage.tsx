import { useState } from 'react';
import {
  Building2,
  Download,
  Package,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
} from 'lucide-react';
import {
  useBranchComparison,
  useInventoryReport,
  useProductsReport,
  useSalesReport,
} from '@/hooks/useReports';
import { useMoney } from '@/hooks/useMoney';
import { formatDateInput, parseDateEndInput, parseDateInput } from '@/utils/date';
import { exportElementToPdf } from '@/utils/reportExport';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Alert } from '@/components/dashboard/ui/Alert';
import { EmptyState } from '@/components/dashboard/ui/EmptyState';
import { Skeleton } from '@/components/dashboard/ui/Skeleton';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { SalesLineChart } from './components/SalesLineChart';
import { TopProductsBarChart } from './components/TopProductsBarChart';
import { BranchComparisonBarChart } from './components/BranchComparisonBarChart';
import { StockValueBarChart } from './components/StockValueBarChart';

const TODAY = new Date();
const DEFAULT_TO_INPUT = formatDateInput(TODAY);
const DEFAULT_FROM_INPUT = formatDateInput(
  new Date(TODAY.getTime() - 30 * 86_400_000)
);

const KpiCard = ({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: React.ElementType;
}) => (
  <Card className="p-4">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-zinc-500">{label}</p>
        <p className="mt-1 truncate text-2xl font-semibold tracking-[-0.03em] tabular-nums text-zinc-950">
          {value}
        </p>
        <p className="mt-1 truncate text-xs text-zinc-500">{detail}</p>
      </div>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-500">
        <Icon size={17} strokeWidth={1.75} aria-hidden="true" />
      </span>
    </div>
  </Card>
);

export default function ReportsPage() {
  const { format } = useMoney();
  const toast = useToast();
  const [fromInput, setFromInput] = useState(DEFAULT_FROM_INPUT);
  const [toInput, setToInput] = useState(DEFAULT_TO_INPUT);
  const [range, setRange] = useState(() => ({
    from: parseDateInput(DEFAULT_FROM_INPUT),
    to: parseDateEndInput(DEFAULT_TO_INPUT),
  }));
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const salesQuery = useSalesReport(range.from, range.to);
  const productsQuery = useProductsReport(range.from, range.to);
  const inventoryQuery = useInventoryReport(range.from, range.to);
  const branchesQuery = useBranchComparison(range.from, range.to);

  const sales = salesQuery.data ?? [];
  const products = productsQuery.data ?? [];
  const inventory = inventoryQuery.data ?? [];
  const branches = branchesQuery.data ?? [];

  const isLoading =
    salesQuery.isLoading ||
    productsQuery.isLoading ||
    inventoryQuery.isLoading ||
    branchesQuery.isLoading;
  const hasError =
    salesQuery.isError ||
    productsQuery.isError ||
    inventoryQuery.isError ||
    branchesQuery.isError;

  const totalRevenue = sales.reduce((sum, row) => sum + row.totalAmount, 0);
  const totalSales = sales.reduce((sum, row) => sum + row.totalSales, 0);
  const unitsSold = products.reduce((sum, row) => sum + row.quantitySold, 0);
  const inventoryValue = inventory.reduce(
    (sum, row) => sum + row.inventoryValue,
    0
  );
  const sortedBranches = [...branches].sort(
    (a, b) => b.totalAmount - a.totalAmount
  );
  const topInventory = [...inventory].sort(
    (a, b) => b.inventoryValue - a.inventoryValue
  );
  const topBranch = sortedBranches[0];

  const handleApplyRange = () => {
    if (!fromInput || !toInput) {
      setRangeError('Seleccioná ambas fechas para aplicar el rango.');
      return;
    }
    const nextFrom = parseDateInput(fromInput);
    const nextTo = parseDateEndInput(toInput);
    if (Number.isNaN(nextFrom.getTime()) || Number.isNaN(nextTo.getTime())) {
      setRangeError('Las fechas ingresadas no son válidas.');
      return;
    }
    if (nextTo < nextFrom) {
      setRangeError('La fecha de fin debe ser igual o posterior a la fecha de inicio.');
      return;
    }
    setRangeError(null);
    setRange({ from: nextFrom, to: nextTo });
  };

  const handleRetry = () => {
    void salesQuery.refetch();
    void productsQuery.refetch();
    void inventoryQuery.refetch();
    void branchesQuery.refetch();
  };

  const handleExportPDF = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const filename = `reporte-${new Date().toISOString().slice(0, 10)}.pdf`;
      await exportElementToPdf('report-content', filename);
      toast.success('PDF generado', 'El reporte se descargó correctamente.');
    } catch (error) {
      toast.error(
        'No se pudo exportar el PDF',
        error instanceof Error ? error.message : 'Intentá nuevamente.'
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reportes"
        description="Analizá ventas, productos, inventario y sucursales con el mismo rango de fechas."
        actions={
          <Button
            onClick={() => void handleExportPDF()}
            loading={exporting}
            disabled={exporting || isLoading}
          >
            {!exporting && <Download size={16} strokeWidth={1.75} aria-hidden="true" />}
            {exporting ? 'Generando PDF...' : 'Exportar PDF'}
          </Button>
        }
      />

      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <label>
            <span className="mb-1.5 block text-xs font-medium text-zinc-500">Desde</span>
            <input
              type="date"
              value={fromInput}
              max={toInput || undefined}
              onChange={(event) => {
                setFromInput(event.target.value);
                setRangeError(null);
              }}
              className="h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-800 outline-none transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10"
            />
          </label>

          <label>
            <span className="mb-1.5 block text-xs font-medium text-zinc-500">Hasta</span>
            <input
              type="date"
              value={toInput}
              min={fromInput || undefined}
              onChange={(event) => {
                setToInput(event.target.value);
                setRangeError(null);
              }}
              className="h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-800 outline-none transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10"
            />
          </label>

          <Button onClick={handleApplyRange}>
            <RefreshCw size={15} strokeWidth={1.75} aria-hidden="true" />
            Aplicar período
          </Button>

          <p className="text-xs text-zinc-500">
            El PDF y todos los gráficos usan el mismo rango, con el día final incluido completo.
          </p>
        </div>

        {rangeError && (
          <Alert variant="error" className="mt-3">
            {rangeError}
          </Alert>
        )}
      </Card>

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-24 w-full rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-96 w-full rounded-xl" />
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-96 w-full rounded-xl" />
            <Skeleton className="h-96 w-full rounded-xl" />
          </div>
        </div>
      ) : hasError ? (
        <Alert
          variant="error"
          title="No se pudieron cargar los reportes"
          action={
            <Button variant="outline" size="sm" onClick={handleRetry}>
              Reintentar
            </Button>
          }
        >
          Revisá la conexión e intentá nuevamente. El rango seleccionado no se perdió.
        </Alert>
      ) : (
        <div id="report-content" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2 px-1">
            <div>
              <h2 className="text-base font-semibold text-zinc-950">Resumen del período</h2>
              <p className="text-xs text-zinc-500">
                {formatDateInput(range.from)} — {formatDateInput(range.to)}
              </p>
            </div>
            {topBranch && (
              <p className="text-xs text-zinc-500">
                Sucursal con mayores ingresos: <span className="font-medium text-zinc-800">{topBranch.branchName}</span>
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Ingresos del período"
              value={format(totalRevenue)}
              detail={`${totalSales} venta${totalSales === 1 ? '' : 's'} registradas`}
              icon={TrendingUp}
            />
            <KpiCard
              label="Unidades vendidas"
              value={unitsSold.toLocaleString('es-BO')}
              detail={`${products.length} producto${products.length === 1 ? '' : 's'} con ventas`}
              icon={ShoppingCart}
            />
            <KpiCard
              label="Valor de inventario"
              value={format(inventoryValue)}
              detail={`${inventory.length} producto${inventory.length === 1 ? '' : 's'} en stock`}
              icon={Package}
            />
            <KpiCard
              label="Mejor sucursal"
              value={topBranch ? topBranch.branchName : 'Sin ventas'}
              detail={topBranch ? format(topBranch.totalAmount) : 'Sin datos en el período'}
              icon={Building2}
            />
          </div>

          <Card className="p-4 sm:p-5">
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-zinc-900">Ventas por período</h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Cantidad de ventas (eje izquierdo) e ingresos (eje derecho) por día.
              </p>
            </div>
            {sales.length > 0 ? (
              <SalesLineChart data={sales} />
            ) : (
              <EmptyState
                title="Sin ventas en el período"
                description="Cambiá el rango de fechas para ver actividad de ventas."
                className="py-10"
              />
            )}
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-4 sm:p-5">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-zinc-900">Productos más vendidos</h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Unidades e ingresos por producto, hasta 10 etiquetas.
                </p>
              </div>
              {products.length > 0 ? (
                <TopProductsBarChart data={products} />
              ) : (
                <EmptyState
                  title="Sin productos vendidos"
                  description="No hay ventas de productos en el período seleccionado."
                  className="py-10"
                />
              )}
            </Card>

            <Card className="p-4 sm:p-5">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-zinc-900">Comparativa por sucursal</h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Ventas e ingresos por sucursal, ordenadas por ingresos.
                </p>
              </div>
              {sortedBranches.length > 0 ? (
                <BranchComparisonBarChart data={sortedBranches} />
              ) : (
                <EmptyState
                  title="Sin ventas por sucursal"
                  description="No hay actividad de sucursales en el período seleccionado."
                  className="py-10"
                />
              )}
            </Card>
          </div>

          <Card className="p-4 sm:p-5">
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-zinc-900">Valorización de stock</h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Valor del inventario al cierre del período por producto, ordenado por valor.
              </p>
            </div>
            {topInventory.length > 0 ? (
              <StockValueBarChart data={topInventory} />
            ) : (
              <EmptyState
                title="Sin stock registrado"
                description="Cuando existan existencias en las sucursales aparecerán acá."
                className="py-10"
              />
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
