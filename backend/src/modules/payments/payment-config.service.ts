import { BillingProviderType, PaymentGatewayType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import { decryptSecret, encryptSecret, maskSecret } from '@/lib/crypto';
import { assertBillingAllowed, assertGatewayAllowed } from '@/modules/countries/country.service';
import type { BillingProviderCredentials, PaymentGatewayCredentials } from './payment-types';

export type PaymentConfigView = {
  id: string;
  gateway: PaymentGatewayType;
  appkeyMasked: string;
  credentialsMasked: Record<string, string>;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type BillingConfigView = {
  id: string;
  provider: BillingProviderType;
  isEnabled: boolean;
  credentialsMasked: Record<string, string>;
  /** Campos no secretos (CUIT, punto de venta, condición, entorno) en claro. */
  settings: Record<string, string>;
  createdAt: Date;
  updatedAt: Date;
};

const NON_SECRET_BILLING_KEYS = new Set(['taxId', 'salesPoint', 'issuer', 'environment']);

const toBillingSettings = (value: unknown): Record<string, string> =>
  Object.fromEntries(
    Object.entries(decryptCredentials(value)).filter(([key]) => NON_SECRET_BILLING_KEYS.has(key))
  );

const toBillingConfigView = (row: {
  id: string;
  provider: BillingProviderType;
  credentialsEncrypted: unknown;
  isEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}): BillingConfigView => ({
  id: row.id,
  provider: row.provider,
  isEnabled: row.isEnabled,
  credentialsMasked: maskStoredCredentials(row.credentialsEncrypted),
  settings: toBillingSettings(row.credentialsEncrypted),
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

export type PaymentConfigInput = {
  gateway: PaymentGatewayType;
  appkey?: string;
  credentials?: Record<string, string>;
  isActive: boolean;
};

export type BillingConfigInput = {
  provider: BillingProviderType;
  isEnabled: boolean;
  credentials?: Record<string, string>;
};

const toStoredCredentials = (value: unknown): Record<string, string> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
  );
};

const decryptCredentials = (value: unknown): Record<string, string> => {
  const credentials: Record<string, string> = {};
  for (const [key, encrypted] of Object.entries(toStoredCredentials(value))) {
    credentials[key] = decryptSecret(encrypted);
  }
  return credentials;
};

const maskStoredCredentials = (value: unknown): Record<string, string> => {
  const masked: Record<string, string> = {};
  for (const [key, encrypted] of Object.entries(toStoredCredentials(value))) {
    try {
      masked[key] = maskSecret(decryptSecret(encrypted));
    } catch {
      masked[key] = '****';
    }
  }
  return masked;
};

const toPaymentConfigView = (row: {
  id: string;
  gateway: PaymentGatewayType;
  credentialsEncrypted: unknown;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}): PaymentConfigView => {
  const credentialsMasked = maskStoredCredentials(row.credentialsEncrypted);
  return {
    id: row.id,
    gateway: row.gateway,
    appkeyMasked: credentialsMasked.appkey ?? '',
    credentialsMasked,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
};

export const getPaymentConfigs = async (tenantId: string): Promise<PaymentConfigView[]> => {
  const rows = await prisma.tenantPaymentConfig.findMany({
    where: { tenantId },
    orderBy: { gateway: 'asc' },
  });

  return rows.map(toPaymentConfigView);
};

export const savePaymentConfig = async (
  tenantId: string,
  input: PaymentConfigInput
): Promise<PaymentConfigView> => {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    include: { country: true },
  });

  if (!tenant) {
    throw new AppError('Tenant not found', 404, 'TENANT_NOT_FOUND');
  }

  assertGatewayAllowed(tenant.country, input.gateway);

  const existing = await prisma.tenantPaymentConfig.findUnique({
    where: { tenantId_gateway: { tenantId, gateway: input.gateway } },
  });

  const inputCredentials = {
    ...(input.credentials ?? {}),
    ...(input.appkey ? { appkey: input.appkey } : {}),
  };
  const hasNewCredentials = Object.keys(inputCredentials).length > 0;

  if (!hasNewCredentials && !existing) {
    throw new AppError(
      'credentials are required when creating a payment config',
      400,
      'CREDENTIALS_REQUIRED'
    );
  }

  const existingCredentials = toStoredCredentials(existing?.credentialsEncrypted);

  if (
    (input.gateway === 'LIBELULA' || input.gateway === 'CUCU') &&
    !inputCredentials.appkey &&
    !existingCredentials.appkey
  ) {
    throw new AppError('appkey is required when creating a payment config', 400, 'APPKEY_REQUIRED');
  }

  const encryptedInput = Object.fromEntries(
    Object.entries(inputCredentials).map(([key, value]) => [key, encryptSecret(value)])
  );
  const credentialsEncrypted = {
    ...existingCredentials,
    ...encryptedInput,
  };

  const row = await prisma.$transaction(async (tx) => {
    if (input.isActive) {
      await tx.tenantPaymentConfig.updateMany({
        where: { tenantId, gateway: { not: input.gateway }, isActive: true },
        data: { isActive: false },
      });
    }

    return tx.tenantPaymentConfig.upsert({
      where: { tenantId_gateway: { tenantId, gateway: input.gateway } },
      create: {
        tenantId,
        gateway: input.gateway,
        credentialsEncrypted,
        isActive: input.isActive,
      },
      update: {
        credentialsEncrypted,
        isActive: input.isActive,
      },
    });
  });

  return toPaymentConfigView(row);
};

export const getBillingConfigs = async (tenantId: string): Promise<BillingConfigView[]> => {
  const rows = await prisma.tenantBillingConfig.findMany({
    where: { tenantId },
    orderBy: { provider: 'asc' },
  });

  return rows.map(toBillingConfigView);
};

export const saveBillingConfig = async (
  tenantId: string,
  input: BillingConfigInput
): Promise<BillingConfigView> => {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    include: { country: true },
  });

  if (!tenant) {
    throw new AppError('Tenant not found', 404, 'TENANT_NOT_FOUND');
  }

  assertBillingAllowed(tenant.country, input.provider);

  const existing = await prisma.tenantBillingConfig.findUnique({
    where: { tenantId_provider: { tenantId, provider: input.provider } },
  });

  if (input.isEnabled && !input.credentials && !existing) {
    throw new AppError(
      'credentials are required when enabling a billing config',
      400,
      'CREDENTIALS_REQUIRED'
    );
  }

  // Se fusionan con las credenciales ya guardadas: un campo en blanco en la UI
  // conserva el valor anterior (el certificado PEM de ARCA no se reenvía).
  let credentialsEncrypted: Record<string, string> | undefined;
  if (input.credentials) {
    const encrypted = Object.fromEntries(
      Object.entries(input.credentials).map(([key, value]) => [key, encryptSecret(value)])
    );
    credentialsEncrypted = { ...toStoredCredentials(existing?.credentialsEncrypted), ...encrypted };
  }

  const row = await prisma.tenantBillingConfig.upsert({
    where: { tenantId_provider: { tenantId, provider: input.provider } },
    create: {
      tenantId,
      provider: input.provider,
      isEnabled: input.isEnabled,
      credentialsEncrypted: credentialsEncrypted ?? {},
    },
    update: {
      isEnabled: input.isEnabled,
      ...(credentialsEncrypted ? { credentialsEncrypted } : {}),
    },
  });

  return toBillingConfigView(row);
};

export const getActivePaymentCredentials = async (
  tenantId: string
): Promise<PaymentGatewayCredentials | null> => {
  const row = await prisma.tenantPaymentConfig.findFirst({
    where: { tenantId, isActive: true },
    orderBy: { gateway: 'asc' },
  });

  if (!row) return null;

  return { gateway: row.gateway, credentials: decryptCredentials(row.credentialsEncrypted) };
};

export const getActiveBillingCredentials = async (
  tenantId: string
): Promise<BillingProviderCredentials | null> => {
  const row = await prisma.tenantBillingConfig.findFirst({
    where: { tenantId, isEnabled: true, provider: { not: 'LIBELULA_NATIVE' } },
    orderBy: { provider: 'asc' },
  });

  if (!row) return null;

  const credentials: Record<string, string> = {};
  for (const [key, value] of Object.entries(toStoredCredentials(row.credentialsEncrypted))) {
    credentials[key] = decryptSecret(value);
  }

  return { provider: row.provider, credentials };
};
