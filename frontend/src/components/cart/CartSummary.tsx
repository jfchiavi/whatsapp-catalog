import { useState } from "react";
import { useCartStore } from "../../store/cart.store";
import { useMoney } from "@/hooks/useMoney";
import { useTenant } from "@/hooks/useTenant";
import { Button, WhatsappButton } from "../common/Button";
import { CheckoutResult } from "./CheckoutResult";
import { useInitiatePayment } from "@/hooks/useCheckout";
import {
  describeCheckoutError,
  type CheckoutPaymentResult,
} from "@/services/checkout.api";
import type { OrderData } from "@/services/cart.api";

type Step = "options" | "whatsapp-form" | "online-form" | "result";

const inputClassName =
  "w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm text-tenant-ink placeholder:text-tenant-ink/30 outline-none transition focus:border-tenant-primary focus:ring-2 focus:ring-tenant-primary/15";

const labelClassName = "mb-1.5 block text-[11px] font-semibold text-tenant-ink/50";

export const CartSummary = ({ onClose }: { onClose: () => void }) => {
  const { subtotal, pricing, submitOrder, isSubmitting, branchId, tenantId } =
    useCartStore();
  const { tenant } = useTenant();
  const initiatePayment = useInitiatePayment();
  const { format } = useMoney();

  const [step, setStep] = useState<Step>("options");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<OrderData | null>(null);
  const [payment, setPayment] = useState<CheckoutPaymentResult | null>(null);

  const discountTotal = pricing?.discountTotal ?? 0;
  const total = pricing ? pricing.total : subtotal();
  const hasOnlinePayments = tenant?.hasOnlinePayments === true;

  const formValid = customerName.trim().length > 0 && customerPhone.trim().length > 0;
  const onlineValid = formValid && customerEmail.trim().length > 0;
  const busy = isSubmitting || initiatePayment.isPending;

  const startWhatsApp = () => {
    setErrorMessage(null);
    setStep("whatsapp-form");
  };

  const startOnline = () => {
    setErrorMessage(null);
    setStep("online-form");
  };

  const handleWhatsApp = async () => {
    if (step === "options") {
      startWhatsApp();
      return;
    }
    if (!formValid || busy) return;

    try {
      const order = await submitOrder(customerName, customerPhone);
      if (order?.whatsappUrl) {
        window.open(order.whatsappUrl, "_blank");
      }
      onClose();
    } catch {
      // El error lo maneja la mutación del carrito.
    }
  };

  const handleOnline = async () => {
    if (step === "options") {
      startOnline();
      return;
    }
    if (!onlineValid || !tenantId || busy) return;

    let order: OrderData | null = createdOrder;
    if (!order) {
      let created: OrderData | undefined;
      try {
        created = await submitOrder(customerName, customerPhone);
      } catch {
        setErrorMessage("No se pudo crear el pedido. Verificá la sucursal y el stock.");
        return;
      }
      if (!created) {
        setErrorMessage("No se pudo crear el pedido. Volvé a intentarlo.");
        return;
      }
      order = created;
      setCreatedOrder(created);
    }

    try {
      const result = await initiatePayment.mutateAsync({
        tenantId,
        orderId: order.id,
        customerEmail,
      });
      setPayment(result);
      setStep("result");
    } catch (error) {
      setErrorMessage(describeCheckoutError(error));
    }
  };

  const whatsappDisabled =
    isSubmitting || !branchId || (step === "whatsapp-form" && !formValid);
  const onlineDisabled =
    busy ||
    !branchId ||
    !tenantId ||
    (step === "online-form" && !onlineValid);

  return (
    <div className="space-y-4">
      <div className="space-y-2.5 text-sm">
        <div className="flex justify-between text-tenant-ink/60">
          <span>Subtotal</span>
          <span className="font-medium tabular-nums text-tenant-ink">{format(subtotal())}</span>
        </div>
        {discountTotal > 0 && (
          <div className="flex justify-between text-emerald-600">
            <span>Descuentos</span>
            <span className="font-medium tabular-nums">-{format(discountTotal)}</span>
          </div>
        )}
        <div className="flex items-baseline justify-between border-t border-dashed border-black/12 pt-3">
          <span className="text-sm font-semibold text-tenant-ink">Total</span>
          <span className="text-lg font-bold tabular-nums tracking-[-0.035em] text-tenant-ink">
            {format(total)}
          </span>
        </div>
      </div>

      {step === "result" && payment && tenantId && (
        <CheckoutResult result={payment} tenantId={tenantId} onClose={onClose} />
      )}

      {step !== "result" && (
        <>
          {(step === "whatsapp-form" || step === "online-form") && (
            <div className="space-y-3">
              <label className="block">
                <span className={labelClassName}>Tu nombre</span>
                <input
                  type="text"
                  placeholder="Ej: Juan Pérez"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className={inputClassName}
                />
              </label>
              <label className="block">
                <span className={labelClassName}>Tu teléfono</span>
                <input
                  type="tel"
                  placeholder="Ej: +54 9 11 1234-5678"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className={inputClassName}
                />
              </label>
              {step === "online-form" && (
                <label className="block">
                  <span className={labelClassName}>Tu email</span>
                  <input
                    type="email"
                    placeholder="Para la factura y el pago"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className={inputClassName}
                  />
                </label>
              )}
            </div>
          )}

          {errorMessage && (
            <p
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium leading-5 text-red-700"
              role="alert"
            >
              {errorMessage}
            </p>
          )}

          {step === "options" && (
            <div className="space-y-2.5">
              <p className="text-xs leading-5 text-tenant-ink/50">
                Elegí cómo querés completar tu pedido.
              </p>
              {hasOnlinePayments && (
                <Button
                  onClick={startOnline}
                  disabled={onlineDisabled}
                  colorClassName="bg-tenant-primary hover:brightness-110"
                  className="min-h-12 w-full rounded-full py-3 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Pagar en línea ahora
                </Button>
              )}
              <WhatsappButton
                onClick={startWhatsApp}
                disabled={whatsappDisabled}
                className="min-h-12 w-full justify-center gap-2 rounded-full bg-whatsapp py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                Coordinar pedido por WhatsApp
              </WhatsappButton>
            </div>
          )}

          {step === "whatsapp-form" && (
            <div className="space-y-2.5">
              <WhatsappButton
                onClick={handleWhatsApp}
                disabled={whatsappDisabled}
                className="min-h-12 w-full justify-center gap-2 rounded-full bg-whatsapp py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {isSubmitting ? "Procesando..." : "Confirmar pedido"}
              </WhatsappButton>
              <button
                type="button"
                onClick={() => setStep("options")}
                disabled={isSubmitting}
                className="w-full py-2 text-xs font-semibold text-tenant-ink/50 transition hover:text-tenant-primary disabled:opacity-50"
              >
                Volver
              </button>
            </div>
          )}

          {step === "online-form" && (
            <div className="space-y-2.5">
              <Button
                onClick={handleOnline}
                disabled={onlineDisabled}
                colorClassName="bg-tenant-primary hover:brightness-110"
                className="min-h-12 w-full rounded-full py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {busy ? "Procesando..." : createdOrder ? "Intentar pago de nuevo" : "Continuar al pago"}
              </Button>
              {createdOrder && (
                <WhatsappButton
                  onClick={() => {
                    if (createdOrder.whatsappUrl) {
                      window.open(createdOrder.whatsappUrl, "_blank");
                    }
                    onClose();
                  }}
                  className="min-h-12 w-full justify-center gap-2 rounded-full bg-whatsapp py-3 text-sm font-semibold text-white"
                >
                  Coordinar este pedido por WhatsApp
                </WhatsappButton>
              )}
              <button
                type="button"
                onClick={() => setStep("options")}
                disabled={busy}
                className="w-full py-2 text-xs font-semibold text-tenant-ink/50 transition hover:text-tenant-primary disabled:opacity-50"
              >
                Volver
              </button>
            </div>
          )}
        </>
      )}

      {step !== "result" && (
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 w-full rounded-full border border-black/10 bg-white px-4 py-2.5 text-sm font-semibold text-tenant-ink transition hover:border-tenant-primary/30 hover:bg-tenant-surface hover:text-tenant-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary"
        >
          Seguir comprando
        </button>
      )}
    </div>
  );
};
