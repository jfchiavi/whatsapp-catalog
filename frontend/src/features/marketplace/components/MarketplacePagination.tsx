import { ChevronLeft, ChevronRight } from 'lucide-react';

interface MarketplacePaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

function getPageItems(page: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = new Set([1, totalPages, page - 1, page, page + 1]);
  const visible = [...pages]
    .filter((value) => value >= 1 && value <= totalPages)
    .sort((a, b) => a - b);
  const result: (number | 'ellipsis')[] = [];

  visible.forEach((value, index) => {
    if (index > 0 && value - visible[index - 1] > 1) result.push('ellipsis');
    result.push(value);
  });

  return result;
}

export function MarketplacePagination({
  page,
  pageSize,
  total,
  onPageChange,
}: MarketplacePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label="Paginación de productos"
      className="mt-10 flex flex-wrap items-center justify-center gap-1.5"
    >
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        aria-label="Página anterior"
        className="flex size-10 items-center justify-center rounded-full border border-black/10 bg-white text-tenant-ink transition hover:border-tenant-primary hover:text-tenant-primary disabled:cursor-not-allowed disabled:opacity-35"
      >
        <ChevronLeft size={17} strokeWidth={1.75} aria-hidden="true" />
      </button>

      {getPageItems(page, totalPages).map((item, index) =>
        item === 'ellipsis' ? (
          <span
            key={`ellipsis-${index}`}
            className="flex size-10 items-center justify-center text-sm text-tenant-ink/35"
          >
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onPageChange(item)}
            aria-current={item === page ? 'page' : undefined}
            className={`flex size-10 items-center justify-center rounded-full text-sm font-medium transition ${
              item === page
                ? 'bg-tenant-primary text-white'
                : 'border border-black/10 bg-white text-tenant-ink/65 hover:border-tenant-primary hover:text-tenant-primary'
            }`}
          >
            {item}
          </button>
        )
      )}

      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="Página siguiente"
        className="flex size-10 items-center justify-center rounded-full border border-black/10 bg-white text-tenant-ink transition hover:border-tenant-primary hover:text-tenant-primary disabled:cursor-not-allowed disabled:opacity-35"
      >
        <ChevronRight size={17} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </nav>
  );
}
