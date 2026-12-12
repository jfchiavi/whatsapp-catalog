import { useEffect, useRef, type CSSProperties } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { TenantProvider } from '@/app/providers/TenantProvider';
import { Header } from '@/components/header/Header';
import { TenantProductCard } from '@/components/tenant/TenantProductCard';
import { TenantHomeSections } from '@/components/tenant/TenantHomeSections';
import { TenantFooter } from '@/components/tenant/TenantFooter';
import { useCatalogProducts } from '@/hooks/useCatalog';
import { usePublishedTenantHome } from '@/hooks/useStorefront';
import { recordStorefrontMetric } from '@/services/storefront.api';
import { useTenant } from '@/hooks/useTenant';
import type { TenantHomeContent } from '@/types/storefront';

export function TenantHomeContent() {
  const hasRecordedView = useRef(false);
  const { tenantSlug, countrySlug } = useParams();
  const { tenant, loading: tenantLoading, error: tenantError } = useTenant();
  const metricTenantSlug = tenant?.slug;
  const { data: products = [], isLoading, error } = useCatalogProducts();
  const { data: publishedHome } = usePublishedTenantHome(tenant?.slug);
  const storePath =
    countrySlug && tenantSlug ? `/${countrySlug}/${tenantSlug}` : tenantSlug ? `/t/${tenantSlug}` : '';
  const catalogPath = storePath ? `${storePath}/catalogo` : '/catalogo';
  const publishedProducts = products.filter((product) => product.active);
  const heroProduct = publishedProducts.find((product) => product.imageUrl);
  const fallbackHero: Extract<TenantHomeContent['sections'][number], { type: 'hero' }> = {
    id: 'hero-fallback',
    type: 'hero',
    enabled: true,
    title: tenant?.name ?? '',
    description: tenant?.description ?? 'Explorá los productos publicados por esta tienda.',
    imageUrl: heroProduct?.imageUrl ?? null,
    ctaLabel: 'Ver catálogo',
  };
  const sections = publishedHome?.content.sections ?? [fallbackHero];
  const contactSection = sections.find(
    (section): section is Extract<TenantHomeContent['sections'][number], { type: 'contact' }> =>
      section.type === 'contact' && section.enabled
  );

  useEffect(() => {
    if (!metricTenantSlug || hasRecordedView.current) return;
    hasRecordedView.current = true;
    void recordStorefrontMetric(metricTenantSlug, 'HOME_VIEW');
  }, [metricTenantSlug]);

  if (tenantLoading || isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <p className="text-sm text-gray-500">Cargando tienda...</p>
      </div>
    );
  }

  if (tenantError || !tenant) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white px-4">
        <div className="max-w-md text-center">
          <h1 className="text-xl font-semibold text-gray-950">Tienda no encontrada</h1>
          <p className="mt-2 text-sm text-gray-600">La tienda solicitada no existe o no está activa.</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-white text-tenant-ink"
      style={{ '--tenant-primary': tenant.primaryColor } as CSSProperties}
    >
      <Header sections={sections} />

      <main>
        <TenantHomeSections
          sections={sections}
          tenantName={tenant.name}
          tenantSlug={tenantSlug}
          countrySlug={countrySlug}
          metricTenantSlug={tenant.slug}
          whatsappNumber={tenant.whatsappNumber}
          products={publishedProducts}
        />

        {!sections.some((section) => section.type === 'featuredProducts' && section.enabled) && (
          <section className="border-y border-black/8 bg-tenant-surface/70">
            <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-18 lg:px-8 lg:py-20">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="text-3xl font-semibold tracking-[-0.04em] text-tenant-ink sm:text-4xl">
                    Productos del catálogo
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-tenant-ink/50 sm:text-base">
                    {publishedProducts.length} productos publicados por {tenant.name}.
                  </p>
                </div>
                <Link
                  to={catalogPath}
                  onClick={() => tenant.slug && void recordStorefrontMetric(tenant.slug, 'CATALOG_CLICK')}
                  className="group hidden items-center gap-2 text-sm font-semibold text-tenant-ink transition hover:text-tenant-primary sm:inline-flex"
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

              {error ? (
                <p className="py-12 text-sm text-red-700" role="alert">
                  No se pudieron cargar los productos. Podés volver a intentarlo desde el catálogo.
                </p>
              ) : publishedProducts.length > 0 ? (
                <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {publishedProducts.slice(0, 3).map((product) => (
                    <TenantProductCard
                      key={product.id}
                      product={product}
                      tenantSlug={tenantSlug}
                      countrySlug={countrySlug}
                      onProductClick={(productId) =>
                        void recordStorefrontMetric(tenant.slug, 'FEATURED_PRODUCT_CLICK', productId)
                      }
                    />
                  ))}
                </div>
              ) : (
                <div className="py-12 text-sm text-tenant-ink/55">
                  Todavía no hay productos publicados. Consultá el catálogo más adelante.
                </div>
              )}

              <Link
                to={catalogPath}
                onClick={() => tenant.slug && void recordStorefrontMetric(tenant.slug, 'CATALOG_CLICK')}
                className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-full border border-tenant-ink/20 px-5 py-2.5 text-sm font-semibold text-tenant-ink transition hover:border-tenant-primary hover:bg-tenant-primary hover:text-white sm:hidden"
              >
                Ir al catálogo
                <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          </section>
        )}
      </main>

      <TenantFooter
        tenantName={tenant.name}
        tenantDescription={tenant.description}
        logoUrl={tenant.logoUrl}
        whatsappNumber={tenant.whatsappNumber}
        contact={contactSection}
        storePath={storePath}
        catalogPath={catalogPath}
        onWhatsAppClick={() =>
          void recordStorefrontMetric(tenant.slug, 'WHATSAPP_CLICK')
        }
      />
    </div>
  );
}

export default function TenantHome() {
  const { tenantSlug, countrySlug } = useParams();

  return (
    <TenantProvider slug={tenantSlug} countrySlug={countrySlug}>
      <TenantHomeContent />
    </TenantProvider>
  );
}