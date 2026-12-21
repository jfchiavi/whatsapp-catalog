import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Package } from 'lucide-react';
import type { MarketplaceProduct } from '@/types/marketplace';
import { formatMoney } from '@/utils/money';
import { resolveAssetUrl } from '@/utils/assetUrl';

interface MarketplaceProductCardProps {
  product: MarketplaceProduct;
}

function getString(value: unknown) {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : null;
}

function getTechnicalLabel(product: MarketplaceProduct) {
  const base = product.baseAttributes ?? {};
  return ['material', 'medida', 'acabado', 'color']
    .map((key) => getString(base[key]))
    .filter((value): value is string => Boolean(value))
    .slice(0, 2)
    .join(' · ');
}

export function MarketplaceProductCard({ product }: MarketplaceProductCardProps) {
  const { tenant } = product;
  const storePath = `/${tenant.country.slug}/${tenant.slug}`;
  const productPath = `${storePath}/product/${product.id}`;
  const technicalLabel = getTechnicalLabel(product);
  const prices = product.variants
    .map((variant) => variant.price)
    .filter((price) => Number.isFinite(price));
  const minimumPrice = prices.length ? Math.min(...prices) : null;
  const variantCount = product.variants.length;
  const currencyCode = tenant.currencyCode ?? tenant.country.defaultCurrencyCode;
  const locale = tenant.locale ?? tenant.country.locale;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-black/8 bg-white transition duration-300 hover:-translate-y-0.5 hover:border-black/15 hover:shadow-lg hover:shadow-black/[0.06]">
      <Link
        to={productPath}
        className="relative block aspect-[4/5] overflow-hidden bg-tenant-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary"
      >
        {product.imageUrl ? (
          <img
            src={resolveAssetUrl(product.imageUrl)}
            alt={product.name}
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.035]"
            loading="lazy"
          />
        ) : (
          <div
            className="relative flex h-full w-full flex-col justify-between overflow-hidden p-5"
            style={
              {
                '--product-primary': tenant.primaryColor ?? 'var(--tenant-primary)',
                backgroundImage:
                  'linear-gradient(135deg, color-mix(in oklab, var(--product-primary) 16%, white), color-mix(in oklab, var(--product-primary) 4%, white))',
              } as CSSProperties
            }
          >
            <div className="absolute -right-10 -top-10 size-32 rounded-full border border-[color:var(--product-primary)]/15" />
            <span className="flex size-11 items-center justify-center rounded-full bg-white/75 text-[color:var(--product-primary)] shadow-sm backdrop-blur">
              <Package size={21} strokeWidth={1.5} aria-hidden="true" />
            </span>
            <div className="relative">
              <p className="text-[11px] font-medium text-tenant-ink/35">Producto de catálogo</p>
              <p className="mt-1 line-clamp-2 text-lg font-semibold leading-6 text-tenant-ink/75">
                {technicalLabel || product.name}
              </p>
            </div>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-3">
          <Link
            to={storePath}
            className="inline-flex min-w-0 items-center gap-2 text-xs font-medium text-tenant-ink/55 transition hover:text-tenant-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary"
          >
            {tenant.logoUrl ? (
              <img src={resolveAssetUrl(tenant.logoUrl)} alt="" className="size-5 rounded-full object-contain" />
            ) : (
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: tenant.primaryColor ?? 'var(--tenant-primary)' }}
              />
            )}
            <span className="truncate">{tenant.name}</span>
          </Link>
          {variantCount > 1 && (
            <span className="shrink-0 rounded-full bg-tenant-surface px-2 py-1 text-[10px] font-medium text-tenant-ink/50">
              {variantCount} opciones
            </span>
          )}
        </div>

        <Link
          to={productPath}
          className="mt-3 block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
        >
          <h2 className="line-clamp-2 min-h-10 text-sm font-semibold leading-5 tracking-[-0.01em] text-tenant-ink transition-colors group-hover:text-tenant-primary">
            {product.name}
          </h2>
        </Link>

        {technicalLabel && (
          <p className="mt-1 line-clamp-1 text-xs text-tenant-ink/40">{technicalLabel}</p>
        )}

        <div className="mt-auto pt-4">
          {minimumPrice !== null ? (
            <div>
              {variantCount > 1 && (
                <p className="text-[11px] font-medium text-tenant-ink/40">Desde</p>
              )}
              <p className="text-xl font-bold tracking-[-0.035em] text-tenant-ink">
                {formatMoney(minimumPrice, { currencyCode, locale })}
              </p>
            </div>
          ) : (
            <p className="text-sm font-medium text-tenant-ink/50">Precio a consultar</p>
          )}

          <Link
            to={storePath}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-tenant-ink/65 transition hover:text-tenant-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
          >
            Ver en tienda
            <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
