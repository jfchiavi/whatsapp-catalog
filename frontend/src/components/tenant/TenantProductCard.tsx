import type { MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { ImageOff, ShoppingCart } from 'lucide-react';
import type { Product } from '@/types/product';
import { useCartStore } from '@/store/cart.store';
import { useMoney } from '@/hooks/useMoney';
import { getStorefrontPaths } from '@/utils/storefrontPaths';
import { resolveAssetUrl } from '@/utils/assetUrl';

interface TenantProductCardProps {
  product: Product;
  tenantSlug?: string;
  countrySlug?: string;
  onProductClick?: (productId: string) => void;
  imageAspect?: 'portrait' | 'square';
  appearance?: 'card' | 'plain';
}

function getString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function getProductImages(product: Product) {
  const base = product.baseAttributes || {};
  const gallery = Array.isArray(base.images)
    ? base.images.filter((image): image is string => typeof image === 'string')
    : [];
  const candidates = [
    getString(base.secondaryImageUrl),
    getString(base.secondaryImage),
    getString(base.hoverImage),
    getString(base.imageUrl2),
    ...gallery,
  ].filter((image): image is string => Boolean(image));

  const primaryImage = product.imageUrl || candidates[0] || null;
  const secondaryImage = candidates.find((image) => image !== primaryImage) || null;

  return { primaryImage, secondaryImage };
}

export const TenantProductCard = ({
  product,
  tenantSlug,
  countrySlug,
  onProductClick,
  imageAspect = 'portrait',
  appearance = 'card',
}: TenantProductCardProps) => {
  const { add } = useCartStore();
  const { format } = useMoney();
  const defaultVariant = product.variants?.[0];
  const price = defaultVariant?.price ?? 0;
  const hasPrice = Boolean(defaultVariant) && price > 0;

  const base = product.baseAttributes || {};
  const isOpportunity = Boolean(base.isOpportunity);
  const isFeatured = Boolean(base.isFeatured);
  const isOffer = Boolean(base.isOffer);
  const customBadge = getString(base.badge);

  const originalPrice = base.originalPrice ? Number(base.originalPrice) : null;
  const hasDiscount = Boolean(originalPrice && price > 0 && originalPrice > price);
  const discountPercent = hasDiscount
    ? Math.min(99, Math.round(((originalPrice! - price) / originalPrice!) * 100))
    : null;

  const subtitleParts = [getString(base.material), getString(base.medida) || getString(base.espesor)].filter(
    (value): value is string => Boolean(value)
  );
  const technicalSubtitle = subtitleParts.join(' · ');
  const unitLabel =
    getString(base.unit) || getString(base.unidad) || getString(base.unitLabel) || null;

  const { primaryImage, secondaryImage } = getProductImages(product);

  const detailUrl = getStorefrontPaths(countrySlug, tenantSlug).productPath(product.id);
  const imageAspectClass = imageAspect === 'square' ? 'aspect-square' : 'aspect-[4/5]';
  const isPlain = appearance === 'plain';

  const secondaryBadge =
    customBadge ||
    (isOpportunity ? 'Oportunidad' : isOffer ? 'Oferta' : isFeatured ? 'Destacado' : null);

  const handleAddToCart = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!defaultVariant || !hasPrice) return;
    add(defaultVariant.id, 1);
  };

  return (
    <article
      className={
        isPlain
          ? 'group flex h-full flex-col'
          : 'group flex h-full flex-col overflow-hidden rounded-tenant border border-black/8 bg-white transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:border-black/15 hover:shadow-[0_18px_45px_-30px_rgba(0,0,0,0.35)]'
      }
    >
      <Link
        to={detailUrl}
        onClick={() => onProductClick?.(product.id)}
        className={`relative block ${imageAspectClass} overflow-hidden bg-tenant-surface ${isPlain ? 'rounded-xl' : ''}`}
      >
        {primaryImage ? (
          <>
            <img
              src={resolveAssetUrl(primaryImage)}
              alt={product.name}
              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035]"
              loading="lazy"
            />
            {secondaryImage && (
              <img
                src={resolveAssetUrl(secondaryImage)}
                alt=""
                className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                loading="lazy"
              />
            )}
          </>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-tenant-surface text-tenant-ink/25">
            <ImageOff size={30} strokeWidth={1.4} aria-hidden="true" />
            <span className="text-xs font-medium">Imagen próximamente</span>
          </div>
        )}

        <div className="absolute left-3 top-3 z-10 flex flex-col items-start gap-1.5">
          {discountPercent !== null && (
            <span className="rounded-full bg-tenant-ink px-2.5 py-1 text-[10px] font-bold tracking-[0.02em] text-white shadow-sm">
              {discountPercent}% OFF
            </span>
          )}
          {secondaryBadge && (
            <span className="rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-tenant-ink shadow-sm backdrop-blur">
              {secondaryBadge}
            </span>
          )}
        </div>
      </Link>

      <div className={`flex flex-1 flex-col ${isPlain ? 'pt-3' : 'p-4 sm:p-5'}`}>
        <div>
          <Link
            to={detailUrl}
            onClick={() => onProductClick?.(product.id)}
            className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
          >
            <h3 className="line-clamp-2 min-h-10 text-[15px] font-semibold leading-5 tracking-[-0.015em] text-tenant-ink transition-colors group-hover:text-tenant-primary">
              {product.name}
            </h3>
          </Link>
          {technicalSubtitle && (
            <p className="mt-1.5 line-clamp-1 text-xs font-medium text-tenant-ink/45">
              {technicalSubtitle}
            </p>
          )}
        </div>

        <div className={`mt-auto flex items-end justify-between gap-3 ${isPlain ? 'pt-3' : 'border-t border-black/8 pt-4'}`}>
          <div className="min-w-0">
            {hasPrice ? (
              <>
                {hasDiscount && (
                  <p className="text-xs text-tenant-ink/40 line-through">{format(originalPrice!)}</p>
                )}
                <div className="flex flex-wrap items-baseline gap-x-1.5">
                  <span className="text-xl font-bold tracking-[-0.035em] text-tenant-ink">
                    {format(price)}
                  </span>
                  {unitLabel && <span className="text-xs font-medium text-tenant-ink/45">/ {unitLabel}</span>}
                </div>
                {product.variants.length > 1 && (
                  <p className="mt-0.5 text-[11px] text-tenant-ink/40">
                    {product.variants.length} variantes
                  </p>
                )}
              </>
            ) : (
              <span className="text-sm font-medium text-tenant-ink/55">Precio a consultar</span>
            )}
          </div>

          {hasPrice ? (
            <button
              type="button"
              onClick={handleAddToCart}
              aria-label={`Comprar ${product.name}`}
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-tenant-primary px-3.5 py-2 text-xs font-semibold text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary"
            >
              <ShoppingCart size={14} strokeWidth={1.75} aria-hidden="true" />
              Agregar
            </button>
          ) : (
            <Link
              to={detailUrl}
              onClick={() => onProductClick?.(product.id)}
              className="inline-flex min-h-10 shrink-0 items-center rounded-full bg-tenant-primary px-3.5 py-2 text-xs font-semibold text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary"
            >
              Consultar
            </Link>
          )}
        </div>
      </div>
    </article>
  );
};
