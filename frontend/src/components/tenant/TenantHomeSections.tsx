import { useEffect, useEffectEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BadgePercent,
  Boxes,
  Clock3,
  CreditCard,
  Hammer,
  Headphones,
  Home,
  Layers,
  LayoutGrid,
  Mail,
  MapPin,
  MessageCircle,
  PackageCheck,
  Palette,
  Phone,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react';
import type { Product } from '@/types/product';
import type { TenantHomeContent } from '@/types/storefront';
import { TenantHero, type TenantHeroSlide } from './TenantHero';
import { TenantProductCard } from './TenantProductCard';
import { HorizontalCarousel } from './HorizontalCarousel';
import { recordStorefrontMetric } from '@/services/storefront.api';
import { getStorefrontPaths } from '@/utils/storefrontPaths';
import { resolveAssetUrl } from '@/utils/assetUrl';

interface TenantHomeSectionsProps {
  sections: TenantHomeContent['sections'];
  tenantName: string;
  tenantSlug?: string;
  countrySlug?: string;
  metricTenantSlug?: string;
  whatsappNumber?: string | null;
  products: Product[];
  preview?: boolean;
}

const CATEGORY_ICONS = [Layers, Ruler, Home, Palette, LayoutGrid, Hammer, Boxes, Sparkles] as const;
const BENEFIT_ICONS = [Truck, CreditCard, Headphones, ShieldCheck, PackageCheck, MessageCircle] as const;

function getCategoryIcon(label: string, index: number) {
  const normalized = label.toLowerCase();
  if (/medida|formato|tamaño|tamano/.test(normalized)) return Ruler;
  if (/color|acabado|tono/.test(normalized)) return Palette;
  if (/cielo|techo|plafón|plafon/.test(normalized)) return LayoutGrid;
  if (/pared|piso|muro|interior|exterior/.test(normalized)) return Home;
  if (/instal|sistema|herramienta/.test(normalized)) return Hammer;
  if (/material|colecci|serie/.test(normalized)) return Layers;
  return CATEGORY_ICONS[index % CATEGORY_ICONS.length];
}

function getBenefitIcon(title: string, index: number) {
  const normalized = title.toLowerCase();
  if (/compra|cliente|primera/.test(normalized)) return ShoppingBag;
  if (/descuento|oferta|promoci|promo|%|off/.test(normalized)) return BadgePercent;
  if (/env[ií]o|entrega|despacho|log[ií]stica/.test(normalized)) return Truck;
  if (/financ|cuota|pago|tarjeta/.test(normalized)) return CreditCard;
  if (/atenci|asesor|personal|whatsapp/.test(normalized)) return Headphones;
  if (/garant|calidad|confianza/.test(normalized)) return ShieldCheck;
  if (/retiro|stock|inmediat|disponib/.test(normalized)) return PackageCheck;
  return BENEFIT_ICONS[index % BENEFIT_ICONS.length];
}

function getCategoryImage(products: Product[], attributeKey: string, attributeValue: string) {
  return (
    products.find((product) => {
      const value = product.baseAttributes?.[attributeKey];
      return (
        typeof value !== 'object' &&
        String(value ?? '').trim().toLowerCase() === attributeValue.trim().toLowerCase() &&
        Boolean(product.imageUrl)
      );
    })?.imageUrl ?? null
  );
}

export function TenantHomeSections({
  sections,
  tenantName,
  tenantSlug,
  countrySlug,
  metricTenantSlug,
  whatsappNumber,
  products,
}: TenantHomeSectionsProps) {
  const [currentTime, setCurrentTime] = useState(0);
  const updateCurrentTime = useEffectEvent(() => setCurrentTime(Date.now()));
  const { catalogPath } = getStorefrontPaths(countrySlug, tenantSlug);

  useEffect(() => {
    updateCurrentTime();
    const timerId = window.setInterval(updateCurrentTime, 60_000);
    return () => window.clearInterval(timerId);
  }, []);

  const enabledSections = sections.filter((section) => section.enabled);
  const heroSlides = enabledSections.filter(
    (section): section is TenantHeroSlide => section.type === 'hero'
  );
  const firstHeroId = heroSlides[0]?.id;
  const firstContactId = enabledSections.find((section) => section.type === 'contact')?.id;

  return (
    <>
      {enabledSections.map((section) => {
        if (section.type === 'hero') {
          if (section.id !== firstHeroId) return null;
          return (
            <TenantHero
              key={section.id}
              slides={heroSlides}
              tenantName={tenantName}
              catalogPath={catalogPath}
              onCatalogClick={() =>
                metricTenantSlug && void recordStorefrontMetric(metricTenantSlug, 'CATALOG_CLICK')
              }
            />
          );
        }

        if (section.type === 'categories') {
          if (!section.items.length) return null;
          return (
            <section
              key={section.id}
              aria-labelledby={`${section.id}-title`}
              className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-18 lg:px-8 lg:py-20"
            >
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="max-w-2xl">
                  <h2
                    id={`${section.id}-title`}
                    className="text-3xl font-semibold tracking-[-0.04em] text-tenant-ink sm:text-4xl"
                  >
                    {section.title}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-tenant-ink/50 sm:text-base">
                    Explorá el catálogo por sus atributos y encontrá lo que buscás.
                  </p>
                </div>
                <Link
                  to={catalogPath}
                  onClick={() =>
                    metricTenantSlug && void recordStorefrontMetric(metricTenantSlug, 'CATALOG_CLICK')
                  }
                  className="group inline-flex items-center gap-2 text-sm font-semibold text-tenant-ink transition hover:text-tenant-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
                >
                  Ver catálogo
                  <ArrowRight
                    size={16}
                    strokeWidth={1.75}
                    className="transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </div>

              <div className="mt-8">
                <HorizontalCarousel ariaLabel={section.title} className="pb-2">
                  {section.items.map((item, index) => {
                    const Icon = getCategoryIcon(item.label, index);
                    const imageUrl = getCategoryImage(products, item.attributeKey, item.attributeValue);
                    return (
                      <Link
                        key={`${item.attributeKey}-${item.attributeValue}`}
                        to={`${catalogPath}?${new URLSearchParams({
                          attributeKey: item.attributeKey,
                          attributeValue: item.attributeValue,
                        })}`}
                        onClick={() =>
                          metricTenantSlug &&
                          void recordStorefrontMetric(metricTenantSlug, 'CATEGORY_CLICK', item.label)
                        }
                        className="group flex min-h-64 w-[88vw] shrink-0 snap-start overflow-hidden rounded-3xl border border-black/8 bg-white transition hover:border-tenant-primary/30 hover:shadow-lg hover:shadow-black/5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary sm:w-[calc(50%-0.625rem)]"
                      >
                        <div className="flex w-[55%] flex-col justify-between p-6 sm:p-7">
                          <div>
                            <span className="flex size-10 items-center justify-center rounded-full bg-tenant-primary/10 text-tenant-primary">
                              <Icon size={20} strokeWidth={1.6} aria-hidden="true" />
                            </span>
                            <h3 className="mt-4 line-clamp-2 text-2xl font-semibold leading-tight tracking-[-0.035em] text-tenant-ink">
                              {item.label}
                            </h3>
                            <p className="mt-2 line-clamp-3 text-sm leading-6 text-tenant-ink/50">
                              {item.description || 'Explorá esta selección de productos de la tienda.'}
                            </p>
                          </div>
                          <span className="mt-5 inline-flex w-fit items-center gap-2 rounded-full bg-tenant-primary px-4 py-2 text-xs font-semibold text-white transition group-hover:brightness-110">
                            Ver productos
                            <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
                          </span>
                        </div>
                        <div className="relative w-[45%] overflow-hidden bg-tenant-surface">
                          {imageUrl ? (
                            <img
                              src={resolveAssetUrl(imageUrl)}
                              alt=""
                              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
                              loading="lazy"
                            />
                          ) : (
                            <div className="relative flex h-full w-full items-center justify-center">
                              <div className="absolute -right-8 -top-8 size-32 rounded-full bg-tenant-primary/15" />
                              <div className="absolute -bottom-10 -left-10 size-32 rounded-full border border-tenant-primary/20" />
                              <Icon
                                size={46}
                                strokeWidth={1.3}
                                className="relative text-tenant-primary transition-transform duration-500 group-hover:scale-110"
                                aria-hidden="true"
                              />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-r from-white/10 to-transparent" />
                        </div>
                      </Link>
                    );
                  })}
                </HorizontalCarousel>
              </div>
            </section>
          );
        }

        if (section.type === 'featuredProducts') {
          const featured = section.productIds
            .map((id) => products.find((product) => product.id === id))
            .filter((product): product is Product => product !== undefined && product.active);
          if (!featured.length) return null;

          const itemWidthClass = 'w-[82vw] shrink-0 snap-start sm:w-[15rem] lg:w-[16rem]';

          return (
            <section
              key={section.id}
              id="destacados"
              aria-labelledby={`${section.id}-title`}
              className="bg-zinc-100 py-10 sm:py-14"
            >
              <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
                <div className="rounded-3xl border border-black/8 bg-white p-4 shadow-sm shadow-black/[0.03] sm:p-6 lg:p-7">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <h2
                      id={`${section.id}-title`}
                      className="text-2xl font-semibold tracking-[-0.04em] text-tenant-ink sm:text-3xl"
                    >
                      {section.title}
                    </h2>
                    <Link
                      to={catalogPath}
                      onClick={() =>
                        metricTenantSlug && void recordStorefrontMetric(metricTenantSlug, 'CATALOG_CLICK')
                      }
                      className="group inline-flex items-center gap-2 text-sm font-semibold text-tenant-ink transition hover:text-tenant-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
                    >
                      Ver todos
                      <ArrowRight
                        size={16}
                        strokeWidth={1.75}
                        className="transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </div>

                  <div className="mt-5">
                    <HorizontalCarousel ariaLabel={section.title} className="items-stretch pb-2">
                      {featured.map((product) => (
                        <div key={product.id} className={itemWidthClass}>
                          <TenantProductCard
                            product={product}
                            tenantSlug={tenantSlug}
                            countrySlug={countrySlug}
                            imageAspect="square"
                            appearance="plain"
                            onProductClick={(productId) =>
                              metricTenantSlug &&
                              void recordStorefrontMetric(
                                metricTenantSlug,
                                'FEATURED_PRODUCT_CLICK',
                                productId
                              )
                            }
                          />
                        </div>
                      ))}
                    </HorizontalCarousel>
                  </div>
                </div>
              </div>
            </section>
          );
        }

        if (section.type === 'promotion') {
          if (currentTime > 0 && section.startsAt && Date.parse(section.startsAt) > currentTime) return null;
          if (currentTime > 0 && section.endsAt && Date.parse(section.endsAt) <= currentTime) return null;

          const hasSchedule = Boolean(section.startsAt || section.endsAt);

          return (
            <section
              key={section.id}
              id="promocion"
              aria-labelledby={`${section.id}-title`}
              className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-18 lg:px-8 lg:py-20"
            >
              <div className="overflow-hidden rounded-3xl border border-black/8 bg-tenant-surface">
                <div className="grid lg:grid-cols-[1.02fr_0.98fr]">
                  <div className="flex flex-col justify-center px-6 py-10 sm:px-10 sm:py-12 lg:px-14 lg:py-16">
                    <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-tenant-primary/10 px-3 py-1.5 text-xs font-semibold text-tenant-primary">
                      <Sparkles size={13} strokeWidth={1.75} aria-hidden="true" />
                      {hasSchedule ? 'Promoción por tiempo limitado' : 'Promoción especial'}
                    </span>
                    <h2
                      id={`${section.id}-title`}
                      className="mt-5 max-w-xl text-balance text-3xl font-semibold leading-[1.06] tracking-[-0.045em] text-tenant-ink sm:text-4xl lg:text-5xl"
                    >
                      {section.title}
                    </h2>
                    {section.description && (
                      <p className="mt-4 max-w-lg text-pretty text-sm leading-7 text-tenant-ink/60 sm:text-base">
                        {section.description}
                      </p>
                    )}
                    <Link
                      to={catalogPath}
                      onClick={() =>
                        metricTenantSlug && void recordStorefrontMetric(metricTenantSlug, 'CATALOG_CLICK')
                      }
                      className="mt-8 inline-flex min-h-12 w-fit items-center gap-2.5 rounded-full bg-tenant-primary px-6 py-3 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
                    >
                      {section.ctaLabel}
                      <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="relative min-h-72 p-3 pt-0 sm:min-h-80 sm:p-4 sm:pt-0 lg:min-h-full lg:p-5 lg:pl-0">
                    <div className="relative h-full min-h-72 overflow-hidden rounded-2xl bg-tenant-ink sm:min-h-80">
                      {section.imageUrl ? (
                        <img
                          src={resolveAssetUrl(section.imageUrl)}
                          alt=""
                          className="absolute inset-0 h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="absolute inset-0 overflow-hidden bg-tenant-ink">
                          <div className="absolute -right-12 top-1/4 size-64 rounded-full bg-tenant-primary/50 blur-3xl" />
                          <div className="absolute -bottom-20 -left-10 size-72 rounded-full border border-white/10" />
                          <div className="absolute inset-x-8 bottom-8 flex items-end justify-between gap-6">
                            <span className="text-xs font-medium text-white/50">
                              Selección de temporada
                            </span>
                            <Layers size={42} strokeWidth={1.2} className="text-white/20" aria-hidden="true" />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          );
        }

        if (section.type === 'benefits') {
          return (
            <section
              key={section.id}
              id="beneficios"
              aria-labelledby={`${section.id}-title`}
              className="bg-white"
            >
              <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
                <h2
                  id={`${section.id}-title`}
                  className="text-2xl font-semibold tracking-[-0.035em] text-tenant-ink sm:text-3xl"
                >
                  {section.title}
                </h2>
                <div className="mt-8 rounded-3xl bg-zinc-100 px-5 py-10 sm:px-8 sm:py-12 lg:px-10">
                  <div className="flex flex-wrap justify-center gap-y-10">
                    {section.items.map((benefit, index) => {
                      const Icon = getBenefitIcon(benefit.title, index);
                      return (
                        <div
                          key={`${benefit.title}-${index}`}
                          className="flex w-full flex-col items-center px-3 text-center sm:w-1/2 lg:w-1/4"
                        >
                          <Icon
                            size={54}
                            strokeWidth={1.5}
                            className="text-tenant-primary"
                            aria-hidden="true"
                          />
                          <h3 className="mt-5 max-w-56 text-xl font-bold leading-7 text-tenant-ink">
                            {benefit.title}
                          </h3>
                          <p className="mt-2 max-w-56 text-sm leading-6 text-tenant-ink/55">
                            {benefit.description}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          );
        }

        const isContactAnchor = section.id === firstContactId;
        const hasContactChannels = Boolean(whatsappNumber || section.phone || section.email);

        return (
          <section
            key={section.id}
            id={isContactAnchor ? 'contacto' : undefined}
            aria-labelledby={`${section.id}-title`}
            className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-18 lg:px-8 lg:py-20"
          >
            <div className="overflow-hidden rounded-3xl border border-black/8 bg-white">
              <div className={hasContactChannels ? 'grid lg:grid-cols-[1.05fr_0.95fr]' : 'grid'}>
                <div className="px-6 py-10 sm:px-10 sm:py-12 lg:px-14 lg:py-16">
                  <h2
                    id={`${section.id}-title`}
                    className="max-w-xl text-balance text-3xl font-semibold leading-[1.06] tracking-[-0.045em] text-tenant-ink sm:text-4xl"
                  >
                    {section.title}
                  </h2>
                  <p className="mt-4 max-w-lg text-sm leading-7 text-tenant-ink/55 sm:text-base">
                    Coordiná una visita, resolvé tus dudas o pedí asesoramiento para elegir el producto
                    adecuado.
                  </p>
                  <div className="mt-8 space-y-3 text-sm text-tenant-ink/70">
                    {section.address && (
                      <p className="flex gap-3">
                        <MapPin
                          size={18}
                          strokeWidth={1.6}
                          className="mt-0.5 shrink-0 text-tenant-primary"
                          aria-hidden="true"
                        />
                        <span>{section.address}</span>
                      </p>
                    )}
                    {section.hours && (
                      <p className="flex gap-3">
                        <Clock3
                          size={18}
                          strokeWidth={1.6}
                          className="mt-0.5 shrink-0 text-tenant-primary"
                          aria-hidden="true"
                        />
                        <span>{section.hours}</span>
                      </p>
                    )}
                  </div>
                </div>

                {hasContactChannels && (
                  <div className="border-t border-black/8 bg-tenant-surface/70 px-6 py-10 sm:px-10 sm:py-12 lg:border-l lg:border-t-0 lg:px-12 lg:py-16">
                    <p className="text-sm font-medium text-tenant-ink/45">Canales directos</p>
                    <div className="mt-5 space-y-2.5">
                      {whatsappNumber && (
                        <a
                          href={`https://wa.me/${whatsappNumber}`}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() =>
                            metricTenantSlug &&
                            void recordStorefrontMetric(metricTenantSlug, 'WHATSAPP_CLICK')
                          }
                          className="flex min-h-12 items-center gap-3 rounded-full bg-tenant-primary px-5 py-3 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
                        >
                          <MessageCircle size={18} strokeWidth={1.75} aria-hidden="true" />
                          Escribinos por WhatsApp
                          <ArrowUpRight size={15} strokeWidth={1.75} className="ml-auto" aria-hidden="true" />
                        </a>
                      )}
                      {section.phone && (
                        <a
                          href={`tel:${section.phone}`}
                          className="flex min-h-11 items-center gap-3 rounded-full border border-black/10 bg-white px-5 py-2.5 text-sm font-medium text-tenant-ink/75 transition hover:border-tenant-primary hover:text-tenant-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
                        >
                          <Phone size={17} strokeWidth={1.75} className="text-tenant-primary" aria-hidden="true" />
                          {section.phone}
                        </a>
                      )}
                      {section.email && (
                        <a
                          href={`mailto:${section.email}`}
                          className="flex min-h-11 items-center gap-3 rounded-full border border-black/10 bg-white px-5 py-2.5 text-sm font-medium text-tenant-ink/75 transition hover:border-tenant-primary hover:text-tenant-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
                        >
                          <Mail size={17} strokeWidth={1.75} className="text-tenant-primary" aria-hidden="true" />
                          {section.email}
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      })}
    </>
  );
}
