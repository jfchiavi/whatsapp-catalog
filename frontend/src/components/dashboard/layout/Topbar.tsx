import { LogOut, User } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { logoutRequest } from '@/services/auth.api';


export const Topbar = () => {
    const { user, logout } = useAuth();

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
    <header className="h-14 bg-white border-b flex items-center justify-between px-6">
        <h1 className="font-semibold">Dashboard</h1>

        <div className="flex items-center gap-4">
        <NotificationBell />
        <div className="flex items-center gap-2 text-sm">
            <User size={16} />
            <span>{user?.name}</span>
        </div>

        <button
        onClick={() => void handleLogout()}
        className="flex items-center gap-1 text-sm text-red-600 hover:underline"
        >
            <LogOut size={16} /> Salir
        </button>
        </div>
    </header>
    );
};