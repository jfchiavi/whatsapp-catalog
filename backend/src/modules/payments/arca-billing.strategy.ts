import { createArcaClient, type ArcaEnvironment, type IssueInput } from 'facturas';
import { AppError } from '@/lib/errors';
import { toMinorUnits } from '@/lib/money';
import { createArcaStore } from '@/lib/arca-store';
import type { IBillingStrategy } from './payment-strategy';
import type {
  BillingProviderCredentials,
  EmitInvoiceResult,
  OrderContext,
  OrderContextLine,
} from './payment-types';

const SUPPORTED_VAT_RATES = [0, 2.5, 5, 10.5, 21, 27] as const;
type SupportedVatRate = (typeof SUPPORTED_VAT_RATES)[number];
const ISSUER_CONDITIONS = ['monotributo', 'responsable_inscripto', 'exento', 'no_alcanzado'] as const;
const ENVIRONMENTS = ['test', 'production'] as const;

export type ArcaIssuerCondition = (typeof ISSUER_CONDITIONS)[number];
export type ArcaEnvironmentName = (typeof ENVIRONMENTS)[number];

export type ArcaBillingSettings = {
  taxId: string;
  certificatePem: string;
  privateKeyPem: string;
  environment: ArcaEnvironmentName;
  salesPoint: number;
  issuer: ArcaIssuerCondition;
};

const requireCredential = (
  credentials: Record<string, string>,
  key: keyof ArcaBillingSettings
): string => {
  const value = credentials[key];
  if (!value) {
    throw new AppError(
      `ARCA credential ${key} is missing in the billing config`,
      500,
      'BILLING_CREDENTIALS_MISSING'
    );
  }
  return value;
};

export const parseArcaBillingSettings = (
  credentials: Record<string, string>
): ArcaBillingSettings => {
  const taxId = requireCredential(credentials, 'taxId').replace(/\D/g, '');
  if (taxId.length !== 11) {
    throw new AppError('ARCA taxId must be an 11-digit CUIT', 500, 'BILLING_CREDENTIALS_INVALID');
  }

  const environment = credentials.environment;
  if (!ENVIRONMENTS.includes(environment as ArcaEnvironmentName)) {
    throw new AppError(
      'ARCA environment must be "test" or "production"',
      500,
      'BILLING_CREDENTIALS_INVALID'
    );
  }

  const issuer = credentials.issuer;
  if (!ISSUER_CONDITIONS.includes(issuer as ArcaIssuerCondition)) {
    throw new AppError(
      `ARCA issuer must be one of: ${ISSUER_CONDITIONS.join(', ')}`,
      500,
      'BILLING_CREDENTIALS_INVALID'
    );
  }

  const salesPoint = Number(credentials.salesPoint);
  if (!Number.isInteger(salesPoint) || salesPoint < 1 || salesPoint > 9999) {
    throw new AppError('ARCA salesPoint must be a positive integer', 500, 'BILLING_CREDENTIALS_INVALID');
  }

  return {
    taxId,
    certificatePem: requireCredential(credentials, 'certificatePem'),
    privateKeyPem: requireCredential(credentials, 'privateKeyPem'),
    environment: environment as ArcaEnvironmentName,
    salesPoint,
    issuer: issuer as ArcaIssuerCondition,
  };
};

/** `taxMetadata.arca.vatRate` de la variante; obligatorio para Responsable Inscripto. */
const resolveVatRate = (line: OrderContextLine): SupportedVatRate => {
  const taxMetadata = line.taxMetadata;
  const arcaMetadata =
    taxMetadata && typeof taxMetadata === 'object' && !Array.isArray(taxMetadata)
      ? (taxMetadata as Record<string, unknown>).arca
      : undefined;
  const raw =
    arcaMetadata && typeof arcaMetadata === 'object'
      ? (arcaMetadata as Record<string, unknown>).vatRate
      : undefined;
  const vatRate = typeof raw === 'string' ? Number(raw) : raw;

  if (typeof vatRate !== 'number' || !Number.isFinite(vatRate)) {
    throw new AppError(
      `Variant ${line.sku} requires taxMetadata.arca.vatRate to emit an ARCA invoice for a responsable inscripto`,
      400,
      'BILLING_TAX_RATE_REQUIRED'
    );
  }

  if (!(SUPPORTED_VAT_RATES as readonly number[]).includes(vatRate)) {
    throw new AppError(
      `Variant ${line.sku} has an ARCA vatRate ${vatRate} that ARCA does not support`,
      400,
      'BILLING_TAX_RATE_UNSUPPORTED'
    );
  }

  return vatRate as SupportedVatRate;
};

