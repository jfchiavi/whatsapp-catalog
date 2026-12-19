import { useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { ChevronRight, Search } from 'lucide-react';
import { useAuditLogs } from '@/hooks/useAudit';
import { useDebounce } from '@/hooks/useDebounce';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Badge, type BadgeVariant } from '@/components/dashboard/ui/Badge';
import { Input, Select } from '@/components/dashboard/ui/Field';
import { DataTable } from '@/components/dashboard/ui/DataTable';
import type { AuditAction, AuditLogData } from '@/services/audit.api';

const PAGE_SIZE = 15;

const ACTION_LABELS: Record<AuditAction, string> = {
  CREATE: 'Creado',
  UPDATE: 'Actualizado',
  DELETE: 'Eliminado',
  CONFIRM_FAILED: 'Error al confirmar',
  BILLING_FAILED: 'Error de facturación',
};

const ACTION_VARIANTS: Record<AuditAction, BadgeVariant> = {
  CREATE: 'success',
  UPDATE: 'info',
  DELETE: 'danger',
  CONFIRM_FAILED: 'warning',
  BILLING_FAILED: 'danger',
};

const ACTIONS: AuditAction[] = [
  'CREATE',
  'UPDATE',
  'DELETE',
  'CONFIRM_FAILED',
  'BILLING_FAILED',
];

