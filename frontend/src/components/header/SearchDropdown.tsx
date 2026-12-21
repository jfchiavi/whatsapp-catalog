import { Link } from "react-router-dom";
import { Clock3, ImageOff, Search } from "lucide-react";
import type { Product } from "@/types/product";
import { resolveAssetUrl } from '@/utils/assetUrl';

interface Props {
  query: string;
  results: Product[];
  history: string[];
  onSelect: (value: string) => void;
  onClose?: () => void;
  storePath?: string;
}

function getTechnicalLabel(product: Product) {
  const base = product.baseAttributes ?? {};
  return [base.material, base.medida]
    .filter((value) => typeof value === "string" || typeof value === "number")
    .map(String)
    .join(" · ");
}

export const SearchDropdown = ({
  query,
  results,
  history,
  onSelect,
  onClose,
  storePath,
}: Props) => {
  if (!query) {
    return (
      <div className="p-2">
        <p className="px-3 pb-2 pt-1 text-xs font-medium text-tenant-ink/45">
          Búsquedas recientes
        </p>
        {history.length === 0 && (
          <div className="flex items-center gap-2 px-3 py-4 text-sm text-tenant-ink/45">
            <Search size={15} strokeWidth={1.75} aria-hidden="true" />
            Buscá por producto, material o medida.
          </div>
        )}
        {history.map((term) => (
          <button
            key={term}
            type="button"
            onClick={() => onSelect(term)}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-tenant-ink/75 transition hover:bg-tenant-surface hover:text-tenant-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary"
          >
            <Clock3 size={14} strokeWidth={1.75} className="text-tenant-ink/35" aria-hidden="true" />
            {term}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="p-2">
      {results.map((product) => (
        <Link
          key={product.id}
          to={storePath ? `${storePath}/product/${product.id}` : `/product/${product.id}`}
          onClick={onClose}
          className="flex items-center gap-3 rounded-xl p-2.5 transition hover:bg-tenant-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary"
        >
          <div className="size-12 shrink-0 overflow-hidden rounded-lg bg-tenant-surface">
            {product.imageUrl ? (
              <img
                src={resolveAssetUrl(product.imageUrl)}
                alt=""
                className="h-full w-full object-cover"
                loading="lazy"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-tenant-ink/25">
                <ImageOff size={17} strokeWidth={1.5} aria-hidden="true" />
              </div>
            )}
          </div>
          <div className="min-w-0">
            <p className="line-clamp-1 text-sm font-medium text-tenant-ink">{product.name}</p>
            {getTechnicalLabel(product) && (
              <p className="mt-0.5 line-clamp-1 text-xs text-tenant-ink/45">
                {getTechnicalLabel(product)}
              </p>
            )}
          </div>
        </Link>
      ))}

      {results.length === 0 && (
        <p className="px-3 py-5 text-sm text-tenant-ink/45">
          No encontramos productos para “{query}”.
        </p>
      )}
    </div>
  );
};
