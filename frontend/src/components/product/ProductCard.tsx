//src/components/product/ProductCard.tsx
import type { Product } from "../../types/product";
import { Link } from "react-router-dom";
import { Button } from "../common/Button";
import { Package, ShoppingCart } from "lucide-react";
import { useCartStore } from "../../store/cart.store";
import { useMoney } from "../../hooks/useMoney";
import { resolveAssetUrl } from '@/utils/assetUrl';

export const ProductCard = ({ product }: { product: Product }) => {
  const { add } = useCartStore();
  const { format } = useMoney();
  const defaultVariant = product.variants[0];

  const handleAdd = () => {
    if (!defaultVariant) return;
    add(defaultVariant.id, 1);
  };

  return (
    <div className="bg-white rounded shadow hover:shadow-lg transition">
      <Link to={`/product/${product.id}`}>
        {product.imageUrl ? (
          <img
            src={resolveAssetUrl(product.imageUrl)}
            alt={product.name}
            className="h-48 w-full rounded-t object-cover"
          />
        ) : (
          <div className="flex h-48 w-full items-center justify-center rounded-t bg-tenant-surface text-tenant-ink/30">
            <Package size={28} strokeWidth={1.5} aria-hidden="true" />
          </div>
        )}
      </Link>
      <div className="p-4 space-y-2">
        <h3 className="font-semibold">{product.name}</h3>
        {defaultVariant ? (
          <p className="font-bold">{format(defaultVariant.price)}</p>
        ) : (
          <p className="text-gray-400 text-sm">Sin variantes</p>
        )}
        {product.variants.length > 1 && (
          <p className="text-xs text-gray-500">
            {product.variants.length} opciones disponibles
          </p>
        )}
        <Button
          onClick={handleAdd}
          disabled={!defaultVariant}
          className="w-full bg-primary text-white py-2 rounded disabled:opacity-50"
        >
          <ShoppingCart size={18} />
          Agregar al carrito
        </Button>
      </div>
    </div>
  );
};
