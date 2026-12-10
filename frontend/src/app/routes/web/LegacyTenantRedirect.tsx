import { useEffect } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { TenantProvider } from '@/app/providers/TenantProvider';
import { useTenant } from '@/hooks/useTenant';

/**
 * Las rutas legacy `/t/:tenantSlug` redirigen a `/:countrySlug/:tenantSlug`,
 * resolviendo el país desde el tenant validado en el backend.
 */
function LegacyTenantRedirectContent() {
  const { tenantSlug } = useParams();
  const { pathname } = useLocation();
  const { tenant, loading, error } = useTenant();
  const navigate = useNavigate();

  const legacyPrefix = `/t/${tenantSlug ?? ''}`;
  const rest = pathname.startsWith(legacyPrefix) ? pathname.slice(legacyPrefix.length) : '';

  useEffect(() => {
    if (!tenant) return;
    navigate(`/${tenant.country.slug}/${tenant.slug}${rest}`, { replace: true });
  }, [tenant, rest, navigate]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white px-4">
        <div className="max-w-md text-center">
          <h1 className="text-xl font-semibold text-gray-950">Tienda no encontrada</h1>
          <p className="mt-2 text-sm text-gray-600">
            La tienda solicitada no existe o no está activa.
          </p>
          <Link to="/" className="mt-4 inline-block text-sm text-blue-600 underline">
            Volver al inicio
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <p className="text-sm text-gray-500">Cargando tienda...</p>
      </div>
    );
  }

  return null;
}

export default function LegacyTenantRedirect() {
  const { tenantSlug } = useParams();

  return (
    <TenantProvider slug={tenantSlug}>
      <LegacyTenantRedirectContent />
    </TenantProvider>
  );
}
