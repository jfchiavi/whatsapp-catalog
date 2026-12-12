import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { ArrowUpDown, PackageSearch, X } from 'lucide-react';
import { useCountries, useCountry } from '@/hooks/useCountries';
import { useMarketplaceProducts, useMarketplaceTenants } from '@/hooks/useMarketplace';
import { useDebounce } from '@/hooks/useDebounce';
import { MarketplaceHeader } from '@/features/marketplace/components/MarketplaceHeader';
import { ActiveStoresStrip } from '@/features/marketplace/components/ActiveStoresStrip';
import { MarketplaceProductCard } from '@/features/marketplace/components/MarketplaceProductCard';
import { MarketplacePagination } from '@/features/marketplace/components/MarketplacePagination';
import { MarketplaceGridSkeleton } from '@/features/marketplace/components/MarketplaceSkeletons';
import type { MarketplaceSort } from '@/types/marketplace';

const PAGE_SIZE = 20;
const SORT_OPTIONS: { value: MarketplaceSort; label: string }[] = [
  { value: 'newest', label: 'Más recientes' },
  { value: 'price_asc', label: 'Menor precio' },
  { value: 'price_desc', label: 'Mayor precio' },
];

function isMarketplaceSort(value: string | null): value is MarketplaceSort {
  return value === 'newest' || value === 'price_asc' || value === 'price_desc';
}

