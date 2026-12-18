import { useState } from 'react';
import {
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Inbox,
} from 'lucide-react';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '@/hooks/useNotifications';
import { PageHeader } from '@/components/dashboard/ui/PageHeader';
import { Card } from '@/components/dashboard/ui/Card';
import { Button } from '@/components/dashboard/ui/Button';
import { Badge, type BadgeVariant } from '@/components/dashboard/ui/Badge';
import { Alert } from '@/components/dashboard/ui/Alert';
import { EmptyState } from '@/components/dashboard/ui/EmptyState';
import { Skeleton } from '@/components/dashboard/ui/Skeleton';
import { useToast } from '@/components/dashboard/ui/toast-context';
import { describeOperationError } from '@/utils/operationErrors';
import type { NotificationType } from '@/services/notifications.api';

const PAGE_SIZE = 10;

const TYPE_FILTERS: { label: string; value: NotificationType | 'ALL' }[] = [
  { label: 'Todas', value: 'ALL' },
  { label: 'Stock bajo', value: 'LOW_STOCK' },
  { label: 'Pedidos nuevos', value: 'ORDER_CREATED' },
  { label: 'Pedidos actualizados', value: 'ORDER_UPDATED' },
  { label: 'Sistema', value: 'SYSTEM' },
];

const TYPE_LABELS: Record<NotificationType, string> = {
  LOW_STOCK: 'Stock bajo',
  ORDER_CREATED: 'Pedido nuevo',
  ORDER_UPDATED: 'Pedido actualizado',
  SYSTEM: 'Sistema',
};

const TYPE_VARIANTS: Record<NotificationType, BadgeVariant> = {
  LOW_STOCK: 'warning',
  ORDER_CREATED: 'info',
  ORDER_UPDATED: 'purple',
  SYSTEM: 'neutral',
};

export default function NotificationsPage() {
  const toast = useToast();
  const [typeFilter, setTypeFilter] = useState<NotificationType | 'ALL'>('ALL');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);

  const notificationsQuery = useNotifications({
    page,
    pageSize: PAGE_SIZE,
    unreadOnly,
    type: typeFilter === 'ALL' ? undefined : typeFilter,
  });
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const items = notificationsQuery.data?.notifications ?? [];
  const meta = notificationsQuery.data?.meta ?? {
    page,
    pageSize: PAGE_SIZE,
    total: 0,
    unread: 0,
  };
  const totalPages = Math.max(1, Math.ceil(meta.total / meta.pageSize));
  const startItem = meta.total === 0 ? 0 : (meta.page - 1) * meta.pageSize + 1;
  const endItem = Math.min(meta.total, startItem + Math.max(0, items.length - 1));

  const handleMarkRead = (id: string) => {
    markRead.mutate(id, {
      onSuccess: () => toast.success('Notificación marcada como leída'),
      onError: (error) =>
        toast.error(
          'No se pudo marcar como leída',
          describeOperationError(error, 'Intentá nuevamente.')
        ),
    });
  };

  const handleMarkAll = () => {
    markAllRead.mutate(undefined, {
      onSuccess: () => toast.success('Notificaciones marcadas como leídas'),
      onError: (error) =>
        toast.error(
          'No se pudieron marcar como leídas',
          describeOperationError(error, 'Intentá nuevamente.')
        ),
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notificaciones"
        description="Alertas de stock y seguimiento de pedidos del tenant."
        actions={
          <Button
            variant="outline"
            onClick={handleMarkAll}
            loading={markAllRead.isPending}
            disabled={markAllRead.isPending || meta.unread === 0}
          >
            {!markAllRead.isPending && (
              <CheckCheck size={16} strokeWidth={1.75} aria-hidden="true" />
            )}
            Marcar todas como leídas
          </Button>
        }
      />

      <Card className="space-y-4 p-4">
        <div className="flex flex-wrap gap-1 rounded-lg bg-zinc-100 p-1">
          {TYPE_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => {
                setTypeFilter(filter.value);
                setPage(1);
              }}
              aria-pressed={typeFilter === filter.value}
              className={`inline-flex min-h-8 items-center rounded-md px-3 py-1.5 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 ${
                typeFilter === filter.value
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <label className="flex w-fit items-center gap-2 text-sm text-zinc-600">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(event) => {
              setUnreadOnly(event.target.checked);
              setPage(1);
            }}
            className="size-4 rounded border-zinc-300 accent-zinc-900"
          />
          Mostrar solo no leídas
          <Badge variant={meta.unread > 0 ? 'warning' : 'neutral'}>{meta.unread} sin leer</Badge>
        </label>
      </Card>

      {notificationsQuery.isError && (
        <Alert
          variant="error"
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void notificationsQuery.refetch()}
            >
              Reintentar
            </Button>
          }
        >
          No se pudieron cargar las notificaciones.
        </Alert>
      )}

      {notificationsQuery.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : items.length === 0 && !notificationsQuery.isError ? (
        <Card>
          <EmptyState
            icon={<Inbox size={20} strokeWidth={1.5} aria-hidden="true" />}
            title="No hay notificaciones"
            description={
              typeFilter !== 'ALL' || unreadOnly
                ? 'Probá cambiar el filtro o desmarcar “solo no leídas”.'
                : 'Las alertas de stock y los cambios de pedidos aparecerán acá.'
            }
          />
        </Card>
      ) : (
        <div
          className={`space-y-2 transition-opacity ${
            notificationsQuery.isFetching && !notificationsQuery.isLoading ? 'opacity-60' : ''
          }`}
        >
          {items.map((item) => {
            const marking =
              markRead.isPending && markRead.variables === item.id;

            return (
              <Card
                key={item.id}
                className={`flex items-start justify-between gap-4 p-4 ${
                  item.read ? 'bg-zinc-50/70' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-sm font-semibold ${
                        item.read ? 'text-zinc-600' : 'text-zinc-950'
                      }`}
                    >
                      {item.title}
                    </span>
                    <Badge variant={TYPE_VARIANTS[item.type] ?? 'neutral'}>
                      {TYPE_LABELS[item.type] ?? item.type}
                    </Badge>
                    {!item.read && <Badge variant="warning">Sin leer</Badge>}
                  </div>
                  <p className="mt-1.5 text-sm leading-5 text-zinc-500">{item.message}</p>
                  <p className="mt-1.5 text-xs text-zinc-400">
                    {new Date(item.createdAt).toLocaleString('es-BO')}
                  </p>
                </div>

                {!item.read && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleMarkRead(item.id)}
                    loading={marking}
                    disabled={marking}
                    className="shrink-0"
                  >
                    Marcar leída
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {!notificationsQuery.isLoading && meta.total > 0 && (
        <Card className="flex flex-col gap-3 px-4 py-3 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
          <span>
            Mostrando {startItem}–{endItem} de {meta.total}{' '}
            {meta.total === 1 ? 'notificación' : 'notificaciones'}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={meta.page <= 1 || notificationsQuery.isFetching}
              aria-label="Página anterior"
            >
              <ChevronLeft size={14} strokeWidth={1.75} aria-hidden="true" />
              Anterior
            </Button>
            <span className="min-w-28 text-center tabular-nums">
              Página {meta.page} de {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              disabled={meta.page >= totalPages || notificationsQuery.isFetching}
              aria-label="Página siguiente"
            >
              Siguiente
              <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
