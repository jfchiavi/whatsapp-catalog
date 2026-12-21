import { useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Menu, Search, X } from 'lucide-react';
import { useTenant } from '@/hooks/useTenant';
import { SearchBar } from './SearchBar';
import { CartButton } from './CartButton';
import { recordStorefrontMetric } from '@/services/storefront.api';
import type { TenantHomeContent } from '@/types/storefront';
import { getStorefrontPaths } from '@/utils/storefrontPaths';
import { resolveAssetUrl } from '@/utils/assetUrl';

interface HeaderProps {
  sections?: TenantHomeContent['sections'];
  variant?: 'default' | 'catalog';
}

type HeaderLink = {
  label: string;
  to: string;
  end?: boolean;
  metric?: 'catalog' | 'category';
};

export const Header = ({ sections, variant = 'default' }: HeaderProps) => {
  const { tenantSlug, countrySlug } = useParams();
  const { tenant } = useTenant();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const isTenantStore = Boolean(tenant);
  const isCatalog = variant === 'catalog';
  const { basePath: storePath, homePath, catalogPath } = getStorefrontPaths(countrySlug, tenantSlug);
  const categorySection = sections?.find(
    (section): section is Extract<TenantHomeContent['sections'][number], { type: 'categories' }> =>
      section.type === 'categories' && section.enabled
  );
  const contactSection = sections?.find((section) => section.type === 'contact' && section.enabled);

  const links: HeaderLink[] = [
    { label: 'Inicio', to: isTenantStore ? homePath : '/', end: true },
    { label: 'Catálogo', to: catalogPath, metric: 'catalog' },
    ...(categorySection?.items.slice(0, 2).map((item) => ({
      label: item.label,
      to: `${catalogPath}?${new URLSearchParams({
        attributeKey: item.attributeKey,
        attributeValue: item.attributeValue,
      })}`,
      metric: 'category' as const,
    })) ?? []),
    ...(contactSection
      ? [{ label: 'Contacto', to: isCatalog ? `${homePath}#contacto` : '#contacto' }]
      : []),
  ];

  const trackLink = (link: HeaderLink) => {
    if (!tenant?.slug) return;
    if (link.metric === 'catalog') {
      void recordStorefrontMetric(tenant.slug, 'CATALOG_CLICK');
    }
    if (link.metric === 'category') {
      void recordStorefrontMetric(tenant.slug, 'CATEGORY_CLICK', link.label);
    }
  };

  const closeNavigation = () => {
    setMenuOpen(false);
    setSearchOpen(false);
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `relative py-2 text-sm font-medium transition-colors after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:transition-transform ${
      isCatalog
        ? `after:bg-white ${isActive ? 'text-white after:scale-x-100' : 'text-white/65 after:scale-x-0 hover:text-white hover:after:scale-x-100'}`
        : `after:bg-tenant-primary ${isActive ? 'text-tenant-ink after:scale-x-100' : 'text-tenant-ink/55 after:scale-x-0 hover:text-tenant-ink hover:after:scale-x-100'}`
    }`;

  const plainLinkClass = isCatalog
    ? 'py-2 text-sm font-medium text-white/65 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white'
    : 'py-2 text-sm font-medium text-tenant-ink/55 transition hover:text-tenant-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary';

  const iconButtonClass = isCatalog
    ? 'border-white/25 bg-white/10 text-white hover:bg-white hover:text-tenant-primary focus-visible:outline-white'
    : 'border-black/10 bg-white text-tenant-ink hover:border-tenant-primary hover:text-tenant-primary focus-visible:outline-tenant-primary';

  return (
    <header
      className={
        isCatalog
          ? 'sticky top-0 z-40 bg-tenant-primary shadow-sm'
          : 'sticky top-0 z-40 border-b border-black/8 bg-white/90 backdrop-blur-xl supports-[backdrop-filter]:bg-white/80'
      }
    >
      <div
        className={`mx-auto flex min-h-18 items-center gap-2 px-4 sm:gap-4 sm:px-6 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:px-8 ${
          isCatalog ? 'max-w-[1500px]' : 'max-w-7xl'
        }`}
      >
        <Link
          to={isTenantStore ? homePath : '/'}
          className={`flex min-w-0 flex-1 items-center gap-3 rounded-lg font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 lg:flex-none ${
            isCatalog
              ? 'text-white focus-visible:outline-white'
              : 'text-tenant-ink focus-visible:outline-tenant-primary'
          }`}
          aria-label={tenant?.name ?? 'Inicio'}
        >
          {tenant?.logoUrl ? (
            isCatalog ? (
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white p-1.5">
                <img src={resolveAssetUrl(tenant.logoUrl)} alt="" className="h-full w-full rounded-full object-contain" />
              </span>
            ) : (
              <img src={resolveAssetUrl(tenant.logoUrl)} alt="" className="size-10 rounded-full object-contain" />
            )
          ) : (
            <span
              className={`flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                isCatalog ? 'bg-white text-tenant-primary' : 'bg-tenant-ink text-white'
              }`}
            >
              {(tenant?.name ?? 'Tienda').charAt(0).toUpperCase()}
            </span>
          )}
          <span className="hidden truncate text-lg tracking-[-0.035em] min-[420px]:inline">
            {tenant?.name ?? 'Mi Tienda'}
          </span>
        </Link>

        <nav aria-label="Navegación de la tienda" className="hidden items-center gap-6 lg:flex">
          {links.map((link) =>
            link.to.startsWith('#') || link.metric === 'category' ? (
              <Link
                key={`${link.label}-${link.to}`}
                to={link.to}
                onClick={() => trackLink(link)}
                className={plainLinkClass}
              >
                {link.label}
              </Link>
            ) : (
              <NavLink
                key={`${link.label}-${link.to}`}
                to={link.to}
                end={link.end}
                onClick={() => trackLink(link)}
                className={navLinkClass}
              >
                {link.label}
              </NavLink>
            )
          )}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2 lg:ml-0 lg:justify-self-end">
          <button
            type="button"
            onClick={() => {
              setSearchOpen((current) => !current);
              setMenuOpen(false);
            }}
            aria-label={searchOpen ? 'Cerrar búsqueda' : 'Abrir búsqueda'}
            aria-expanded={searchOpen}
            className={`flex size-11 items-center justify-center rounded-full border transition focus-visible:outline-2 focus-visible:outline-offset-2 lg:hidden ${iconButtonClass}`}
          >
            {searchOpen ? (
              <X size={19} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Search size={19} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>

          <div className="hidden w-52 lg:block xl:w-60">
            <SearchBar storePath={storePath} variant={isCatalog ? 'catalog' : 'default'} />
          </div>

          <CartButton variant={isCatalog ? 'onPrimary' : 'default'} />

          <button
            type="button"
            onClick={() => {
              setMenuOpen((current) => !current);
              setSearchOpen(false);
            }}
            aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={menuOpen}
            className={`flex size-11 items-center justify-center rounded-full border transition focus-visible:outline-2 focus-visible:outline-offset-2 lg:hidden ${iconButtonClass}`}
          >
            {menuOpen ? (
              <X size={20} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Menu size={20} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {searchOpen && (
          <motion.div
            key="mobile-search"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={`border-t lg:hidden ${isCatalog ? 'border-white/20' : 'border-black/8'}`}
          >
            <div className="px-4 py-3 sm:px-6">
              <SearchBar
                storePath={storePath}
                autoFocus
                variant={isCatalog ? 'catalog' : 'default'}
              />
            </div>
          </motion.div>
        )}

        {menuOpen && (
          <motion.nav
            key="mobile-menu"
            aria-label="Navegación móvil"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={`overflow-hidden border-t lg:hidden ${
              isCatalog ? 'border-white/20' : 'border-black/8'
            }`}
          >
            <div className="grid gap-1 px-4 py-4 sm:px-6">
              {links.map((link) => (
                <Link
                  key={`${link.label}-${link.to}`}
                  to={link.to}
                  onClick={() => {
                    trackLink(link);
                    closeNavigation();
                  }}
                  className={
                    isCatalog
                      ? 'rounded-xl px-3 py-3 text-base font-medium text-white/80 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'
                      : 'rounded-xl px-3 py-3 text-base font-medium text-tenant-ink/70 transition hover:bg-tenant-surface hover:text-tenant-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary'
                  }
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
};
