import { Outlet } from 'react-router-dom';
import { TenantProvider } from '@/app/providers/TenantProvider';
import { useTenant } from '@/app/providers/tenantContext';

export function TenantHostNotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-[-0.02em] text-zinc-950">Tienda no encontrada</h1>
        <p className="mt-2 text-sm leading-6 text-zinc-500">
          El dominio no corresponde a una tienda activa. Verificá la dirección o volvé a intentarlo más tarde.
        </p>
      </div>
    </div>
  );
}

function TenantHostGate() {
  const { tenant, loading, error } = useTenant();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <p className="text-sm text-zinc-500">Cargando tienda...</p>
      </div>
    );
  }

  if (error || !tenant) {
    return <TenantHostNotFound />;
  }

  return <Outlet />;
}

export function TenantHostLayout() {
  return (
    <TenantProvider hostMode>
      <TenantHostGate />
    </TenantProvider>
  );
}
