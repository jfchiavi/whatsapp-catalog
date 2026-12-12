import { useState, type CSSProperties } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, ArrowUpDown } from 'lucide-react';
import { TenantProvider } from '@/app/providers/TenantProvider';
import { useTenant } from '@/hooks/useTenant';
import { useCatalogProducts } from '@/hooks/useCatalog';
import { usePublishedTenantHome } from '@/hooks/useStorefront';
import { useTenantFilters } from '@/hooks/useTenantFilters';
import type { SortOption } from '@/hooks/useTenantFilters';
import { TenantProductCard } from '@/components/tenant/TenantProductCard';
import { TenantFilterSidebar } from '@/components/tenant/TenantFilterSidebar';
import { TenantFooter } from '@/components/tenant/TenantFooter';
import { Header } from '@/components/header/Header';
import { recordStorefrontMetric } from '@/services/storefront.api';

function TenantCatalogContent() {
  const { tenantSlug, countrySlug } = useParams();
  const [searchParams] = useSearchParams();
  const { tenant, loading: tenantLoading, error: tenantError } = useTenant();
  const { data: rawProducts, isLoading, error } = useCatalogProducts();
  const { data: publishedHome } = usePublishedTenantHome(tenant?.slug);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const storePath =
    countrySlug && tenantSlug ? `/${countrySlug}/${tenantSlug}` : tenantSlug ? `/t/${tenantSlug}` : '';
  const catalogPath = storePath ? `${storePath}/catalogo` : '/catalogo';

  // Hook de filtros y ordenamiento
  const {
    filteredProducts,
    totalCount,
    filteredCount,
    availableFacets,
    priceBounds,
    totalOffersCount,
    selectedAttributes,
    onlyOffers,
    priceRange,
    sortOption,
    hasActiveFilters,
    setOnlyOffers,
    setPriceRange,
    setSortOption,
    toggleAttributeValue,
    clearAllFilters,
  } = useTenantFilters(
    rawProducts || [],
    searchParams.get('attributeKey') && searchParams.get('attributeValue')
      ? { [searchParams.get('attributeKey')!]: [searchParams.get('attributeValue')!] }
      : {},
    searchParams.get('q') ?? ''
  );

  if (tenantLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-gray-200 border-t-gray-800 rounded-full animate-spin" />
          <p className="text-gray-500 text-sm">Cargando tienda...</p>
        </div>
      </div>
    );
  }

  if (tenantError || !tenant) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center p-8 bg-white rounded-xl border border-gray-200 max-w-md">
          <p className="text-red-600 font-semibold mb-2">Tienda no encontrada</p>
          <p className="text-gray-500 text-sm">El catálogo solicitado no existe o no se encuentra activo.</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-zinc-100 flex flex-col"
      style={{ '--tenant-primary': tenant.primaryColor } as CSSProperties}
    >
      <Header variant="catalog" sections={publishedHome?.content.sections} />

      <main className="mx-auto w-full max-w-[1500px] flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
        {/* Encabezado del catálogo */}
        <header className="mb-5">
          <nav aria-label="Migas de pan" className="text-[11px] text-zinc-500">
            Inicio <span className="mx-1">/</span> Catálogo
          </nav>
          <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-[-0.04em] text-tenant-ink sm:text-3xl">
                Catálogo
              </h1>
              <p className="mt-1 text-sm text-zinc-500">
                <span className="font-semibold text-zinc-700">{totalCount} productos</span> disponibles
                {' · '}Precios con IVA incluido
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsMobileFiltersOpen(true)}
                className="flex min-h-10 items-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 shadow-2xs transition hover:border-zinc-400 lg:hidden"
              >
                <SlidersHorizontal size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Filtros</span>
                {hasActiveFilters && (
                  <span className="size-2 rounded-full bg-tenant-primary" />
                )}
              </button>

              <label htmlFor="sort-select" className="hidden text-xs font-medium text-zinc-500 sm:inline">
                Ordenar por
              </label>
              <div className="relative">
                <select
                  id="sort-select"
                  value={sortOption}
                  onChange={(e) => setSortOption(e.target.value as SortOption)}
                  className="min-h-10 cursor-pointer appearance-none rounded-lg border border-zinc-300 bg-white py-2 pl-3 pr-9 text-sm font-medium text-zinc-700 shadow-2xs outline-none transition hover:border-zinc-400 focus:border-tenant-primary focus:ring-1 focus:ring-tenant-primary"
                >
                  <option value="relevance">Más relevantes</option>
                  <option value="price-asc">Precio: Menor a Mayor</option>
                  <option value="price-desc">Precio: Mayor a Menor</option>
                </select>
                <ArrowUpDown
                  size={14}
                  strokeWidth={1.75}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>
        </header>

        {/* Layout Principal: Sidebar + Grilla */}
        <div className="flex items-start">
          <TenantFilterSidebar
            facets={availableFacets}
            selectedAttributes={selectedAttributes}
            onToggleAttribute={toggleAttributeValue}
            onlyOffers={onlyOffers}
            onToggleOffers={setOnlyOffers}
            totalOffersCount={totalOffersCount}
            priceBounds={priceBounds}
            priceRange={priceRange}
            onPriceChange={setPriceRange}
            onClearAll={clearAllFilters}
            hasActiveFilters={hasActiveFilters}
            isMobileOpen={isMobileFiltersOpen}
            onCloseMobile={() => setIsMobileFiltersOpen(false)}
          />

          {/* Grilla de Productos */}
          <div className="min-w-0 flex-1">
            <div className="mb-3 flex flex-col justify-between gap-1 text-xs text-zinc-500 sm:flex-row sm:items-center">
              <p>
                Mostrando <span className="font-semibold text-zinc-700">{filteredCount}</span> de {totalCount}{' '}
                productos
              </p>
              <p className="text-[11px] italic text-zinc-400">
                Precios válidos sobre stock disponible. Disponibilidad sujeta a existencia.
              </p>
            </div>

            {isLoading && (
              <div className="py-20 text-center">
                <div className="mx-auto mb-2 size-8 animate-spin rounded-full border-4 border-zinc-200 border-t-tenant-primary" />
                <p className="text-sm text-zinc-500">Cargando catálogo...</p>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 py-12 text-center text-red-600">
                <p className="font-medium">Error al cargar productos</p>
                <p className="mt-1 text-xs">Por favor, intentá nuevamente más tarde.</p>
              </div>
            )}

            {!isLoading && !error && filteredProducts.length === 0 && (
              <div className="rounded-xl border border-zinc-200/80 bg-white p-8 py-16 text-center shadow-xs">
                <p className="mb-1 text-base font-semibold text-zinc-800">No se encontraron productos</p>
                <p className="mb-4 text-sm text-zinc-500">
                  Intentá modificar o limpiar los filtros seleccionados para ver más opciones.
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="rounded-full bg-tenant-primary px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
                  >
                    Limpiar todos los filtros
                  </button>
                )}
              </div>
            )}

            {!isLoading && !error && filteredProducts.length > 0 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredProducts.map((product) => (
                  <TenantProductCard
                    key={product.id}
                    product={product}
                    tenantSlug={tenantSlug}
                    countrySlug={countrySlug}
                    imageAspect="square"
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      <TenantFooter
        tenantName={tenant.name}
        tenantDescription={tenant.description}
        logoUrl={tenant.logoUrl}
        whatsappNumber={tenant.whatsappNumber}
        storePath={storePath}
        catalogPath={catalogPath}
        onWhatsAppClick={() => void recordStorefrontMetric(tenant.slug, 'WHATSAPP_CLICK')}
      />
    </div>
  );
}

export default function TenantCatalog() {
  const { tenantSlug, countrySlug } = useParams();
  const [searchParams] = useSearchParams();

  return (
    <TenantProvider slug={tenantSlug} countrySlug={countrySlug}>
      <TenantCatalogContent key={searchParams.toString()} />
    </TenantProvider>
  );
}
