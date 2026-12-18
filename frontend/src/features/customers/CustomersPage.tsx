import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Search, UserRound } from 'lucide-react';
import { useCustomers } from '@/hooks/useCustomers';
import { useDebounce } from '@/hooks/useDebounce';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { DataTable } from '@/components/dashboard/ui/DataTable';
import type { CustomerData } from '@/services/customers.api';

const PAGE_SIZE = 10;

export default function CustomersPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search, 300);
  const customersQuery = useCustomers({
    search: debouncedSearch || undefined,
    page,
    pageSize: PAGE_SIZE,
  });

  const customers = customersQuery.data?.customers ?? [];
  const meta = customersQuery.data?.meta ?? { page: 1, pageSize: PAGE_SIZE, total: 0 };
  const totalPages = Math.max(1, Math.ceil(meta.total / meta.pageSize));

  const columns: ColumnDef<CustomerData>[] = [
    {
      accessorKey: 'name',
      header: 'Nombre',
      cell: ({ row }) => (
        <Link
          to={`/customers/${row.original.id}`}
          className="font-medium text-zinc-900 underline-offset-4 transition hover:text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
        >
          {row.original.name}
        </Link>
      ),
    },
    {
      accessorKey: 'phone',
      header: 'Teléfono',
      meta: { hideBelow: 'sm' },
      cell: ({ row }) => <span className="tabular-nums">{row.original.phone}</span>,
    },
    {
      accessorKey: 'email',
      header: 'Email',
      meta: { hideBelow: 'md' },
      cell: ({ row }) => (
        <span className="text-zinc-500">{row.original.email || '—'}</span>
      ),
    },
    {
      id: 'orders',
      header: 'Pedidos',
      meta: { align: 'right', hideBelow: 'sm' },
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">{row.original._count?.orders ?? 0}</span>
      ),
    },
    {
      accessorKey: 'createdAt',
      header: 'Alta',
      meta: { hideBelow: 'md' },
      cell: ({ row }) => (
        <span className="text-zinc-500">
          {new Date(row.original.createdAt).toLocaleDateString('es-BO')}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Clientes"
        description="Buscá clientes por nombre, teléfono o email y revisá su historial de pedidos."
      />

      <Card className="p-4">
        <label className="relative block max-w-md">
          <span className="sr-only">Buscar clientes</span>
          <Search
            size={16}
            strokeWidth={1.75}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
            aria-hidden="true"
          />
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Buscar por nombre, teléfono o email"
            className="h-10 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-3 text-sm text-zinc-800 outline-none transition placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/10"
          />
        </label>
      </Card>

      <DataTable
        ariaLabel="Listado de clientes"
        columns={columns}
        data={customers}
        isLoading={customersQuery.isLoading}
        isFetching={customersQuery.isFetching}
        enableSorting={false}
        error={
          customersQuery.isError
            ? 'No se pudieron cargar los clientes. Revisá la conexión e intentá nuevamente.'
            : undefined
        }
        onRetry={() => void customersQuery.refetch()}
        emptyState={
          <div className="px-4 py-12 text-center">
            <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-zinc-100 text-zinc-400">
              <UserRound size={20} strokeWidth={1.5} aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-semibold text-zinc-800">
              {debouncedSearch ? 'No encontramos clientes para esa búsqueda' : 'Todavía no hay clientes'}
            </p>
            <p className="mt-1 text-sm text-zinc-500">
              {debouncedSearch
                ? 'Probá con otro nombre, teléfono o email.'
                : 'Los clientes se crean automáticamente cuando confirman un pedido.'}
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