const toUnitPriceString = (unitPrice: number): string => unitPrice.toFixed(6);

/**
 * Arma el input fiscal de ARCA. Los importes van en centavos (`toMinorUnits`);
 * para Responsable Inscripto cada línea lleva `gross` + `vat` y para el resto
 * de las condiciones cada línea lleva `amount`. El receptor se emite siempre
 * como consumidor final en esta fase (factura A queda pendiente).
 */
export const buildArcaIssueInput = (
  order: OrderContext,
  settings: ArcaBillingSettings
): IssueInput => {
  const currencyCode = order.currencyCode ?? 'ARS';
  if (currencyCode.toUpperCase() !== 'ARS') {
    throw new AppError(
      `ARCA only issues vouchers in ARS, received ${currencyCode}`,
      400,
      'BILLING_CURRENCY_UNSUPPORTED'
    );
  }

  const common = {
    salesPoint: settings.salesPoint,
    to: { condition: 'consumidor_final' as const },
    currency: 'ARS' as const,
  };

  const prepared = order.lines.map((line) => ({
    line,
    base: {
      description: line.description.slice(0, 4000),
      code: line.sku.slice(0, 50),
      quantity: line.quantity,
      unitPrice: toUnitPriceString(line.unitPrice),
    },
    amount: toMinorUnits(line.quantity * line.unitPrice, 'ARS'),
  }));

  if (settings.issuer === 'responsable_inscripto') {
    return {
      ...common,
      issuer: settings.issuer,
      items: prepared.map(({ line, base, amount }) => ({
        ...base,
        gross: amount,
        vat: resolveVatRate(line),
      })),
    };
  }

  return {
    ...common,
    issuer: settings.issuer,
    items: prepared.map(({ base, amount }) => ({ ...base, amount })),
  };
};

export class ArcaBillingStrategy implements IBillingStrategy {
  async emitInvoice(
    order: OrderContext,
    config: BillingProviderCredentials
  ): Promise<EmitInvoiceResult> {
    const settings = parseArcaBillingSettings(config.credentials);
    const client = createArcaClient({
      taxId: settings.taxId,
      certificatePem: settings.certificatePem,
      privateKeyPem: settings.privateKeyPem,
      environment: settings.environment as ArcaEnvironment,
      store: createArcaStore(),
    });

    const outcome = await client.issue(buildArcaIssueInput(order, settings), {
      idempotencyKey: order.id,
    });

    if (outcome.kind === 'authorized') {
      return { invoiceId: outcome.voucher.cae, invoiceUrl: outcome.voucher.qr ?? null };
    }

    if (outcome.kind === 'rejected') {
      console.error(
        '[arca] invoice rejected:',
        outcome.issues.map((issue) => `${issue.code ?? issue.category}: ${issue.message}`)
      );
      throw new AppError('ARCA rejected the invoice', 502, 'BILLING_GATEWAY_ERROR');
    }

    if (outcome.kind === 'indeterminate') {
      console.error('[arca] invoice indeterminate, reconciling with the same key:', order.id);
      throw new AppError(
        'ARCA could not confirm the invoice; retry with the same order to reconcile it',
        502,
        'BILLING_INDETERMINATE'
      );
    }

    console.error('[arca] invoice conflict on the reserved number:', order.id);
    throw new AppError('ARCA reports a conflicting voucher number', 409, 'BILLING_CONFLICT');
  }
}
