import { Fragment, useState, type ReactNode } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getExpandedRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ExpandedState,
  type OnChangeFn,
  type PaginationState,
  type SortingState,
} from '@tanstack/react-table';
import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  ChevronLeft,
  ChevronRight,
  Inbox,
} from 'lucide-react';
import { cn } from '@/utils/cn';
import { Alert } from './Alert';
import { Button } from './Button';
import { Card } from './Card';
import { EmptyState } from './EmptyState';
import { TableSkeleton } from './Skeleton';

interface ManualPagination {
  pageIndex: number;
  pageSize: number;
  pageCount: number;
  total?: number;
  onPageChange: (pageIndex: number) => void;
}

interface DataTableProps<TData> {
  columns: ColumnDef<TData>[];
  data: TData[];
  ariaLabel?: string;
  initialSorting?: SortingState;
  enableSorting?: boolean;
  isLoading?: boolean;
  isFetching?: boolean;
  error?: ReactNode;
  onRetry?: () => void;
  manualPagination?: ManualPagination;
  initialPageSize?: number;
  emptyState?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  maxHeightClass?: string;
  className?: string;
  getRowId?: (row: TData, index: number) => string;
  renderExpanded?: (row: TData) => ReactNode;
  getRowCanExpand?: (row: TData) => boolean;
}

const HIDE_BELOW_CLASSES = {
  sm: 'hidden sm:table-cell',
  md: 'hidden md:table-cell',
  lg: 'hidden lg:table-cell',
  xl: 'hidden xl:table-cell',
} as const;

const ALIGN_CLASSES = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
} as const;

