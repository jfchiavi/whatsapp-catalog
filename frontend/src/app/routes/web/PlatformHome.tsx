import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, MessageCircle, Store, Wallet } from 'lucide-react';
import { useCountries } from '@/hooks/useCountries';

const VALUE_BLOCKS = [
  {
    icon: Wallet,
    title: 'Comprá en tu moneda',
    description: 'Cada país muestra precios y opciones de pago en su moneda local.',
  },
  {
    icon: Store,
    title: 'Catálogos de tiendas activas',
    description: 'Explorá productos publicados por negocios que operan en tu país.',
  },
  {
    icon: MessageCircle,
    title: 'Contacto directo',
    description: 'Coordiná consultas, entregas y compras directamente con cada tienda.',
  },
] as const;

export default function PlatformHome() {
  const { data: countries, isLoading, error } = useCountries();
  const reduceMotion = useReducedMotion();

  return (
    <div className="min-h-screen bg-zinc-50 text-tenant-ink">
      <header className="border-b border-black/8 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex min-h-18 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="flex items-center gap-3 rounded-lg font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
            aria-label="Marketplace, inicio"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-tenant-primary text-white">
              <Store size={19} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="text-lg tracking-[-0.035em]">Marketplace</span>
          </Link>
          <span className="hidden text-sm text-tenant-ink/45 sm:block">
            Catálogos locales, compra directa
          </span>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-7xl px-4 pb-14 pt-16 sm:px-6 sm:pb-20 sm:pt-24 lg:px-8">
          <div className="max-w-4xl">
            <p className="text-sm font-medium text-tenant-primary">Comprá cerca de casa</p>
            <h1 className="mt-4 max-w-3xl text-balance text-4xl font-semibold leading-[1.02] tracking-[-0.055em] text-tenant-ink sm:text-6xl lg:text-7xl">
              Tu próxima compra empieza en tu país.
            </h1>
            <p className="mt-6 max-w-2xl text-pretty text-base leading-7 text-tenant-ink/55 sm:text-lg sm:leading-8">
              Explorá catálogos locales, descubrí tiendas de tu ciudad y comprá directo con cada
              negocio en su propia moneda.
            </p>
          </div>
        </section>

        <section
          aria-labelledby="countries-title"
          className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 sm:pb-24 lg:px-8"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2
                id="countries-title"
                className="text-2xl font-semibold tracking-[-0.04em] sm:text-3xl"
              >
                Elegí dónde querés comprar
              </h2>
              <p className="mt-2 text-sm text-tenant-ink/45">
                Los catálogos se adaptan al país y a la moneda de cada tienda.
              </p>
            </div>
            {countries && countries.length > 0 && (
              <span className="rounded-full border border-black/8 bg-white px-3 py-1.5 text-xs font-medium text-tenant-ink/50">
                {countries.length} {countries.length === 1 ? 'país disponible' : 'países disponibles'}
              </span>
            )}
          </div>

          {isLoading && (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="h-64 animate-pulse rounded-2xl border border-black/8 bg-white p-6"
                >
                  <div className="size-16 rounded-2xl bg-zinc-100" />
                  <div className="mt-6 h-6 w-2/3 rounded bg-zinc-100" />
                  <div className="mt-3 h-4 w-1/2 rounded bg-zinc-100" />
                </div>
              ))}
            </div>
          )}

          {error && (
            <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
              No pudimos cargar los países disponibles. Recargá la página para volver a intentarlo.
            </div>
          )}

          {!isLoading && !error && countries?.length === 0 && (
            <div className="mt-8 rounded-2xl border border-black/8 bg-white p-10 text-center">
              <p className="font-semibold">Todavía no hay países disponibles.</p>
              <p className="mt-2 text-sm text-tenant-ink/50">
                Estamos preparando nuevos catálogos locales.
              </p>
            </div>
          )}

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {countries?.map((country) => {
              const storeCount = country._count?.tenants ?? 0;

              return (
                <motion.div
                  key={country.code}
                  whileHover={reduceMotion ? undefined : { y: -4 }}
                  whileTap={reduceMotion ? undefined : { scale: 0.99 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Link
                    to={`/${country.slug}`}
                    className="group flex h-full min-h-64 flex-col rounded-2xl border border-black/8 bg-white p-6 shadow-sm shadow-black/[0.025] transition hover:border-tenant-primary/35 hover:shadow-lg hover:shadow-black/[0.06] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tenant-primary"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <span className="flex size-16 items-center justify-center rounded-2xl bg-tenant-primary/10 text-xl font-bold tracking-[-0.04em] text-tenant-primary">
                        {country.code}
                      </span>
                      <ArrowUpRight
                        size={18}
                        strokeWidth={1.75}
                        className="text-tenant-ink/25 transition group-hover:text-tenant-primary"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="mt-6">
                      <h3 className="text-2xl font-semibold tracking-[-0.04em] text-tenant-ink">
                        {country.name}
                      </h3>
                      <p className="mt-1 text-sm text-tenant-ink/45">
                        Moneda local: {country.defaultCurrencyCode}
                      </p>
                      <span className="mt-4 inline-flex rounded-full bg-tenant-surface px-3 py-1.5 text-xs font-medium text-tenant-ink/60">
                        {storeCount} {storeCount === 1 ? 'tienda disponible' : 'tiendas disponibles'}
                      </span>
                    </div>

                    <span className="mt-auto flex items-center gap-2 pt-8 text-sm font-semibold text-tenant-primary">
                      Explorar catálogo
                      <ArrowRight
                        size={16}
                        strokeWidth={1.75}
                        className="transition-transform group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </section>

        <section className="border-t border-black/8 bg-white">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-6 md:grid-cols-3 lg:px-8 lg:py-18">
            {VALUE_BLOCKS.map((value) => {
              const Icon = value.icon;
              return (
                <div key={value.title} className="max-w-sm">
                  <Icon size={24} strokeWidth={1.6} className="text-tenant-primary" aria-hidden="true" />
                  <h2 className="mt-5 text-lg font-semibold tracking-[-0.025em]">{value.title}</h2>
                  <p className="mt-2 text-sm leading-6 text-tenant-ink/50">{value.description}</p>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
