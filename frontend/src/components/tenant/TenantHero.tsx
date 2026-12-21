import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { TenantHomeContent } from '@/types/storefront';
import { resolveAssetUrl } from '@/utils/assetUrl';

export type TenantHeroSlide = Extract<TenantHomeContent['sections'][number], { type: 'hero' }>;

interface TenantHeroProps {
  slides: TenantHeroSlide[];
  tenantName: string;
  catalogPath: string;
  onCatalogClick?: (slideId: string) => void;
}

export function TenantHero({ slides, tenantName, catalogPath, onCatalogClick }: TenantHeroProps) {
  const visibleSlides = slides.filter((slide) => slide.enabled);
  const [activeIndex, setActiveIndex] = useState(0);
  const reduceMotion = useReducedMotion();

  if (!visibleSlides.length) return null;

  const currentIndex = Math.min(activeIndex, visibleSlides.length - 1);
  const currentSlide = visibleSlides[currentIndex];
  const hasMultipleSlides = visibleSlides.length > 1;

  const goToSlide = (index: number) => {
    setActiveIndex((index + visibleSlides.length) % visibleSlides.length);
  };

  return (
    <section
      className="relative isolate min-h-[34rem] overflow-hidden bg-tenant-ink sm:min-h-[38rem] lg:min-h-[42rem]"
      aria-roledescription={hasMultipleSlides ? 'carrusel' : undefined}
      aria-label={hasMultipleSlides ? 'Portada de la tienda' : undefined}
    >
      <AnimatePresence initial={false}>
        <motion.div
          key={currentSlide.id}
          className="absolute inset-0"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.55, ease: [0.22, 1, 0.36, 1] }}
          aria-hidden="true"
        >
          {currentSlide.imageUrl ? (
            <motion.img
              src={resolveAssetUrl(currentSlide.imageUrl)}
              alt=""
              className="h-full w-full object-cover"
              initial={reduceMotion ? false : { scale: 1.035 }}
              animate={{ scale: 1 }}
              transition={{ duration: reduceMotion ? 0 : 1.4, ease: [0.22, 1, 0.36, 1] }}
            />
          ) : (
            <div className="relative h-full w-full overflow-hidden bg-tenant-ink">
              <div className="absolute -left-24 top-1/3 size-80 rounded-full bg-tenant-primary/45 blur-3xl sm:size-[28rem]" />
              <div className="absolute -right-16 -top-24 size-72 rounded-full border border-white/10 sm:size-[30rem]" />
              <div className="absolute bottom-0 right-0 h-2/3 w-1/2 border-l border-white/10" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-black/10" />
          <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/45 to-transparent" />
        </motion.div>
      </AnimatePresence>

      <div className="relative z-10 mx-auto flex min-h-[34rem] max-w-7xl flex-col justify-center px-4 pb-28 pt-16 sm:min-h-[38rem] sm:px-6 sm:pb-32 sm:pt-20 lg:min-h-[42rem] lg:px-8">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={currentSlide.id}
            className="max-w-3xl"
            initial={reduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: reduceMotion ? 0 : 0.38, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="text-sm font-medium text-white/70">{tenantName}</p>
            <h1 className="mt-4 max-w-3xl text-balance text-4xl font-semibold leading-[1.03] tracking-[-0.045em] text-white sm:text-6xl lg:text-7xl">
              {currentSlide.title}
            </h1>
            {currentSlide.description && (
              <p className="mt-5 max-w-xl text-pretty text-base leading-7 text-white/75 sm:text-lg sm:leading-8">
                {currentSlide.description}
              </p>
            )}
            <Link
              to={catalogPath}
              onClick={() => onCatalogClick?.(currentSlide.id)}
              className="mt-8 inline-flex min-h-12 items-center gap-3 rounded-full bg-tenant-primary px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-black/15 transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              {currentSlide.ctaLabel}
              <ArrowRight size={17} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </motion.div>
        </AnimatePresence>
      </div>

      {hasMultipleSlides && (
        <div className="absolute inset-x-0 bottom-0 z-20">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 pb-5 sm:px-6 sm:pb-6 lg:px-8">
            <div className="flex items-center gap-2" aria-label="Seleccionar diapositiva">
              {visibleSlides.map((slide, index) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => goToSlide(index)}
                  aria-label={`Ir a la diapositiva ${index + 1}: ${slide.title}`}
                  aria-current={index === currentIndex ? 'true' : undefined}
                  className={`h-1.5 rounded-full transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${
                    index === currentIndex ? 'w-9 bg-white' : 'w-4 bg-white/40 hover:bg-white/70'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => goToSlide(currentIndex - 1)}
                aria-label="Diapositiva anterior"
                className="flex size-11 items-center justify-center rounded-full border border-white/25 bg-black/15 text-white backdrop-blur transition hover:bg-white hover:text-tenant-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <ChevronLeft size={19} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => goToSlide(currentIndex + 1)}
                aria-label="Siguiente diapositiva"
                className="flex size-11 items-center justify-center rounded-full border border-white/25 bg-black/15 text-white backdrop-blur transition hover:bg-white hover:text-tenant-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <ChevronRight size={19} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
