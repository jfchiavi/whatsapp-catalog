import { ShoppingCart } from "lucide-react";
import { useCartStore } from "../../store/cart.store";
import { useState } from "react";
import { CartDrawer } from "../cart/CartDrawer";

interface CartButtonProps {
  variant?: "default" | "onPrimary";
}

export const CartButton = ({ variant = "default" }: CartButtonProps) => {
  const { totalItems } = useCartStore();
  const [open, setOpen] = useState(false);
  const itemCount = totalItems();
  const onPrimary = variant === "onPrimary";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={itemCount > 0 ? `Abrir carrito, ${itemCount} productos` : "Abrir carrito"}
        className={`relative flex size-11 items-center justify-center rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 ${
          onPrimary
            ? "bg-white text-tenant-ink shadow-sm hover:text-tenant-primary focus-visible:outline-white"
            : "border border-black/10 bg-white text-tenant-ink hover:border-tenant-primary hover:text-tenant-primary focus-visible:outline-tenant-primary"
        }`}
      >
        <ShoppingCart size={20} strokeWidth={1.75} aria-hidden="true" />
        {itemCount > 0 && (
          <span
            className={`absolute -right-1 -top-1 flex min-h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none ring-2 ${
              onPrimary
                ? "bg-tenant-ink text-white ring-white"
                : "bg-tenant-primary text-white ring-white"
            }`}
          >
            {itemCount > 99 ? "99+" : itemCount}
          </span>
        )}
      </button>
      <CartDrawer open={open} onClose={() => setOpen(false)} />
    </>
  );
};
