import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface HorizontalCarouselProps {
  children: ReactNode;
  ariaLabel: string;
  className?: string;
}

export function HorizontalCarousel({ children, ariaLabel, className = '' }: HorizontalCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollBack, setCanScrollBack] = useState(false);
  const [canScrollForward, setCanScrollForward] = useState(false);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const updateScrollState = () => {
      setCanScrollBack(track.scrollLeft > 4);
      setCanScrollForward(track.scrollLeft + track.clientWidth < track.scrollWidth - 4);
    };

    updateScrollState();
    track.addEventListener('scroll', updateScrollState, { passive: true });
    const resizeObserver = new ResizeObserver(updateScrollState);
    resizeObserver.observe(track);

    return () => {
      track.removeEventListener('scroll', updateScrollState);
      resizeObserver.disconnect();
    };
  }, [children]);

  const scroll = (direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollBy({
      left: direction * track.clientWidth * 0.82,
      behavior: reduceMotion ? 'auto' : 'smooth',
    });
  };

  return (
    <div className="relative">
      <div
        ref={trackRef}
        role="region"
        aria-label={ariaLabel}
        aria-roledescription="carrusel"
        className={`scrollbar-none flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 sm:gap-5 ${className}`}
      >
        {children}
      </div>

      {canScrollBack && (
        <button
          type="button"
          onClick={() => scroll(-1)}
          aria-label="Ver elementos anteriores"
          className="absolute left-2 top-1/2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white/90 text-tenant-ink shadow-sm backdrop-blur transition hover:border-tenant-primary hover:text-tenant-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary md:flex"
        >
          <ChevronLeft size={19} strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}

      {canScrollForward && (
        <button
          type="button"
          onClick={() => scroll(1)}
          aria-label="Ver más elementos"
          className="absolute right-2 top-1/2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white/90 text-tenant-ink shadow-sm backdrop-blur transition hover:border-tenant-primary hover:text-tenant-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary md:flex"
        >
          <ChevronRight size={19} strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
