import { useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '@/hooks/useNotifications';

const typeLabel: Record<string, string> = {
  LOW_STOCK: 'Stock',
  ORDER_CREATED: 'Pedido',
  ORDER_UPDATED: 'Pedido',
  SYSTEM: 'Sistema',
};

export const NotificationBell = () => {
  const [open, setOpen] = useState(false);
  const { data } = useNotifications({ pageSize: 20 });
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const notifications = data?.notifications ?? [];
  const unreadCount = data?.meta.unread ?? 0;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="relative flex size-9 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
        aria-label={
          unreadCount > 0
            ? `Notificaciones, ${unreadCount} sin leer`
            : 'Notificaciones'
        }
        aria-expanded={open}
      >
        <Bell size={18} strokeWidth={1.75} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 max-h-96 w-96 overflow-y-auto rounded-xl border border-zinc-200 bg-white shadow-xl shadow-zinc-950/10">
          <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-2.5">
            <span className="text-sm font-semibold text-zinc-900">
              Notificaciones
              {unreadCount > 0 && (
                <span className="ml-1.5 text-xs font-normal text-zinc-500">
                  ({unreadCount} sin leer)
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={() => markAllRead.mutate()}
              disabled={markAllRead.isPending || unreadCount === 0}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline disabled:cursor-not-allowed disabled:opacity-40"
            >
              <CheckCheck size={14} strokeWidth={1.75} aria-hidden="true" />
              Marcar todas
            </button>
          </div>

          {notifications.length === 0 ? (
            <div className="p-4 text-sm text-zinc-500">Sin notificaciones</div>
          ) : (
            notifications.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => !item.read && markRead.mutate(item.id)}
                disabled={item.read || (markRead.isPending && markRead.variables === item.id)}
                className={`block w-full border-b border-zinc-100 px-4 py-3 text-left transition hover:bg-zinc-50 disabled:cursor-default ${
                  item.read ? 'opacity-60' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-zinc-900">{item.title}</span>
                  <span className="text-[10px] uppercase text-zinc-400">
                    {typeLabel[item.type] ?? item.type}
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-5 text-zinc-500">{item.message}</p>
              </button>
            ))
          )}

          <Link
            to="/notifications"
            onClick={() => setOpen(false)}
            className="block px-4 py-2.5 text-xs font-medium text-blue-700 hover:underline"
          >
            Ver todas las notificaciones
          </Link>
        </div>
      )}
    </div>
  );
};
