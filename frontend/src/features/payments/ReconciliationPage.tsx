import { useState } from 'react';
import { isAxiosError } from 'axios';
import type { ColumnDef } from '@tanstack/react-table';
import { Link } from 'react-router-dom';
import { Download, Search } from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { useExportReconciliation, useReconciliation } from '@/hooks/usePayments';
import { useMoney } from '@/hooks/useMoney';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Alert } from '@/components/dashboard/ui/Alert';
import { DataTable } from '@/components/dashboard/ui/DataTable';
import { useToast } from '@/components/dashboard/ui/toast-context';
import type { ReconciliationRecordView } from '@/services/payments.api';

const DAY_MS = 24 * 60 * 60 * 1000;

const toISODate = (date: Date) => date.toISOString().slice(0, 10);

const describeError = (error: unknown): string => {
  if (isAxiosError(error)) {
    const code = error.response?.data?.error?.code as string | undefined;
    const messages: Record<string, string> = {
      PAYMENT_NOT_CONFIGURED:
        'Esta tienda no tiene un medio de pago activo; configurá las credenciales primero.',
      RECONCILIATION_NOT_SUPPORTED:
        'El medio de pago activo no soporta conciliación de pagos.',
      RANGE_TOO_LONG: 'El rango consultado no puede superar los 90 días.',
      INVALID_RANGE: 'La fecha de inicio debe ser anterior a la fecha de fin.',
      GATEWAY_ERROR: 'La pasarela de pagos respondió con un error. Intentá más tarde.',
      GATEWAY_UNREACHABLE: 'No se pudo contactar a la pasarela de pagos.',
    };
    if (code && messages[code]) return messages[code];
    if (!error.response) return 'No se pudo conectar con el servidor.';
  }
  return 'No se pudo cargar la conciliación.';
};

export default function ReconciliationPage() {
  const user = useAuthStore((s) => s.user);
  const { format } = useMoney();
  const toast = useToast();
  const tenantId = user?.tenantId ?? null;

  const [from, setFrom] = useState(() => toISODate(new Date(Date.now() - 30 * DAY_MS)));
  const [to, setTo] = useState(() => toISODate(new Date()));
  const [page, setPage] = useState(1);

  const reconciliation = useReconciliation(from, to, page);
  const exportMutation = useExportReconciliation();

  const records = reconciliation.data?.records ?? [];
  const meta = reconciliation.data?.meta ?? { page: 1, pageSize: 20, total: 0 };
  const totalPages = Math.max(1, Math.ceil(meta.total / meta.pageSize));

  const handleRangeChange = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };

  const columns: ColumnDef<ReconciliationRecordView>[] = [
    {
      accessorKey: 'transactionId',
      header: 'Transacción',
      cell: ({ row }) => (
        <span className="font-mono text-xs text-zinc-700">
          {row.original.transactionId || '—'}
        </span>
      ),
    },
    {
      accessorKey: 'identifier',
      header: 'Orden',
      meta: { hideBelow: 'sm' },
      cell: ({ row }) =>
        row.original.identifier ? (
          <Link
            to={`/orders/${row.original.identifier}`}
            className="font-mono text-xs text-blue-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
            title="Abrir pedido asociado"
          >
            {row.original.identifier.slice(0, 8)}
          </Link>
        ) : (
          <span className="font-mono text-xs text-zinc-500">—</span>
        ),
    },
    {
      accessorKey: 'paidAt',
      header: 'Fecha de pago',
      meta: { hideBelow: 'md' },
      cell: ({ row }) => row.original.paidAt || '—',
    },
    {
      accessorKey: 'amountPaid',
      header: 'Monto',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <span className="font-medium text-zinc-900">{format(row.original.amountPaid)}</span>
      ),
    },
    {
      accessorKey: 'paymentMethod',
      header: 'Forma de pago',
      meta: { hideBelow: 'md' },
      cell: ({ row }) => row.original.paymentMethod,
    },
  ];

  const handleExport = () => {
    exportMutation.mutate(
      { from, to },
      {
        onSuccess: () => toast.success('Exportación iniciada', 'El CSV de conciliación se descargó.'),
        onError: (error) =>
          toast.error('No se pudo exportar la conciliación', describeError(error)),
      }
    );
  };

  if (!tenantId) {
    return (
      <Alert variant="warning" title="Sesión sin tenant activo">
        Iniciá sesión con un usuario perteneciente a una tienda para consultar pagos.
      </Alert>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Conciliación de pagos"
        description="Movimientos pagados en la pasarela (máximo 90 días por consulta)."
        actions={
          <Button
            variant="outline"
            onClick={handleExport}
            loading={exportMutation.isPending}
            disabled={exportMutation.isPending || reconciliation.isFetching}
          >
            <Download size={16} strokeWidth={1.75} aria-hidden="true" />
            {exportMutation.isPending ? 'Exportando...' : 'Exportar CSV'}
          </Button>
        }
      />

      <Card className="flex flex-wrap items-end gap-4 p-4">
        <label className="space-y-1 text-sm">
          <span className="block text-xs font-medium text-zinc-500">Desde</span>
          <input
            type="date"
            value={from}
            max={to}
            onChange={(event) => handleRangeChange(setFrom)(event.target.value)}
            className="h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-800 outline-none transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10"
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="block text-xs font-medium text-zinc-500">Hasta</span>
          <input
            type="date"
            value={to}
            min={from}
            onChange={(event) => handleRangeChange(setTo)(event.target.value)}
            className="h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-800 outline-none transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10"
          />
        </label>
        <Button
          onClick={() => reconciliation.refetch()}
          loading={reconciliation.isFetching}
          disabled={reconciliation.isFetching}
        >
          {!reconciliation.isFetching && (
            <Search size={16} strokeWidth={1.75} aria-hidden="true" />
          )}
          {reconciliation.isFetching ? 'Buscando...' : 'Consultar'}
        </Button>
      </Card>

      <DataTable
        ariaLabel="Movimientos de conciliación"
        columns={columns}
        data={records}
        isLoading={reconciliation.isLoading}
        isFetching={reconciliation.isFetching}
        error={reconciliation.isError ? describeError(reconciliation.error) : undefined}
        onRetry={() => void reconciliation.refetch()}
        emptyState={
          <div className="px-4 py-10 text-center">
            <p className="text-sm font-medium text-zinc-800">Sin movimientos en el rango</p>
            <p className="mt-1 text-sm text-zinc-500">
              Probá ampliar las fechas o verificá que la pasarela tenga pagos registrados.
            </p>
          </div>
        }
        manualPagination={{
          pageIndex: Math.max(0, meta.page - 1),
          pageSize: meta.pageSize,
          pageCount: totalPages,
          total: meta.total,
          onPageChange: (pageIndex) => setPage(pageIndex + 1),
        }}
      />
    </div>
  );
}
