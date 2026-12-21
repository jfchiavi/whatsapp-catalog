import { useEffect, useState, type ReactNode } from 'react';
import { api } from '@/services/api';
import { isLocalHost, normalizeHost } from '@/utils/host';
import { TenantContext, type TenantConfig } from './tenantContext';

interface TenantProviderProps {
  children: ReactNode;
  slug?: string;
  /** País de la ruta (`/bo/athelnova`); el backend responde 404 si el tenant no pertenece a él. */
  countrySlug?: string;
  /** Resolución por hostname para dominios propios y subdominios wildcard. */
  hostMode?: boolean;
}

export function TenantProvider({ children, slug, countrySlug, hostMode = false }: TenantProviderProps) {
  const [tenant, setTenant] = useState<TenantConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const resolveTenant = async () => {
      try {
        setLoading(true);
        setError(null);

        let resolvedTenant: TenantConfig | null = null;

        if (hostMode) {
          const hostname = normalizeHost(window.location.hostname);
          const { data } = await api.get('/public/tenants/resolve', {
            params: { host: hostname },
          });
          resolvedTenant = data;
        } else if (slug) {
          // Ruta del marketplace principal: el backend valida país y tenant.
          const { data } = await api.get(`/tenant/${slug}/config`, {
            params: countrySlug ? { country: countrySlug } : undefined,
          });
          resolvedTenant = data;
        } else if (isLocalHost(window.location.hostname)) {
          // Fallback de desarrollo: /?tenant=slug
          const urlParams = new URLSearchParams(window.location.search);
          const tenantParam = urlParams.get('tenant');
          if (tenantParam) {
            const { data } = await api.get(`/tenant/${tenantParam}/config`);
            resolvedTenant = data;
          }
        }

        if (!cancelled) setTenant(resolvedTenant);
      } catch {
        if (!cancelled) {
          setError('Failed to resolve tenant');
          setTenant(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void resolveTenant();
    return () => {
      cancelled = true;
    };
  }, [slug, countrySlug, hostMode]);

  return (
    <TenantContext.Provider value={{ tenant, loading, error }}>
      {children}
    </TenantContext.Provider>
  );
}