function parsePage(value: string | null) {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

export default function Marketplace() {
  const { countrySlug } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const reduceMotion = useReducedMotion();
  const initialSearch = searchParams.get('search') ?? searchParams.get('q') ?? '';
  const [searchDraft, setSearchDraft] = useState(initialSearch);
  const debouncedSearch = useDebounce(searchDraft, 350);

  const page = parsePage(searchParams.get('page'));
  const sortParam = searchParams.get('sort');
  const sort: MarketplaceSort = isMarketplaceSort(sortParam) ? sortParam : 'newest';
  const tenantSlug = searchParams.get('tenantSlug') ?? undefined;
  const activeSearch = debouncedSearch.trim();

  const { data: country, isLoading: countryLoading, error: countryError } = useCountry(countrySlug);
  const { data: countries = [] } = useCountries();
  const {
    data: productsPage,
    isLoading: productsLoading,
    isFetching,
    error: productsError,
  } = useMarketplaceProducts({
    country: countrySlug,
    search: activeSearch || undefined,
    tenantSlug,
    sort,
    page,
    pageSize: PAGE_SIZE,
  });
  const { data: tenants = [], isLoading: tenantsLoading } = useMarketplaceTenants(countrySlug);

  const products = productsPage?.products ?? [];
  const meta = productsPage?.meta ?? { page, pageSize: PAGE_SIZE, total: 0 };
  const selectedTenant = tenants.find((tenant) => tenant.slug === tenantSlug);
  const totalPages = Math.max(1, Math.ceil(meta.total / meta.pageSize));
  const hasFilters = Boolean(activeSearch || tenantSlug || sort !== 'newest');
  const currentSearchParam = searchParams.get('search') ?? '';

  useEffect(() => {
    const normalized = debouncedSearch.trim();
    if (normalized === currentSearchParam) return;

    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete('q');
        if (normalized) next.set('search', normalized);
        else next.delete('search');
        next.delete('page');
        return next;
      },
      { replace: true }
    );
  }, [currentSearchParam, debouncedSearch, setSearchParams]);

  const updateParams = (updates: Record<string, string | undefined>) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      Object.entries(updates).forEach(([key, value]) => {
        if (value) next.set(key, value);
        else next.delete(key);
      });
      return next;
    });
  };

  const applySearch = (value: string) => {
    const normalized = value.trim();
    updateParams({
      search: normalized || undefined,
      q: undefined,
      page: undefined,
    });
  };

  const clearSearch = () => {
    setSearchDraft('');
    applySearch('');
  };

  const clearFilters = () => {
    setSearchDraft('');
    setSearchParams(new URLSearchParams());
  };

  const changeCountry = (slug: string) => {
    if (!slug || slug === countrySlug) return;
    setSearchDraft('');
    navigate(`/${slug}`);
  };

  const changePage = (nextPage: number) => {
    if (nextPage < 1 || nextPage > totalPages) return;
    updateParams({ page: nextPage === 1 ? undefined : String(nextPage) });
    window.scrollTo({
      top: 0,
      behavior: reduceMotion ? 'auto' : 'smooth',
    });
  };

  if (countryLoading) {
    return (
      <div className="min-h-screen bg-zinc-50">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <MarketplaceGridSkeleton />
        </div>
      </div>
    );
  }

  if (countryError || !country) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-semibold tracking-[-0.04em] text-tenant-ink">
            País no encontrado
          </h1>
          <p className="mt-2 text-sm text-tenant-ink/50">
            El país solicitado no existe o no está activo.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex min-h-11 items-center rounded-full bg-tenant-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Volver al inicio
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-tenant-ink">
      <MarketplaceHeader
        country={country}
        countries={countries}
        searchDraft={searchDraft}
        onSearchChange={setSearchDraft}
        onSearchSubmit={() => applySearch(searchDraft)}
        onClearSearch={clearSearch}
        onCountryChange={changeCountry}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <section aria-labelledby="marketplace-title" className="mb-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1
                id="marketplace-title"
                className="text-3xl font-semibold tracking-[-0.045em] sm:text-4xl"
              >
                Catálogo en {country.name}
              </h1>
              <p className="mt-1.5 text-sm text-tenant-ink/50">
                Productos de tiendas activas, con precios en {country.defaultCurrencyCode}.
              </p>
            </div>
            <span className="rounded-full border border-black/8 bg-white px-3 py-1.5 text-xs font-medium text-tenant-ink/55">
              {meta.total} {meta.total === 1 ? 'producto disponible' : 'productos disponibles'}
            </span>
          </div>
        </section>

        <section aria-labelledby="stores-title" className="mb-7">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <h2 id="stores-title" className="text-lg font-semibold tracking-[-0.025em]">
                Tiendas del país
              </h2>
              <p className="mt-1 text-xs text-tenant-ink/45">
                Filtrá por una tienda o visitá su catálogo completo.
              </p>
            </div>
          </div>
          <ActiveStoresStrip
            tenants={tenants}
            isLoading={tenantsLoading}
            countrySlug={country.slug}
            selectedTenantSlug={tenantSlug}
            onSelectTenant={(slug) => updateParams({ tenantSlug: slug, page: undefined })}
          />
        </section>

        <section
          aria-label="Resultados del marketplace"
          className="rounded-2xl border border-black/8 bg-white p-4 sm:p-5"
        >
          <div className="flex flex-col gap-4 border-b border-black/8 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-tenant-ink/60">
                {meta.total} {meta.total === 1 ? 'resultado' : 'resultados'}
              </span>
              {activeSearch && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="inline-flex items-center gap-1.5 rounded-full bg-tenant-primary/10 px-3 py-1.5 text-xs font-medium text-tenant-primary transition hover:bg-tenant-primary/15"
                >
                  “{activeSearch}”
                  <X size={12} strokeWidth={2} aria-hidden="true" />
                </button>
              )}
              {selectedTenant && (
                <button
                  type="button"
                  onClick={() => updateParams({ tenantSlug: undefined, page: undefined })}
                  className="inline-flex items-center gap-1.5 rounded-full bg-tenant-surface px-3 py-1.5 text-xs font-medium text-tenant-ink/65 transition hover:text-tenant-ink"
                >
                  {selectedTenant.name}
                  <X size={12} strokeWidth={2} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <ArrowUpDown size={14} strokeWidth={1.75} className="text-tenant-ink/35" aria-hidden="true" />
              <label htmlFor="marketplace-sort" className="text-xs font-medium text-tenant-ink/45">
                Ordenar por
              </label>
              <select
                id="marketplace-sort"
                value={sort}
                onChange={(event) =>
                  updateParams({
                    sort: event.target.value === 'newest' ? undefined : event.target.value,
                    page: undefined,
                  })
                }
                className="h-9 cursor-pointer rounded-lg border border-black/10 bg-white px-2.5 text-xs font-medium text-tenant-ink outline-none focus:border-tenant-primary focus:ring-2 focus:ring-tenant-primary/15"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-5">
            {productsLoading && !productsPage && <MarketplaceGridSkeleton />}

            {productsError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
                No pudimos cargar los productos. Probá nuevamente en unos instantes.
              </div>
            )}

            {!productsLoading && !productsError && products.length === 0 && (
              <div className="flex flex-col items-center px-4 py-16 text-center">
                <span className="flex size-14 items-center justify-center rounded-full bg-tenant-surface text-tenant-ink/30">
                  <PackageSearch size={24} strokeWidth={1.5} aria-hidden="true" />
                </span>
                <h2 className="mt-5 text-xl font-semibold tracking-[-0.03em]">
                  No encontramos productos
                </h2>
                <p className="mt-2 max-w-md text-sm leading-6 text-tenant-ink/50">
                  Probá con otra búsqueda o quitá los filtros para ver todo el catálogo del país.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {hasFilters && (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="rounded-full bg-tenant-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
                    >
                      Limpiar filtros
                    </button>
                  )}
                  {page > 1 && (
                    <button
                      type="button"
                      onClick={() => changePage(1)}
                      className="rounded-full border border-black/10 bg-white px-5 py-2.5 text-sm font-semibold text-tenant-ink transition hover:border-tenant-primary hover:text-tenant-primary"
                    >
                      Volver a la primera página
                    </button>
                  )}
                </div>
              </div>
            )}

            {!productsError && products.length > 0 && (
              <>
                <div
                  className={`grid grid-cols-1 gap-4 transition-opacity min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${
                    isFetching ? 'opacity-60' : 'opacity-100'
                  }`}
                >
                  {products.map((product) => (
                    <MarketplaceProductCard key={product.id} product={product} />
                  ))}
                </div>

                <MarketplacePagination
                  page={meta.page}
                  pageSize={meta.pageSize}
                  total={meta.total}
                  onPageChange={changePage}
                />
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
