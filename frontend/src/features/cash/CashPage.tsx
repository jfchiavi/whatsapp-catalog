import { useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { useCashReport, useExportCashReport } from '@/hooks/useCash';
import { useMoney } from '@/hooks/useMoney';
import { useBranches } from '@/hooks/useBranches';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Download } from 'lucide-react';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { Badge } from '@/components/dashboard/ui/Badge';
import { Input, Select } from '@/components/dashboard/ui/Field';
import { DataTable } from '@/components/dashboard/ui/DataTable';
import { Link } from 'react-router-dom';
import type { CashPaymentRecord } from '@/services/cash.api';

export default function CashPage() {
  const { format } = useMoney();
  const toast = useToast();
  const exportCash = useExportCashReport();
  const { data: branches = [] } = useBranches();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [branchId, setBranchId] = useState('');
  const [method, setMethod] = useState('');
  const [page, setPage] = useState(1);
  const query = useCashReport({ from: from || undefined, to: to || undefined, branchId: branchId || undefined, method: method || undefined, page, pageSize: 15 });
  const report = query.data;
  const currencySummaries = report?.summary.byCurrency ?? [];
  const displaySummaries = currencySummaries.length > 0
    ? currencySummaries
    : [{ currencyCode: null, captured: 0, refunded: 0, net: 0, pending: 0 }];
  const columns: ColumnDef<CashPaymentRecord>[] = [
    { accessorKey: 'paidAt', header: 'Fecha', cell: ({ row }) => <span className="text-xs text-zinc-500">{new Date(row.original.paidAt ?? row.original.createdAt).toLocaleString('es-BO')}</span> },
    { accessorKey: 'method', header: 'Método', cell: ({ row }) => <Badge variant="info">{row.original.method}</Badge> },
    { accessorKey: 'status', header: 'Estado', cell: ({ row }) => <Badge variant={row.original.status === 'COMPLETED' ? 'success' : row.original.status === 'REFUNDED' ? 'neutral' : 'warning'}>{row.original.status}</Badge> },
    { id: 'order', header: 'Orden', cell: ({ row }) => row.original.order ? <Link className="text-blue-700 hover:underline" to={`/orders/${row.original.order.id}`}>#{row.original.order.id.slice(0,8)} · {row.original.order.channel}</Link> : '—' },
    { accessorKey: 'branch', header: 'Sucursal', meta: { hideBelow: 'md' }, cell: ({ row }) => row.original.branch?.name ?? '—' },
    { accessorKey: 'amount', header: 'Importe', meta: { align: 'right' }, cell: ({ row }) => <span className="font-medium tabular-nums">{format(row.original.amount, { currencyCode: row.original.currencyCode })}</span> },
  ];
  return (
    <div className="space-y-5">
      <PageHeader title="Caja" description="Movimientos de cobros y reembolsos registrados en Payment." actions={<Button variant="outline" loading={exportCash.isPending} onClick={() => exportCash.mutate({ from: from || undefined, to: to || undefined, branchId: branchId || undefined, method: method || undefined }, { onSuccess: () => toast.success('Exportación iniciada'), onError: () => toast.error('No se pudo exportar la caja') })}><Download size={15} />Exportar CSV</Button>} />
      <Card className="p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input aria-label="Desde" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
        <Input aria-label="Hasta" type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
        <Select aria-label="Sucursal" value={branchId} onChange={(e) => { setBranchId(e.target.value); setPage(1); }}><option value="">Todas las sucursales</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
        <Select aria-label="Método" value={method} onChange={(e) => { setMethod(e.target.value); setPage(1); }}><option value="">Todos los métodos</option>{['CASH','TRANSFER','CARD','QR_GATEWAY','OTHER'].map((m) => <option key={m} value={m}>{m}</option>)}</Select>
      </Card>
      <div className="space-y-4">
        {displaySummaries.map((summary) => (
          <div key={summary.currencyCode ?? 'default'} className="space-y-2">
            {currencySummaries.length > 1 && (
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{summary.currencyCode}</p>
            )}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="p-4"><p className="text-xs text-zinc-500">Capturado</p><p className="mt-1 text-2xl font-semibold tabular-nums">{format(summary.captured, { currencyCode: summary.currencyCode })}</p></Card>
              <Card className="p-4"><p className="text-xs text-zinc-500">Reembolsado</p><p className="mt-1 text-2xl font-semibold tabular-nums">{format(summary.refunded, { currencyCode: summary.currencyCode })}</p></Card>
              <Card className="p-4"><p className="text-xs text-zinc-500">Neto</p><p className="mt-1 text-2xl font-semibold tabular-nums">{format(summary.net, { currencyCode: summary.currencyCode })}</p></Card>
              <Card className="p-4"><p className="text-xs text-zinc-500">Pendiente</p><p className="mt-1 text-2xl font-semibold tabular-nums">{format(summary.pending, { currencyCode: summary.currencyCode })}</p></Card>
            </div>
          </div>
        ))}
      </div>
      <DataTable ariaLabel="Movimientos de caja" columns={columns} data={report?.records ?? []} getRowId={(r) => r.id} isLoading={query.isLoading} isFetching={query.isFetching} enableSorting={false} error={query.isError ? 'No se pudo cargar la caja.' : undefined} onRetry={() => void query.refetch()} emptyTitle="Sin movimientos de caja" manualPagination={{ pageIndex: Math.max(0, (report?.meta.page ?? 1) - 1), pageSize: report?.meta.pageSize ?? 15, pageCount: Math.max(1, Math.ceil((report?.meta.total ?? 0) / (report?.meta.pageSize ?? 15))), total: report?.meta.total ?? 0, onPageChange: (i) => setPage(i + 1) }} />
    </div>
  );
}
