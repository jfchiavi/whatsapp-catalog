import { useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import {
  useExportProducts,
  useExportSales,
  useImportProducts,
  useImportStock,
  usePreviewProductsImport,
  usePreviewStockImport,
} from '@/hooks/useImportExport';
import { useMoney } from '@/hooks/useMoney';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Badge } from '@/components/dashboard/ui/Badge';
import { Alert } from '@/components/dashboard/ui/Alert';
import { DataTable } from '@/components/dashboard/ui/DataTable';
import { ConfirmDialog } from '@/components/dashboard/ui/Dialog';
import { useToast } from '@/components/dashboard/ui/toast-context';
import {
  downloadCsv,
  downloadImportTemplate,
  type ImportPreview,
  type ImportRowError,
  type ImportSummary,
  type ProductImportPreviewRow,
  type StockImportPreviewRow,
} from '@/services/import-export.api';
import { describeOperationError } from '@/utils/operationErrors';

type ImportKind = 'products' | 'stock';
type WizardStep = 'upload' | 'preview' | 'result';

function escapeCsvValue(value: string) {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function downloadErrors(errors: ImportRowError[], kind: ImportKind) {
  const csv = [
    'row,message',
    ...errors.map(
      (error) =>
        `${error.row},${escapeCsvValue(error.message)}`
    ),
  ].join('\n');
  downloadCsv(csv, `${kind === 'products' ? 'productos' : 'stock'}-errores.csv`);
}

function ErrorsPanel({
  errors,
  kind,
}: {
  errors: ImportRowError[];
  kind: ImportKind;
}) {
  if (errors.length === 0) return null;
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900">
            Errores de validación ({errors.length})
          </h3>
          <p className="mt-0.5 text-xs text-zinc-500">
            Las filas con error no se importarán.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => downloadErrors(errors, kind)}
        >
          <Download size={14} strokeWidth={1.75} aria-hidden="true" />
          Descargar errores CSV
        </Button>
      </div>
      <ul className="mt-3 max-h-48 space-y-1 overflow-y-auto rounded-lg border border-red-100 bg-red-50 p-3 text-xs text-red-700">
        {errors.map((error, index) => (
          <li key={`${error.row}-${index}`}>
            <span className="font-medium">Fila {error.row}:</span> {error.message}
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function ImportPage() {
  const toast = useToast();
  const { format } = useMoney();
  const previewProducts = usePreviewProductsImport();
  const previewStock = usePreviewStockImport();
  const importProducts = useImportProducts();
  const importStock = useImportStock();
  const exportProducts = useExportProducts();
  const exportSales = useExportSales();

  const [kind, setKind] = useState<ImportKind>('products');
  const [step, setStep] = useState<WizardStep>('upload');
  const [fileName, setFileName] = useState('');
  const [csv, setCsv] = useState('');
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const isPreviewing =
    kind === 'products' ? previewProducts.isPending : previewStock.isPending;
  const isImporting =
    kind === 'products' ? importProducts.isPending : importStock.isPending;

  const resetWizard = (nextKind: ImportKind = kind) => {
    setKind(nextKind);
    setStep('upload');
    setFileName('');
    setCsv('');
    setPreview(null);
    setSummary(null);
    setErrorMessage(null);
    setConfirmOpen(false);
  };

  const handleTemplateDownload = async () => {
    try {
      await downloadImportTemplate(kind);
    } catch (error) {
      toast.error(
        'No se pudo descargar la plantilla',
        describeOperationError(error, 'Intentá nuevamente.')
      );
    }
  };

  const handleFile = async (selectedFile: File | undefined) => {
    if (!selectedFile) return;
    setErrorMessage(null);
    setSummary(null);
    setFileName(selectedFile.name);
    const text = await selectedFile.text();
    setCsv(text);

    try {
      const result =
        kind === 'products'
          ? await previewProducts.mutateAsync(text)
          : await previewStock.mutateAsync(text);
      setPreview(result);
      setStep('preview');
    } catch (error) {
      const message = describeOperationError(
        error,
        'No se pudo validar el archivo. Revisá el formato del CSV.'
      );
      setPreview(null);
      setErrorMessage(message);
      setStep('upload');
      toast.error('No se pudo validar el archivo', message);
    }
  };

  const handleConfirmImport = async () => {
    setConfirmOpen(false);
    if (!preview || !csv) return;
    setErrorMessage(null);

    try {
      const result =
        kind === 'products'
          ? await importProducts.mutateAsync(csv)
          : await importStock.mutateAsync(csv);
      setSummary(result);
      setStep('result');
      toast.success(
        'Importación completada',
        result.errors.length === 0
          ? 'Todas las filas se procesaron correctamente.'
          : `Se procesaron las filas válidas con ${result.errors.length} error${result.errors.length === 1 ? '' : 'es'}.`
      );
    } catch (error) {
      const message = describeOperationError(
        error,
        'No se pudo completar la importación.'
      );
      setErrorMessage(message);
      toast.error('No se pudo completar la importación', message);
    }
  };

  const productColumns: ColumnDef<ProductImportPreviewRow>[] = [
    {
      accessorKey: 'row',
      header: 'Fila',
      meta: { align: 'right' },
      cell: ({ row }) => <span className="tabular-nums text-zinc-500">{row.original.row}</span>,
    },
    {
      accessorKey: 'status',
      header: 'Acción',
      cell: ({ row }) => (
        <Badge variant={row.original.status === 'create' ? 'success' : 'info'}>
          {row.original.status === 'create' ? 'Crear' : 'Actualizar'}
        </Badge>
      ),
    },
    {
      accessorKey: 'name',
      header: 'Producto',
      cell: ({ row }) => (
        <span className="font-medium text-zinc-900">{row.original.name}</span>
      ),
    },
    {
      accessorKey: 'sku',
      header: 'SKU',
      cell: ({ row }) => (
        <span className="font-mono text-xs text-zinc-600">{row.original.sku}</span>
      ),
    },
    {
      accessorKey: 'price',
      header: 'Precio',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <span className="tabular-nums">
          {row.original.status === 'update' && row.original.currentPrice !== undefined
            ? `${format(row.original.currentPrice)} → ${format(row.original.price)}`
            : format(row.original.price)}
        </span>
      ),
    },
    {
      accessorKey: 'cost',
      header: 'Costo',
      meta: { align: 'right', hideBelow: 'sm' },
      cell: ({ row }) => (
        <span className="tabular-nums text-zinc-600">
          {row.original.status === 'update' && row.original.currentCost !== undefined
            ? `${format(row.original.currentCost)} → ${format(row.original.cost)}`
            : format(row.original.cost)}
        </span>
      ),
    },
  ];

  const stockColumns: ColumnDef<StockImportPreviewRow>[] = [
    {
      accessorKey: 'row',
      header: 'Fila',
      meta: { align: 'right' },
      cell: ({ row }) => <span className="tabular-nums text-zinc-500">{row.original.row}</span>,
    },
    {
      accessorKey: 'sku',
      header: 'SKU',
      cell: ({ row }) => (
        <span className="font-mono text-xs text-zinc-800">{row.original.sku}</span>
      ),
    },
    {
      accessorKey: 'branchName',
      header: 'Sucursal',
      cell: ({ row }) => (
        <div>
          <p className="text-zinc-800">{row.original.branchName}</p>
          <p className="font-mono text-[11px] text-zinc-400">{row.original.branchId}</p>
        </div>
      ),
    },
    {
      accessorKey: 'currentStock',
      header: 'Stock actual',
      meta: { align: 'right', hideBelow: 'sm' },
      cell: ({ row }) => (
        <span className="tabular-nums text-zinc-600">{row.original.currentStock}</span>
      ),
    },
    {
      accessorKey: 'delta',
      header: 'Delta',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <Badge variant={row.original.delta > 0 ? 'success' : row.original.delta < 0 ? 'danger' : 'neutral'}>
          {row.original.delta > 0 ? `+${row.original.delta}` : row.original.delta}
        </Badge>
      ),
    },
    {
      accessorKey: 'resultingStock',
      header: 'Stock resultante',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <span className="font-semibold tabular-nums text-zinc-950">
          {row.original.resultingStock}
        </span>
      ),
    },
  ];

  const previewErrors = preview?.errors ?? [];
  const previewValidRows = preview?.rows.length ?? 0;

  const confirmDescription = preview
    ? preview.kind === 'products'
      ? `Se procesarán ${preview.summary.create + preview.summary.update} filas válidas (${preview.summary.create} creaciones y ${preview.summary.update} actualizaciones). ${preview.summary.errors} fila${preview.summary.errors === 1 ? '' : 's'} con error se omitirán.`
      : `Se aplicarán ${preview.summary.valid} ajustes de stock: aumentos +${preview.summary.positiveDelta}, disminuciones ${preview.summary.negativeDelta}, delta neto ${preview.summary.netDelta >= 0 ? '+' : ''}${preview.summary.netDelta}. ${preview.summary.errors} fila${preview.summary.errors === 1 ? '' : 's'} con error se omitirán.`
    : '';

  const summaryErrors = summary?.errors ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Importar / Exportar"
        description="Validá el archivo antes de confirmar, revisá los deltas de stock y descargá los errores."
      />

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex w-fit gap-1 rounded-lg bg-zinc-100 p-1">
            {(['products', 'stock'] as ImportKind[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => resetWizard(option)}
                disabled={isPreviewing || isImporting}
                aria-pressed={kind === option}
                className={`min-h-8 rounded-md px-3 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 ${
                  kind === option
                    ? 'bg-white text-zinc-950 shadow-xs'
                    : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                {option === 'products' ? 'Productos' : 'Stock'}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
            <Badge variant={step === 'upload' ? 'info' : 'neutral'}>1 · Archivo</Badge>
            <Badge variant={step === 'preview' ? 'info' : 'neutral'}>2 · Revisión</Badge>
            <Badge variant={step === 'result' ? 'info' : 'neutral'}>3 · Resultado</Badge>
          </div>
        </div>
      </Card>

      {errorMessage && (
        <Alert variant="error" title="No se pudo completar la importación">
          {errorMessage}
        </Alert>
      )}

      {step === 'upload' && (
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-zinc-950">
                {kind === 'products' ? 'Importar productos desde CSV' : 'Importar ajustes de stock desde CSV'}
              </h2>
              <p className="mt-1 text-sm text-zinc-500">
                {kind === 'products'
                  ? 'Columnas requeridas: name, sku, price, cost. Opcionales: attributes, imageUrl, batch, expirationDate.'
                  : 'Columnas requeridas: sku, branchId, quantity (delta entero positivo o negativo).'}
              </p>
            </div>
            <Button variant="outline" onClick={() => void handleTemplateDownload()}>
              <Download size={15} strokeWidth={1.75} aria-hidden="true" />
              Descargar plantilla
            </Button>
          </div>

          <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50/60 p-6 text-center">
            <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-white text-zinc-500 shadow-xs">
              <Upload size={20} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-medium text-zinc-800">
              {isPreviewing ? 'Validando archivo...' : 'Seleccioná un archivo CSV'}
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Primero se valida y se muestra el preview; todavía no se modifica ningún dato.
            </p>
            <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
              <FileSpreadsheet size={16} strokeWidth={1.75} aria-hidden="true" />
              Seleccionar archivo
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                disabled={isPreviewing}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  void handleFile(file);
                }}
              />
            </label>
          </div>
        </Card>
      )}

      {step === 'preview' && preview && (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-zinc-950">
                  Revisión de importación
                </h2>
                <p className="mt-1 text-sm text-zinc-500">{fileName}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() => resetWizard(kind)}
                  disabled={isImporting}
                >
                  <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
                  Cambiar archivo
                </Button>
                <Button
                  onClick={() => setConfirmOpen(true)}
                  loading={isImporting}
                  disabled={previewValidRows === 0 || isImporting}
                >
                  {!isImporting && (
                    <CheckCircle2 size={15} strokeWidth={1.75} aria-hidden="true" />
                  )}
                  {isImporting ? 'Importando...' : 'Confirmar importación'}
                </Button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {preview.kind === 'products' ? (
                <>
                  <Badge variant="neutral">Total {preview.summary.total}</Badge>
                  <Badge variant="success">Crear {preview.summary.create}</Badge>
                  <Badge variant="info">Actualizar {preview.summary.update}</Badge>
                  {preview.summary.errors > 0 && (
                    <Badge variant="danger">Errores {preview.summary.errors}</Badge>
                  )}
                </>
              ) : (
                <>
                  <Badge variant="neutral">Total {preview.summary.total}</Badge>
                  <Badge variant="success">Válidas {preview.summary.valid}</Badge>
                  {preview.summary.errors > 0 && (
                    <Badge variant="danger">Errores {preview.summary.errors}</Badge>
                  )}
                  <Badge variant="success">Aumentos +{preview.summary.positiveDelta}</Badge>
                  <Badge variant="danger">Disminuciones {preview.summary.negativeDelta}</Badge>
                  <Badge variant={preview.summary.netDelta < 0 ? 'warning' : 'info'}>
                    Delta neto {preview.summary.netDelta >= 0 ? '+' : ''}
                    {preview.summary.netDelta}
                  </Badge>
                </>
              )}
            </div>

            {preview.kind === 'stock' && (
              <Alert
                variant={preview.summary.netDelta < 0 ? 'warning' : 'info'}
                className="mt-4"
                title="Revisión explícita de deltas de stock"
              >
                Al confirmar se aplicarán {preview.summary.valid} ajustes: aumentos +
                {preview.summary.positiveDelta}, disminuciones {preview.summary.negativeDelta}, delta neto{' '}
                {preview.summary.netDelta >= 0 ? '+' : ''}
                {preview.summary.netDelta}. Verificá la columna “Stock resultante” antes de continuar.
              </Alert>
            )}

            {preview.kind === 'products' && preview.summary.update > 0 && (
              <Alert variant="info" className="mt-4" title="Filas que actualizan datos existentes">
                Las filas marcadas como “Actualizar” modifican precio, costo, atributos y datos
                del producto para el SKU existente.
              </Alert>
            )}
          </Card>

          {preview.kind === 'products' ? (
            <DataTable
              ariaLabel="Preview de importación de productos"
              columns={productColumns}
              data={preview.rows}
              getRowId={(row) => `${row.row}-${row.sku}`}
              initialPageSize={10}
              emptyTitle="No hay filas válidas para importar"
              emptyDescription="Revisá los errores y corregí el archivo antes de continuar."
            />
          ) : (
            <DataTable
              ariaLabel="Preview de importación de stock"
              columns={stockColumns}
              data={preview.rows}
              getRowId={(row) => `${row.row}-${row.sku}-${row.branchId}`}
              initialPageSize={10}
              emptyTitle="No hay ajustes válidos para importar"
              emptyDescription="Revisá los errores y corregí el archivo antes de continuar."
            />
          )}

          <ErrorsPanel errors={previewErrors} kind={kind} />
        </div>
      )}

      {step === 'result' && summary && (
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-zinc-950">
                  Resultado de la importación
                </h2>
                <p className="mt-1 text-sm text-zinc-500">{fileName}</p>
              </div>
              <Button variant="outline" onClick={() => resetWizard(kind)}>
                Importar otro archivo
              </Button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {kind === 'products' ? (
                <>
                  <Badge variant="success">Creados {summary.created}</Badge>
                  <Badge variant="info">Actualizados {summary.updated}</Badge>
                </>
              ) : (
                <Badge variant="success">Ajustes aplicados {summary.updated}</Badge>
              )}
              <Badge variant={summaryErrors.length > 0 ? 'danger' : 'neutral'}>
                Errores {summaryErrors.length}
              </Badge>
            </div>

            <Alert
              variant={summaryErrors.length > 0 ? 'warning' : 'success'}
              className="mt-4"
              title={
                summaryErrors.length > 0
                  ? 'Importación completada con observaciones'
                  : 'Importación completada'
              }
            >
              {summaryErrors.length > 0
                ? 'Las filas válidas se importaron y las filas con error se omitieron. Podés descargar el detalle de errores.'
                : 'Los datos y las vistas relacionadas quedaron actualizados.'}
            </Alert>
          </Card>

          <ErrorsPanel errors={summaryErrors} kind={kind} />
        </div>
      )}

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Exportar CSV</h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Descargá el catálogo actual o las ventas registradas.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => exportProducts.mutate()}
              loading={exportProducts.isPending}
              disabled={exportProducts.isPending}
            >
              {!exportProducts.isPending && (
                <Download size={15} strokeWidth={1.75} aria-hidden="true" />
              )}
              Exportar productos
            </Button>
            <Button
              variant="outline"
              onClick={() => exportSales.mutate({})}
              loading={exportSales.isPending}
              disabled={exportSales.isPending}
            >
              {!exportSales.isPending && (
                <Download size={15} strokeWidth={1.75} aria-hidden="true" />
              )}
              Exportar ventas
            </Button>
          </div>
        </div>
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void handleConfirmImport()}
        title="Confirmar importación"
        description={confirmDescription}
        confirmLabel="Confirmar importación"
        cancelLabel="Volver a revisar"
        variant="primary"
        loading={isImporting}
      />
    </div>
  );
}
