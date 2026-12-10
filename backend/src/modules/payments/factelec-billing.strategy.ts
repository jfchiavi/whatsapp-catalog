import { AppError } from '@/lib/errors';
import type { IBillingStrategy } from './payment-strategy';
import type {
  BillingProviderCredentials,
  EmitInvoiceResult,
  OrderContext,
  OrderContextLine,
} from './payment-types';

const FACTELEC_INVOICE_URL = 'https://api.factelec-api.com/api/v1/facturas';

type FactElecResponse = {
  error?: boolean | string;
  message?: string;
  data?: {
    cuf?: string;
    url?: string;
    pdfUrl?: string;
    pdf?: string;
  };
};

const round2 = (value: number): number => Math.round(value * 100) / 100;

/**
 * Código SIN del producto para FactElec. La columna legada
 * `Variant.codigoProductoSin` sigue siendo la fuente principal; `taxMetadata`
 * es el almacén genérico por proveedor al que se migran los datos.
 */
const resolveProductCode = (line: OrderContextLine): string | null => {
  if (line.codigoProductoSin) return line.codigoProductoSin;

  const metadata = line.taxMetadata;
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return null;

  const factelec = (metadata as Record<string, unknown>).factelec;
  if (!factelec || typeof factelec !== 'object' || Array.isArray(factelec)) return null;

  const code = (factelec as Record<string, unknown>).codigoProductoSin;
  return typeof code === 'string' && code.length > 0 ? code : null;
};

const resolveDocumentType = (document: string): number =>
  /^\d{7,8}$/.test(document) ? 1 : 2; // 1 = CI, 2 = NIT

export class FactElecBillingStrategy implements IBillingStrategy {
  async emitInvoice(
    order: OrderContext,
    config: BillingProviderCredentials
  ): Promise<EmitInvoiceResult> {
    const apiToken = config.credentials.apiToken;
    if (!apiToken) {
      throw new AppError(
        'FactElec apiToken is missing in the billing config',
        500,
        'BILLING_CREDENTIALS_MISSING'
      );
    }

    if (!order.customerNit) {
      throw new AppError(
        'Customer document (NIT/CI) is required to emit a FactElec invoice',
        400,
        'BILLING_DOCUMENT_REQUIRED'
      );
    }

    const detalles = order.lines.map((line) => {
      const productCode = resolveProductCode(line);
      if (!productCode) {
        throw new AppError(
          `Variant ${line.sku} requires codigoProductoSin to emit a FactElec invoice`,
          400,
          'BILLING_PRODUCT_CODE_REQUIRED'
        );
      }

      return {
        codigoProductoSin: productCode,
        codigoProducto: line.sku,
        descripcion: line.description,
        cantidad: line.quantity,
        precioUnitario: round2(line.unitPrice),
        subTotal: round2(line.quantity * line.unitPrice),
      };
    });

    const payload = {
      cliente: {
        nombreRazonSocial: order.customerName,
        numeroDocumento: order.customerNit,
        codigoTipoDocumento: resolveDocumentType(order.customerNit),
      },
      codigoMetodoPago: 1,
      detalles,
    };

    let response: Response;
    try {
      response = await fetch(FACTELEC_INVOICE_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-token': apiToken,
        },
        body: JSON.stringify(payload),
      });
    } catch {
      throw new AppError('Billing gateway is unreachable', 502, 'BILLING_GATEWAY_UNREACHABLE');
    }

    if (!response.ok) {
      throw new AppError(
        `Billing gateway responded with status ${response.status}`,
        502,
        'BILLING_GATEWAY_ERROR'
      );
    }

    const body = (await response.json()) as FactElecResponse;
    const cuf = body.data?.cuf;

    if (!cuf) {
      console.error('[factelec] invoice rejected:', body.message ?? 'missing cuf');
      throw new AppError('Billing gateway did not return a CUF', 502, 'BILLING_GATEWAY_ERROR');
    }

    return {
      invoiceId: cuf,
      invoiceUrl: body.data?.url ?? body.data?.pdfUrl ?? body.data?.pdf ?? null,
    };
  }
}
