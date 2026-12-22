import { useEffect, useRef, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useCartStore } from "../../store/cart.store";
import { useCatalogBranches } from "../../hooks/useCatalog";
import { useTenant } from "@/hooks/useTenant";
import { CartItem } from "./CartItem";
import { CartSummary } from "./CartSummary";
import { ChevronDown, MapPin, ShoppingBag, X } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
}

export const CartDrawer = ({ open, onClose }: Props) => {
  const { items, branchId, setBranch, isLoading } = useCartStore();
  const { tenant } = useTenant();
  const { data: branches } = useCatalogBranches();
  const reduceMotion = useReducedMotion();
  const autoBranchTriedRef = useRef(false);

  // La sucursal se auto-selecciona una sola vez (primera activa del tenant):
  // la tienda pública no debe exigirle al visitante que elija una para empezar.
  // El ref evita repetir el PATCH en cada render mientras la query del carrito
  // refresca (un PATCH por render cancelaría el refetch en vuelo).
  useEffect(() => {
    if (branchId) {
      autoBranchTriedRef.current = true;
      return;
    }
    if (autoBranchTriedRef.current) return;
    if (!branches || branches.length === 0) return;

    autoBranchTriedRef.current = true;
    setBranch(branches[0].id);
  }, [branchId, branches, setBranch]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          {/* Overlay */}
          <motion.div
            className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px]"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />

          {/* Drawer */}
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Carrito de compras"
            className="
              fixed inset-y-0 right-0 z-50 flex h-full w-full flex-col overflow-hidden
              bg-white shadow-2xl shadow-black/20 md:w-[480px] md:rounded-l-[2rem]
              md:border-l md:border-black/8
            "
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={reduceMotion ? { duration: 0 } : { type: "spring", damping: 28, stiffness: 260 }}
            style={
              (tenant?.primaryColor
                ? { '--tenant-primary': tenant.primaryColor }
                : {}) as CSSProperties
            }
          >
            {/* Header */}
            <div className="flex shrink-0 items-start justify-between gap-4 px-5 pb-4 pt-5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-tenant-primary/10 text-tenant-primary">
                  <ShoppingBag size={20} strokeWidth={1.75} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-xl font-semibold tracking-[-0.04em] text-tenant-ink">
                    Tu carrito
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-tenant-ink/45">
                    {items.length === 0
                      ? "Todavía no agregaste productos"
                      : `${items.length} ${items.length === 1 ? "producto" : "productos"} seleccionados`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar carrito"
                className="flex size-10 shrink-0 items-center justify-center rounded-full border border-black/8 bg-white text-tenant-ink/55 transition hover:border-tenant-primary/30 hover:bg-tenant-surface hover:text-tenant-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary"
              >
                <X size={19} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            {/* Branch Selector */}
            {branches && branches.length > 1 && (
              <div className="shrink-0 border-y border-black/8 bg-tenant-surface/55 px-5 py-3">
                <label
                  htmlFor="cart-branch"
                  className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-tenant-ink/50"
                >
                  <MapPin size={12} strokeWidth={1.75} aria-hidden="true" />
                  Retirá o recibí desde
                </label>
                <div className="relative">
                  <select
                    id="cart-branch"
                    value={branchId || ""}
                    onChange={(e) => {
                      if (e.target.value) {
                        setBranch(e.target.value);
                      }
                    }}
                    className="min-h-10 w-full cursor-pointer appearance-none rounded-xl border border-black/10 bg-white py-2 pl-3 pr-9 text-sm font-medium text-tenant-ink outline-none transition focus:border-tenant-primary focus:ring-2 focus:ring-tenant-primary/15"
                  >
                    {branches.map((branch) => (
                      <option key={branch.id} value={branch.id}>
                        {branch.name}
                        {branch.address ? ` - ${branch.address}` : ""}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={15}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-tenant-ink/40"
                  />
                </div>
              </div>
            )}

            {branches && branches.length === 1 && (
              <div className="flex shrink-0 items-center gap-2 border-y border-black/8 bg-tenant-surface/55 px-5 py-3 text-xs font-medium text-tenant-ink/50">
                <MapPin size={13} strokeWidth={1.75} aria-hidden="true" />
                <span>
                  Sucursal:{" "}
                  <span className="font-semibold text-tenant-ink/75">{branches[0].name}</span>
                </span>
              </div>
            )}

            {/* Items */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-1">
              {isLoading ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 pb-12">
                  <span className="size-8 animate-spin rounded-full border-2 border-black/10 border-t-tenant-primary" />
                  <p className="text-sm text-tenant-ink/45">Cargando carrito...</p>
                </div>
              ) : items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-4 pb-12 text-center">
                  <span className="flex size-18 items-center justify-center rounded-full bg-tenant-surface text-tenant-primary/70">
                    <ShoppingBag size={28} strokeWidth={1.5} aria-hidden="true" />
                  </span>
                  <p className="mt-4 text-base font-semibold tracking-[-0.02em] text-tenant-ink">
                    Tu carrito está vacío
                  </p>
                  <p className="mt-1 max-w-60 text-sm leading-6 text-tenant-ink/45">
                    Explorá el catálogo y agregá los productos que te interesen.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-5 inline-flex min-h-11 items-center rounded-full bg-tenant-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary"
                  >
                    Seguir comprando
                  </button>
                </div>
              ) : (
                items.map((item) => (
                  <CartItem key={item.id} item={item} branchId={branchId} />
                ))
              )}
            </div>

            {/* Summary */}
            {items.length > 0 && (
              <div className="max-h-[52%] shrink-0 overflow-y-auto border-t border-black/8 bg-tenant-surface/40 p-5">
                <CartSummary onClose={onClose} />
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
};
