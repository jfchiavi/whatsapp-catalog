import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, Plus, Printer, ReceiptText } from 'lucide-react';
import { useSales } from '@/hooks/useSales';
import { useMoney } from '@/hooks/useMoney';
import { useExportSales } from '@/hooks/useImportExport';
import { RoleBasedRender } from '@/components/dashboard/auth/RoleBasedRender';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Button } from '@/components/dashboard/ui/Button';
import { DataTable } from '@/components/dashboard/ui/DataTable';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { openSaleReceipt } from '@/utils/pdfGenerator';
import { describeOperationError } from '@/utils/operationErrors';
import type { Sale } from '@/types/sales';

export default function SalesListPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const exportSales = useExportSales();
  const { list } = useSales();
  const { format } = useMoney();
  const [printingId, setPrintingId] = useState<string | null>(null);

  const handlePrint = async (sale: Sale) => {
    setPrintingId(sale.id);
    try {
      await openSaleReceipt(sale);
    } catch {
      toast.error('No se pudo generar el comprobante', 'Intentá nuevamente.');
    } finally {
      setPrintingId(null);
    }
  };

  const handleExport = () => {
    exportSales.mutate(
      {},
      {
        onSuccess: () => toast.success('Exportación iniciada', 'El CSV de ventas se descargó.'),
        onError: (error) =>
          toast.error(
            'No se pudo exportar las ventas',
            describeOperationError(error, 'Intentá nuevamente.')
          ),
      }
    );
  };

  const columns: ColumnDef<Sale>[] = [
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
      id: 'saleId',
      accessorFn: (sale) => sale.id,
      header: 'Comprobante',
      cell: ({ row }) => (
        <Link
          to={`/sales/${row.original.id}`}
          className="font-mono text-xs font-medium text-zinc-900 underline-offset-4 transition hover:text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
        >
          #{row.original.id.slice(0, 8)}
        </Link>
      ),
    },
    {
      id: 'branch',
      accessorFn: (sale) => sale.branch?.name ?? '',
      header: 'Sucursal',
      meta: { hideBelow: 'sm' },
      cell: ({ row }) => (
        <span className="text-zinc-600">{row.original.branch?.name ?? '—'}</span>
      ),
    },
    {
      id: 'seller',
      accessorFn: (sale) => sale.user?.name ?? '',
      header: 'Vendedor',
      meta: { hideBelow: 'md' },
      cell: ({ row }) => (
        <span className="text-zinc-600">{row.original.user?.name ?? 'Sistema'}</span>
      ),
    },
    {
      accessorKey: 'total',
      header: 'Total',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <span className="font-medium text-zinc-900">
          {format(row.original.total, { currencyCode: row.original.currencyCode })}
        </span>
      ),
    },
    {
      id: 'actions',
      header: '',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <div className="flex items-center justify-end gap-1">
          <Link
            to={`/sales/${row.original.id}`}
            className="inline-flex min-h-8 items-center rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          >
            Ver
          </Link>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void handlePrint(row.original)}
            loading={printingId === row.original.id}
            disabled={printingId === row.original.id}
            aria-label={`Imprimir comprobante de venta ${row.original.id.slice(0, 8)}`}
          >
            {printingId !== row.original.id && (
              <Printer size={14} strokeWidth={1.75} aria-hidden="true" />
            )}
            Imprimir
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Ventas"
        description="Consultá comprobantes, imprimí recibos y registrá ventas manuales."
        actions={
          <>
            <RoleBasedRender permission="import_export">
              <Button
                variant="outline"
                onClick={handleExport}
                loading={exportSales.isPending}
                disabled={exportSales.isPending}
              >
                {!exportSales.isPending && (
                  <Download size={16} strokeWidth={1.75} aria-hidden="true" />
                )}
                {exportSales.isPending ? 'Exportando...' : 'Exportar CSV'}
              </Button>
            </RoleBasedRender>
            <Button onClick={() => navigate('/sales/new')}>
              <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
              Nueva venta
            </Button>
          </>
        }
      />

      <DataTable
        ariaLabel="Listado de ventas"
        columns={columns}
        data={list.data ?? []}
        getRowId={(sale) => sale.id}
        isLoading={list.isLoading}
        isFetching={list.isFetching}
        error={
          list.isError
            ? 'No se pudieron cargar las ventas. Revisá la conexión e intentá nuevamente.'
            : undefined
        }
        onRetry={() => void list.refetch()}
        emptyState={
          <div className="px-4 py-12 text-center">
            <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-zinc-100 text-zinc-400">
              <ReceiptText size={20} strokeWidth={1.5} aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-semibold text-zinc-800">Todavía no hay ventas</p>
            <p className="mt-1 text-sm text-zinc-500">
              Las ventas manuales y los pedidos completados aparecerán acá.
            </p>
            <Button className="mt-4" onClick={() => navigate('/sales/new')}>
              Registrar primera venta
            </Button>
          </div>
        }
        initialPageSize={15}
      />
    </div>
  );
}
