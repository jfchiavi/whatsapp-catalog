import { ImageOff, Minus, Plus, Trash2 } from "lucide-react";
import { useCartStore } from "../../store/cart.store";
import { useMoney } from "@/hooks/useMoney";
import type { CartItem as CartItemType } from "../../store/cart.store";
import { resolveAssetUrl } from '@/utils/assetUrl';

interface Props {
  item: CartItemType;
  branchId: string | null;
}

export const CartItem = ({ item }: Props) => {
  const { remove, update } = useCartStore();
  const { format } = useMoney();

  return (
    <div className="grid grid-cols-[72px_minmax(0,1fr)_auto] gap-3.5 border-b border-black/8 py-4 last:border-b-0">
      <div className="size-18 shrink-0 overflow-hidden rounded-tenant bg-tenant-surface">
        {item.productImageUrl ? (
          <img
            src={resolveAssetUrl(item.productImageUrl)}
            alt=""
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-tenant-ink/25">
            <ImageOff size={20} strokeWidth={1.5} aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-semibold leading-5 tracking-[-0.015em] text-tenant-ink">
          {item.productName}
        </p>
        <p className="mt-1 text-xs font-medium text-tenant-ink/50">
          {format(item.unitPriceSnapshot)} <span className="font-normal text-tenant-ink/35">c/u</span>
        </p>
        {Object.keys(item.variantAttributes).length > 0 && (
          <p className="mt-0.5 line-clamp-1 text-[11px] text-tenant-ink/40">
            {Object.entries(item.variantAttributes)
              .map(([key, value]) => `${key}: ${value}`)
              .join(" · ")}
          </p>
        )}

        <div className="mt-2.5 inline-flex items-center gap-0.5 rounded-full border border-black/8 bg-tenant-surface/70 p-0.5">
          <button
            type="button"
            onClick={() => update(item.id, Math.max(1, item.quantity - 1))}
            aria-label={`Reducir cantidad de ${item.productName}`}
            className="flex size-7 items-center justify-center rounded-full bg-white text-tenant-ink shadow-sm transition hover:text-tenant-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary"
          >
            <Minus size={12} strokeWidth={2} aria-hidden="true" />
          </button>

          <span className="min-w-6 text-center text-xs font-semibold tabular-nums text-tenant-ink">
            {item.quantity}
          </span>

          <button
            type="button"
            onClick={() => update(item.id, item.quantity + 1)}
            aria-label={`Aumentar cantidad de ${item.productName}`}
            className="flex size-7 items-center justify-center rounded-full bg-white text-tenant-ink shadow-sm transition hover:text-tenant-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary"
          >
            <Plus size={12} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="flex flex-col items-end justify-between">
        <button
          type="button"
          onClick={() => remove(item.id)}
          aria-label={`Quitar ${item.productName} del carrito`}
          className="flex size-8 items-center justify-center rounded-full text-tenant-ink/35 transition hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
        >
          <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>

        <p className="text-sm font-semibold tabular-nums tracking-[-0.02em] text-tenant-ink">
          {format(item.unitPriceSnapshot * item.quantity)}
        </p>
      </div>
    </div>
  );
};