export function DataTable<TData>({
  columns,
  data,
  ariaLabel,
  initialSorting = [],
  enableSorting = true,
  isLoading = false,
  isFetching = false,
  error,
  onRetry,
  manualPagination,
  initialPageSize = 10,
  emptyState,
  emptyTitle = 'No hay resultados',
  emptyDescription = 'No se encontraron registros para los filtros actuales.',
  maxHeightClass = 'max-h-[70vh]',
  className,
  getRowId,
  renderExpanded,
  getRowCanExpand,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  const [expanded, setExpanded] = useState<ExpandedState>({});
  const [internalPagination, setInternalPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: initialPageSize,
  });

  const paginationState: PaginationState = manualPagination
    ? {
        pageIndex: manualPagination.pageIndex,
        pageSize: manualPagination.pageSize,
      }
    : internalPagination;

  const onPaginationChange: OnChangeFn<PaginationState> = (updater) => {
    const next =
      typeof updater === 'function' ? updater(paginationState) : updater;
    if (manualPagination) {
      manualPagination.onPageChange(next.pageIndex);
    } else {
      setInternalPagination(next);
    }
  };

  const canSort = enableSorting && !manualPagination;

  const table = useReactTable({
    data,
    columns,
    state: { sorting, pagination: paginationState, expanded },
    onSortingChange: setSorting,
    onPaginationChange,
    onExpandedChange: setExpanded,
    enableSorting: canSort,
    manualPagination: Boolean(manualPagination),
    pageCount: manualPagination?.pageCount,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: manualPagination ? undefined : getPaginationRowModel(),
    getExpandedRowModel: renderExpanded ? getExpandedRowModel() : undefined,
    getRowCanExpand: renderExpanded
      ? (row) => (getRowCanExpand ? getRowCanExpand(row.original) : true)
      : undefined,
    getRowId,
  });

  const rows = table.getRowModel().rows;
  const totalCount =
    manualPagination?.total ?? table.getFilteredRowModel().rows.length;
  const pageCount = Math.max(
    1,
    manualPagination?.pageCount ?? table.getPageCount()
  );
  const pageIndex = paginationState.pageIndex;
  const pageSize = paginationState.pageSize;
  const startItem = totalCount === 0 ? 0 : pageIndex * pageSize + 1;
  const visibleCount = manualPagination
    ? rows.length
    : Math.min(pageSize, Math.max(0, totalCount - pageIndex * pageSize));
  const endItem = startItem + Math.max(0, visibleCount - 1);
  const columnCount = table.getAllLeafColumns().length;

  return (
    <Card className={cn('overflow-hidden', className)}>
      {error && rows.length === 0 ? (
        <div className="p-4">
          <Alert
            variant="error"
            action={
              onRetry ? (
                <Button variant="outline" size="sm" onClick={onRetry}>
                  Reintentar
                </Button>
              ) : undefined
            }
          >
            {error}
          </Alert>
        </div>
      ) : (
        <>
          <div className={cn('overflow-auto', maxHeightClass)}>
            <table
              aria-label={ariaLabel}
              className="min-w-full border-separate border-spacing-0 text-sm"
            >
              <thead>
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => {
                      const meta = header.column.columnDef.meta;
                      const sortState = header.column.getIsSorted();
                      const headerContent = header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          );

                      return (
                        <th
                          key={header.id}
                          scope="col"
                          aria-sort={
                            canSort && sortState
                              ? sortState === 'asc'
                                ? 'ascending'
                                : 'descending'
                              : undefined
                          }
                          className={cn(
                            'sticky top-0 z-10 border-b border-zinc-200 bg-zinc-50/95 px-3 py-2.5 text-xs font-medium text-zinc-500 backdrop-blur first:pl-4 last:pr-4',
                            ALIGN_CLASSES[meta?.align ?? 'left'],
                            meta?.hideBelow && HIDE_BELOW_CLASSES[meta.hideBelow],
                            meta?.headerClassName
                          )}
                        >
                          {header.column.getCanSort() ? (
                            <button
                              type="button"
                              onClick={header.column.getToggleSortingHandler()}
                              className={cn(
                                'inline-flex items-center gap-1.5 rounded-md text-zinc-500 transition hover:text-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900',
                                meta?.align === 'right' && 'justify-end',
                                meta?.align === 'center' && 'justify-center'
                              )}
                            >
                              {headerContent}
                              {sortState === 'asc' ? (
                                <ArrowUp size={12} strokeWidth={1.75} aria-hidden="true" />
                              ) : sortState === 'desc' ? (
                                <ArrowDown size={12} strokeWidth={1.75} aria-hidden="true" />
                              ) : (
                                <ChevronsUpDown
                                  size={12}
                                  strokeWidth={1.75}
                                  className="text-zinc-300"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          ) : (
                            headerContent
                          )}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>

              <tbody className={cn(isFetching && !isLoading && 'opacity-60 transition-opacity')}>
                {isLoading && rows.length === 0 && (
                  <TableSkeleton rows={5} columns={Math.max(1, columnCount)} />
                )}

                {!isLoading &&
                  rows.map((row) => (
                    <Fragment key={row.id}>
                      <tr className="transition-colors hover:bg-zinc-50/70">
                        {row.getVisibleCells().map((cell) => {
                          const meta = cell.column.columnDef.meta;
                          return (
                            <td
                              key={cell.id}
                              className={cn(
                                'border-b border-zinc-100 px-3 py-3 text-zinc-700 first:pl-4 last:pr-4',
                                ALIGN_CLASSES[meta?.align ?? 'left'],
                                meta?.align === 'right' && 'tabular-nums',
                                meta?.hideBelow && HIDE_BELOW_CLASSES[meta.hideBelow],
                                meta?.className
                              )}
                            >
                              {flexRender(
                                cell.column.columnDef.cell,
                                cell.getContext()
                              )}
                            </td>
                          );
                        })}
                      </tr>
                      {row.getIsExpanded() && renderExpanded && (
                        <tr className="bg-zinc-50/60">
                          <td colSpan={Math.max(1, columnCount)} className="p-0">
                            {renderExpanded(row.original)}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}

                {!isLoading && rows.length === 0 && (
                  <tr>
                    <td colSpan={Math.max(1, columnCount)}>
                      {emptyState ?? (
                        <EmptyState
                          icon={<Inbox size={20} strokeWidth={1.5} aria-hidden="true" />}
                          title={emptyTitle}
                          description={emptyDescription}
                        />
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {!isLoading && totalCount > 0 && (
            <div className="flex flex-col gap-3 border-t border-zinc-200 px-4 py-3 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
              <span>
                Mostrando {startItem}–{endItem} de {totalCount}{' '}
                {totalCount === 1 ? 'resultado' : 'resultados'}
              </span>
              {pageCount > 1 && (
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => table.previousPage()}
                    disabled={!table.getCanPreviousPage() || isFetching}
                    aria-label="Página anterior"
                  >
                    <ChevronLeft size={14} strokeWidth={1.75} aria-hidden="true" />
                    Anterior
                  </Button>
                  <span className="min-w-28 text-center tabular-nums">
                    Página {Math.min(pageIndex + 1, pageCount)} de {pageCount}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => table.nextPage()}
                    disabled={!table.getCanNextPage() || isFetching}
                    aria-label="Página siguiente"
                  >
                    Siguiente
                    <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </Card>
  );
}
