import { useState } from "react";
import { Package } from "lucide-react";
import { resolveAssetUrl } from '@/utils/assetUrl';

export const ProductGallery = ({ images }: { images: string[] }) => {
  const [selected, setSelected] = useState<string | null>(images[0] ?? null);
  const active = selected && images.includes(selected) ? selected : images[0] ?? null;

  if (!active) {
    return (
      <div className="flex h-80 w-full flex-col items-center justify-center rounded-2xl border border-black/8 bg-tenant-surface text-tenant-ink/35">
        <Package size={34} strokeWidth={1.4} aria-hidden="true" />
        <p className="mt-3 text-xs font-medium">Imagen próximamente</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl border border-black/8 bg-tenant-surface">
        <img
          src={resolveAssetUrl(active)}
          alt=""
          className="h-80 w-full object-cover transition-transform duration-300 hover:scale-105"
        />
      </div>

      {images.length > 1 && (
        <div className="flex gap-2">
          {images.map((image) => (
            <button
              key={image}
              type="button"
              onClick={() => setSelected(image)}
              aria-label="Ver imagen del producto"
              aria-pressed={active === image}
              className={`size-16 overflow-hidden rounded-lg border-2 transition ${
                active === image
                  ? "border-tenant-primary"
                  : "border-transparent hover:border-black/20"
              }`}
            >
              <img src={resolveAssetUrl(image)} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
