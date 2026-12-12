import { Link } from 'react-router-dom';
import { ChevronDown, Search, Store, X } from 'lucide-react';
import type { CountryData } from '@/types/country';

interface MarketplaceHeaderProps {
  country?: CountryData;
  countries: CountryData[];
  searchDraft: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: () => void;
  onClearSearch: () => void;
  onCountryChange: (slug: string) => void;
}

export function MarketplaceHeader({
  country,
  countries,
  searchDraft,
  onSearchChange,
  onSearchSubmit,
  onClearSearch,
  onCountryChange,
}: MarketplaceHeaderProps) {
  const searchForm = (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSearchSubmit();
      }}
      className="flex h-12 w-full items-center gap-2 rounded-xl border border-black/10 bg-white px-3 shadow-sm transition focus-within:border-tenant-primary focus-within:ring-2 focus-within:ring-tenant-primary/15 sm:px-4"
    >
      <Search size={18} strokeWidth={1.75} className="shrink-0 text-tenant-ink/40" aria-hidden="true" />
      <input
        value={searchDraft}
        onChange={(event) => onSearchChange(event.target.value)}
        aria-label="Buscar productos en el marketplace"
        placeholder="Buscar productos, materiales o tiendas..."
        className="min-w-0 flex-1 bg-transparent text-sm text-tenant-ink outline-none placeholder:text-tenant-ink/35"
      />
      {searchDraft && (
        <button
          type="button"
          onClick={onClearSearch}
          aria-label="Limpiar búsqueda"
          className="flex size-7 shrink-0 items-center justify-center rounded-full text-tenant-ink/35 transition hover:bg-tenant-surface hover:text-tenant-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary"
        >
          <X size={14} strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}
      <button
        type="submit"
        className="shrink-0 rounded-lg bg-tenant-primary px-3 py-2 text-xs font-semibold text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary sm:px-4"
      >
        Buscar
      </button>
    </form>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-black/8 bg-white/95 backdrop-blur-xl">
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
        <div className="lg:grid lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-center lg:gap-6">
          <div className="flex min-w-0 items-center justify-between gap-4">
            <Link
              to="/"
              className="flex shrink-0 items-center gap-3 rounded-lg font-semibold text-tenant-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
              aria-label="Marketplace, inicio"
            >
              <span className="flex size-10 items-center justify-center rounded-full bg-tenant-primary text-white">
                <Store size={19} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="hidden text-lg tracking-[-0.035em] sm:inline">Marketplace</span>
            </Link>

            <nav aria-label="Migas de pan" className="min-w-0 truncate text-xs text-tenant-ink/45">
              <Link to="/" className="transition hover:text-tenant-ink">
                Inicio
              </Link>
              {country && <span className="mx-1.5 text-tenant-ink/25">/</span>}
              {country && <span className="font-medium text-tenant-ink/65">{country.name}</span>}
            </nav>

            <label className="relative shrink-0 lg:hidden">
              <span className="sr-only">Cambiar país</span>
              <select
                value={country?.slug ?? ''}
                onChange={(event) => onCountryChange(event.target.value)}
                className="h-10 max-w-44 cursor-pointer appearance-none rounded-xl border border-black/10 bg-white py-2 pl-3 pr-8 text-xs font-medium text-tenant-ink outline-none focus:border-tenant-primary focus:ring-2 focus:ring-tenant-primary/15"
              >
                {countries.map((item) => (
                  <option key={item.code} value={item.slug}>
                    {item.name} ({item.defaultCurrencyCode})
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                strokeWidth={1.75}
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-tenant-ink/40"
                aria-hidden="true"
              />
            </label>
          </div>

          <div className="mt-3 hidden justify-center lg:mt-0 lg:flex">{searchForm}</div>

          <label className="relative hidden shrink-0 lg:block">
            <span className="sr-only">Cambiar país</span>
            <select
              value={country?.slug ?? ''}
              onChange={(event) => onCountryChange(event.target.value)}
              className="h-11 min-w-48 cursor-pointer appearance-none rounded-xl border border-black/10 bg-white py-2 pl-3 pr-9 text-sm font-medium text-tenant-ink outline-none transition hover:border-black/20 focus:border-tenant-primary focus:ring-2 focus:ring-tenant-primary/15"
            >
              {countries.map((item) => (
                <option key={item.code} value={item.slug}>
                  {item.name} ({item.defaultCurrencyCode})
                </option>
              ))}
            </select>
            <ChevronDown
              size={15}
              strokeWidth={1.75}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-tenant-ink/40"
              aria-hidden="true"
            />
          </label>
        </div>

        <div className="mt-3 lg:hidden">{searchForm}</div>
      </div>
    </header>
  );
}
