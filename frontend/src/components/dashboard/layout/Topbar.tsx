import { LogOut, User } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { logoutRequest } from '@/services/auth.api';
import { getSidebarItemForPath } from '@/utils/sidebarAccess';
import { Button } from '@/components/dashboard/ui/Button';

export const Topbar = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const title = getSidebarItemForPath(location.pathname)?.label ?? 'Backoffice';

  const handleLogout = async () => {
    const refreshToken = localStorage.getItem('refreshToken');
    try {
      if (refreshToken) {
        await logoutRequest(refreshToken);
      }
    } catch {
      // La sesión local se cierra igualmente aunque el servidor no responda.
    } finally {
      logout();
    }
  };

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-200 bg-white/95 px-4 backdrop-blur sm:px-6">
      <h1 className="min-w-0 truncate text-sm font-semibold tracking-[-0.01em] text-zinc-900">
        {title}
      </h1>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
        <NotificationBell />
        <div className="hidden items-center gap-2 text-sm text-zinc-600 sm:flex">
          <User size={16} strokeWidth={1.75} aria-hidden="true" />
          <span className="max-w-36 truncate">{user?.name}</span>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => void handleLogout()}
          className="gap-1.5 text-red-600 hover:bg-red-50 hover:text-red-700"
        >
          <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
          <span className="hidden sm:inline">Salir</span>
          <span className="sr-only sm:hidden">Cerrar sesión</span>
        </Button>
      </div>
    </header>
  );
};