export default function AuditPage() {
  const [entity, setEntity] = useState('');
  const [action, setAction] = useState<AuditAction | ''>('');
  const [entityId, setEntityId] = useState('');
  const [userId, setUserId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const debouncedEntity = useDebounce(entity, 300);
  const debouncedEntityId = useDebounce(entityId, 300);
  const debouncedUserId = useDebounce(userId, 300);

  const auditQuery = useAuditLogs({
    entity: debouncedEntity.trim() || undefined,
    action: action || undefined,
    entityId: debouncedEntityId.trim() || undefined,
    userId: debouncedUserId.trim() || undefined,
    from: dateFrom ? `${dateFrom}T00:00:00.000Z` : undefined,
    to: dateTo ? `${dateTo}T23:59:59.999Z` : undefined,
    page,
    pageSize: PAGE_SIZE,
  });

  const logs = auditQuery.data?.logs ?? [];
  const meta = auditQuery.data?.meta ?? { page, pageSize: PAGE_SIZE, total: 0 };
  const totalPages = Math.max(1, Math.ceil(meta.total / meta.pageSize));
  const hasFilters = Boolean(
    entity || action || entityId || userId || dateFrom || dateTo
  );

  const columns: ColumnDef<AuditLogData>[] = [
    {
      accessorKey: 'createdAt',
      header: 'Fecha',
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-xs text-zinc-500">
          {new Date(row.original.createdAt).toLocaleString('es-BO')}
        </span>
      ),
    },
    {
      id: 'user',
      accessorFn: (log) => log.user?.name ?? log.userId ?? 'Sistema',
      header: 'Usuario',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-zinc-900">
            {row.original.user?.name ?? (row.original.userId ? 'Usuario' : 'Sistema')}
          </p>
          {row.original.user?.email && (
            <p className="text-xs text-zinc-500">{row.original.user.email}</p>
          )}
          {!row.original.user && row.original.userId && (
            <p className="font-mono text-xs text-zinc-400">
              {row.original.userId.slice(0, 8)}
            </p>
          )}
        </div>
      ),
    },
    {
      accessorKey: 'action',
      header: 'Acción',
      cell: ({ row }) => (
        <Badge variant={ACTION_VARIANTS[row.original.action] ?? 'neutral'}>
          {ACTION_LABELS[row.original.action] ?? row.original.action}
        </Badge>
      ),
    },
    {
      accessorKey: 'entity',
      header: 'Entidad',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-zinc-900">{row.original.entity}</p>
          {row.original.entityId && (
            <p className="max-w-40 truncate font-mono text-xs text-zinc-400">
              {row.original.entityId}
            </p>
          )}
        </div>
      ),
    },
    {
      id: 'changes',
      header: '',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => row.toggleExpanded()}
          aria-expanded={row.getIsExpanded()}
        >
          <ChevronRight
            size={14}
            strokeWidth={1.75}
            aria-hidden="true"
            className={`transition-transform ${row.getIsExpanded() ? 'rotate-90' : ''}`}
          />
          {row.getIsExpanded() ? 'Ocultar detalle' : 'Ver detalle'}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Auditoría"
        description="Revisá operaciones registradas del tenant con filtros por entidad, acción, usuario, referencia y fechas."
      />

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="relative">
            <span className="sr-only">Filtrar por entidad</span>
            <Search
              size={16}
              strokeWidth={1.75}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <Input
              value={entity}
              onChange={(event) => {
                setEntity(event.target.value);
                setPage(1);
              }}
              placeholder="Entidad (Product, User...)"
              className="pl-9"
            />
          </label>

          <label>
            <span className="sr-only">Filtrar por acción</span>
            <Select
              value={action}
              onChange={(event) => {
                setAction(event.target.value as AuditAction | '');
                setPage(1);
              }}
            >
              <option value="">Todas las acciones</option>
              {ACTIONS.map((value) => (
                <option key={value} value={value}>
                  {ACTION_LABELS[value]}
                </option>
              ))}
            </Select>
          </label>

          <label>
            <span className="sr-only">Filtrar por ID de entidad</span>
            <Input
              value={entityId}
              onChange={(event) => {
                setEntityId(event.target.value);
                setPage(1);
              }}
              placeholder="ID de entidad"
            />
          </label>

          <label>
            <span className="sr-only">Filtrar por ID de usuario</span>
            <Input
              value={userId}
              onChange={(event) => {
                setUserId(event.target.value);
                setPage(1);
              }}
              placeholder="ID de usuario"
            />
          </label>

          <label>
            <span className="sr-only">Desde</span>
            <Input
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(event) => {
                setDateFrom(event.target.value);
                setPage(1);
              }}
              aria-label="Fecha desde"
            />
          </label>

          <label>
            <span className="sr-only">Hasta</span>
            <Input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => {
                setDateTo(event.target.value);
                setPage(1);
              }}
              aria-label="Fecha hasta"
            />
          </label>
        </div>

        {hasFilters && (
          <div className="mt-3 flex justify-end border-t border-zinc-100 pt-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setEntity('');
                setAction('');
                setEntityId('');
                setUserId('');
                setDateFrom('');
                setDateTo('');
                setPage(1);
              }}
            >
              Limpiar filtros
            </Button>
          </div>
        )}
      </Card>

      <DataTable
        ariaLabel="Registro de auditoría"
        columns={columns}
        data={logs}
        getRowId={(log) => log.id}
        isLoading={auditQuery.isLoading}
        isFetching={auditQuery.isFetching}
        enableSorting={false}
        error={
          auditQuery.isError
            ? 'No se pudieron cargar los registros de auditoría. Revisá la conexión e intentá nuevamente.'
            : undefined
        }
        onRetry={() => void auditQuery.refetch()}
        emptyTitle="No hay registros de auditoría"
        emptyDescription={
          hasFilters
            ? 'Probá ajustar o limpiar los filtros aplicados.'
            : 'Las operaciones auditadas del tenant aparecerán acá.'
        }
        manualPagination={{
          pageIndex: Math.max(0, meta.page - 1),
          pageSize: meta.pageSize,
          pageCount: totalPages,
          total: meta.total,
          onPageChange: (pageIndex) => setPage(pageIndex + 1),
        }}
        renderExpanded={(log) => (
          <div className="border-t border-zinc-200 bg-white p-4">
            <p className="mb-2 text-xs font-medium text-zinc-500">
              {log.entity} · {log.entityId ?? log.id}
            </p>
            <pre className="max-h-80 overflow-auto rounded-lg bg-zinc-950 p-4 text-xs leading-5 text-zinc-100">
              {log.changes ? JSON.stringify(log.changes, null, 2) : 'Sin detalle de cambios'}
            </pre>
          </div>
        )}
      />
    </div>
  );
}
