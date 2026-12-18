import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { canAccessPath } from '@/utils/sidebarAccess';

export const ProtectedRoute = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const user = useAuthStore((state) => state.user);
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!canAccessPath(location.pathname, user?.role, user?.tenantId)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
        <div className="max-w-md rounded-xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
          <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <ShieldAlert size={22} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-xl font-semibold tracking-[-0.03em] text-zinc-950">
            No tenés acceso a esta sección
          </h1>
          <p className="mt-2 text-sm leading-6 text-zinc-500">
            Tu rol no tiene permisos para operar esta pantalla. Si necesitás acceso, pedile a un
            administrador que actualice tu rol.
          </p>
          <Link
            to="/dashboard"
            className="mt-5 inline-flex min-h-10 items-center justify-center rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          >
            Volver al dashboard
          </Link>
        </div>
      </div>
    );
  }

  return <Outlet />;
};
