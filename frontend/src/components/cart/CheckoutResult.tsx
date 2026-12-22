import { useState } from 'react';
import { useCheckoutStatus } from '@/hooks/useCheckout';
import type { CheckoutPaymentResult } from '@/services/checkout.api';

interface Props {
  result: CheckoutPaymentResult;
  tenantId: string;
  onClose: () => void;
}

const describeStatus = (
  status: string | undefined,
  gatewayStatus: string | null | undefined
): { label: string; className: string } => {
  if (status === 'cancelled') {
    return { label: 'Pedido cancelado', className: 'bg-red-100 text-red-700' };
  }
  if (gatewayStatus === 'paid') {
    return { label: 'Pago confirmado', className: 'bg-emerald-100 text-emerald-700' };
  }
  if (gatewayStatus === 'partial') {
    return { label: 'Pago parcial', className: 'bg-blue-100 text-blue-700' };
  }
  if (gatewayStatus === 'failed') {
    return { label: 'Pago fallido', className: 'bg-red-100 text-red-700' };
  }
  return { label: 'Pendiente de pago', className: 'bg-amber-100 text-amber-800' };
};

export const CheckoutResult = ({ result, tenantId, onClose }: Props) => {
  const { data: status, isFetching } = useCheckoutStatus(tenantId, result.orderId);
  const [copied, setCopied] = useState(false);

  const gatewayStatus = status?.gatewayStatus ?? result.gatewayStatus;
  const statusView = describeStatus(status?.status, gatewayStatus);
  const paymentUrl = status?.paymentUrl ?? result.paymentUrl;
  const qrUrl = status?.qrUrl ?? result.qrUrl;
  const isPaid = gatewayStatus === 'paid';

  const copyLink = async () => {
    if (!paymentUrl) return;
    try {
      await navigator.clipboard.writeText(paymentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // El navegador no permite portapapeles: el enlace sigue visible abajo.
    }
  };

  return (
    <div className="space-y-4 border-t border-black/8 pt-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold tracking-[-0.025em] text-tenant-ink">
          Pago en línea
        </h3>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusView.className}`}
        >
          <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
          {statusView.label}
        </span>
      </div>

      {qrUrl && (
        <div className="space-y-2 rounded-2xl border border-black/8 bg-white p-4 text-center">
          {/* QR servido por la pasarela (Libélula); se muestra tal cual. */}
          <img src={qrUrl} alt="Código QR de pago" className="mx-auto size-48 object-contain" />
          <p className="text-xs leading-5 text-tenant-ink/50">
            Escaneá el QR con tu app de pago bancaria.
          </p>
        </div>
      )}

      {paymentUrl && (
        <div className="space-y-2">
          <a
            href={paymentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-12 w-full items-center justify-center rounded-full bg-tenant-primary px-4 py-3 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary"
          >
            Ir a la pasarela de pagos
          </a>
          <button
            type="button"
            onClick={copyLink}
            className="min-h-11 w-full rounded-full border border-black/10 bg-white px-4 py-2.5 text-sm font-semibold text-tenant-ink transition hover:border-tenant-primary/30 hover:text-tenant-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary"
          >
            {copied ? 'Enlace copiado' : 'Copiar enlace de pago'}
          </button>
        </div>
      )}

      <p className="text-xs leading-5 text-tenant-ink/50">
        {qrUrl
          ? 'El QR y el enlace de pago pueden expirar sin aviso.'
          : 'El enlace de pago puede expirar sin aviso.'}{' '}
        Si deja de funcionar, coordiná el pedido por WhatsApp con la tienda.
      </p>

      {isPaid ? (
        status?.billingInvoiceUrl ? (
          <a
            href={status.billingInvoiceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 w-full items-center justify-center rounded-full border border-tenant-primary/25 bg-tenant-primary/5 px-4 py-2.5 text-sm font-semibold text-tenant-primary transition hover:border-tenant-primary/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary"
          >
            Ver factura
          </a>
        ) : (
          <p className="text-xs leading-5 text-tenant-ink/50">
            Tu pago está confirmado. La factura, si corresponde, estará disponible en breve.
          </p>
        )
      ) : (
        <p className="text-xs leading-5 text-tenant-ink/50">
          {isFetching
            ? 'Actualizando el estado del pago…'
            : 'Estado del pedido: sin confirmar todavía. Podés revisarlo cuando quieras.'}
        </p>
      )}

      <button
        type="button"
        onClick={onClose}
        className="min-h-11 w-full rounded-full border border-black/10 bg-white px-4 py-2.5 text-sm font-semibold text-tenant-ink transition hover:border-tenant-primary/30 hover:bg-tenant-surface hover:text-tenant-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tenant-primary"
      >
        Volver a la tienda
      </button>
    </div>
  );
};
