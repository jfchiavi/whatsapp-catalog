import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, Store } from 'lucide-react';
import { HorizontalCarousel } from '@/components/tenant/HorizontalCarousel';
import type { MarketplaceTenant } from '@/types/marketplace';
import { resolveAssetUrl } from '@/utils/assetUrl';

interface ActiveStoresStripProps {
  tenants?: MarketplaceTenant[];
  isLoading: boolean;
  countrySlug?: string;
  selectedTenantSlug?: string;
  onSelectTenant: (slug?: string) => void;
}

export function ActiveStoresStrip({
  tenants = [],
  isLoading,
  countrySlug,
  selectedTenantSlug,
  onSelectTenant,
}: ActiveStoresStripProps) {
  if (isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-32 animate-pulse rounded-2xl border border-black/8 bg-white"
          />
        ))}
      </div>
    );
  }

  if (!tenants.length) return null;

  return (
    <HorizontalCarousel ariaLabel="Tiendas activas del país" className="pb-2">
      <button
        type="button"
        onClick={() => onSelectTenant(undefined)}
        aria-pressed={!selectedTenantSlug}
        className={`flex w-64 shrink-0 snap-start flex-col justify-between rounded-2xl border p-4 text-left transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary ${
          !selectedTenantSlug
            ? 'border-tenant-primary bg-tenant-primary/5'
            : 'border-black/8 bg-white hover:border-tenant-primary/30'
        }`}
      >
        <span className="flex size-10 items-center justify-center rounded-full bg-tenant-surface text-tenant-primary">
          <Store size={18} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <span className="mt-5">
          <span className="block text-sm font-semibold text-tenant-ink">Todas las tiendas</span>
          <span className="mt-1 block text-xs text-tenant-ink/45">
            Ver todo el catálogo del país
          </span>
        </span>
      </button>

      {tenants.map((tenant) => {
        const isSelected = tenant.slug === selectedTenantSlug;

        return (
          <div
            key={tenant.id}
            className={`flex w-64 shrink-0 snap-start flex-col justify-between rounded-2xl border p-4 transition ${
              isSelected
                ? 'border-tenant-primary bg-tenant-primary/5'
                : 'border-black/8 bg-white hover:border-tenant-primary/30'
            }`}
          >
            <button
              type="button"
              onClick={() => onSelectTenant(isSelected ? undefined : tenant.slug)}
              aria-pressed={isSelected}
              className="flex min-w-0 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
            >
              {tenant.logoUrl ? (
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-tenant-surface p-1.5">
                  <img src={resolveAssetUrl(tenant.logoUrl)} alt="" className="h-full w-full rounded-full object-contain" />
                </span>
              ) : (
                <span
                  className="flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                  style={{ backgroundColor: tenant.primaryColor ?? 'var(--tenant-primary)' }}
                >
                  {tenant.name.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-tenant-ink">
                  {tenant.name}
                </span>
                <span className="mt-0.5 block text-xs text-tenant-ink/45">
                  {tenant.productCount} {tenant.productCount === 1 ? 'producto' : 'productos'}
                </span>
              </span>
              {isSelected && (
                <span className="ml-auto flex size-6 shrink-0 items-center justify-center rounded-full bg-tenant-primary text-white">
                  <Check size={13} strokeWidth={2.2} aria-hidden="true" />
                </span>
              )}
            </button>

            <div className="mt-4 flex items-center justify-between border-t border-black/6 pt-3">
              <button
                type="button"
                onClick={() => onSelectTenant(isSelected ? undefined : tenant.slug)}
                className="text-xs font-semibold text-tenant-ink/55 transition hover:text-tenant-primary"
              >
                {isSelected ? 'Quitar filtro' : 'Filtrar productos'}
              </button>
              <Link
                to={countrySlug ? `/${countrySlug}/${tenant.slug}` : '#'}
                className="inline-flex items-center gap-1 text-xs font-semibold text-tenant-primary transition hover:brightness-75 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
              >
                Visitar
                <ArrowUpRight size={13} strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          </div>
        );
      })}
    </HorizontalCarousel>
  );
}
