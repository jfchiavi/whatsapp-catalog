import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { IssueInput } from 'facturas';
import { prisma } from '../src/lib/prisma';
import { AppError } from '../src/lib/errors';
import { saveBillingConfig } from '../src/modules/payments/payment-config.service';
import { retryOrderBilling } from '../src/modules/payments/billing.service';
import { createArcaStore } from '../src/lib/arca-store';
import { generateAccessToken } from '../src/lib/auth';
import { POST as retryPOST } from '../src/app/api/orders/[id]/billing/retry/route';
import { BillingContext } from '../src/modules/payments/payment-context';
import { getBillingStrategy } from '../src/modules/payments/payment-strategy';
import { registerBuiltinStrategies } from '../src/modules/payments/builtin-strategies';
import {
  ArcaBillingStrategy,
  buildArcaIssueInput,
  parseArcaBillingSettings,
} from '../src/modules/payments/arca-billing.strategy';
import type { BillingProviderCredentials, OrderContext } from '../src/modules/payments/payment-types';

type FacturasModule = typeof import('facturas');

vi.mock('facturas', async (importOriginal) => {
  const actual = await importOriginal<FacturasModule>();
  return { ...actual, createArcaClient: vi.fn() };
});

const facturas = (await import('facturas')) as FacturasModule;
const createArcaClientMock = vi.mocked(facturas.createArcaClient);

const certificatePem = '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----';
const privateKeyPem = '-----BEGIN PRIVATE KEY-----\nMIIB\n-----END PRIVATE KEY-----';

// Las credenciales viajan siempre como strings (se guardan cifradas en JSON).
const settings = {
  taxId: '20123456786',
  certificatePem,
  privateKeyPem,
  environment: 'test',
  salesPoint: '3',
  issuer: 'monotributo',
};

const orderFor = (overrides: Partial<OrderContext> = {}): OrderContext => ({
  id: '5f0d0f36-0000-4000-8000-000000000001',
  tenantId: 'tenant-ar',
  totalSnapshot: 200,
  currencyCode: 'ARS',
  customerName: 'Cliente AR',
  customerPhone: '5491112345678',
  lines: [{ sku: 'SKU-1', description: 'Producto', quantity: 2, unitPrice: 100 }],
  ...overrides,
});

const credentials = (overrides: Partial<Record<string, string>> = {}): Record<string, string> => ({
  ...settings,
  ...overrides,
});

const expectAppError = (fn: () => unknown, code: string): void => {
  let caught: unknown;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(AppError);
  expect((caught as AppError).code).toBe(code);
};

/** `preview()` del SDK real valida el input fiscal sin hacer I/O. */
const previewWith = async (input: IssueInput) => {
  const actual = await vi.importActual<FacturasModule>('facturas');
  return actual
    .createArcaClient({
      taxId: settings.taxId,
      certificatePem,
      privateKeyPem,
      environment: 'test',
    })
    .preview(input);
};

describe('ArcaBillingStrategy', () => {
  describe('parseArcaBillingSettings', () => {
    it('accepts a complete ARCA credential set', () => {
      expect(parseArcaBillingSettings(credentials())).toEqual({ ...settings, salesPoint: 3 });
    });

    it('normalizes the CUIT and rejects incomplete credentials', () => {
      expect(parseArcaBillingSettings(credentials({ taxId: '20.123.456.78-6' })).taxId).toBe(
        '20123456786'
      );

      expectAppError(
        () => parseArcaBillingSettings(credentials({ taxId: undefined as unknown as string })),
        'BILLING_CREDENTIALS_MISSING'
      );
      expectAppError(() => parseArcaBillingSettings(credentials({ taxId: '123' })), 'BILLING_CREDENTIALS_INVALID');
      expectAppError(
        () => parseArcaBillingSettings(credentials({ environment: 'staging' })),
        'BILLING_CREDENTIALS_INVALID'
      );
      expectAppError(
        () => parseArcaBillingSettings(credentials({ issuer: 'consumidor_final' })),
        'BILLING_CREDENTIALS_INVALID'
      );
      expectAppError(() => parseArcaBillingSettings(credentials({ salesPoint: '0' })), 'BILLING_CREDENTIALS_INVALID');
    });
  });

  describe('buildArcaIssueInput', () => {
    it('builds a monotributo invoice with amounts in cents', async () => {
      const input = buildArcaIssueInput(orderFor(), parseArcaBillingSettings(credentials()));

      expect(input).toMatchObject({
        issuer: 'monotributo',
        salesPoint: 3,
        currency: 'ARS',
        to: { condition: 'consumidor_final' },
      });
      expect(input.items).toEqual([
        {
          description: 'Producto',
          code: 'SKU-1',
          quantity: 2,
          unitPrice: '100.000000',
          amount: 20000,
        },
      ]);

      const preview = await previewWith(input);
      expect(preview.voucherClass).toBe('C');
      expect(preview.voucherType).toBe(11);
      expect(preview.amounts.computedTotal).toBe(20000);
    });

    it('builds a responsable inscripto invoice with gross + vat per line', async () => {
      const input = buildArcaIssueInput(
        orderFor({
          lines: [
            {
              sku: 'SKU-2',
              description: 'Servicio',
              quantity: 1,
              unitPrice: 150,
              taxMetadata: { arca: { vatRate: 21 } },
            },
          ],
        }),
        parseArcaBillingSettings(credentials({ issuer: 'responsable_inscripto', salesPoint: '1' }))
      );

      expect(input).toMatchObject({ issuer: 'responsable_inscripto', salesPoint: 1 });
      expect(input.items).toEqual([
        {
          description: 'Servicio',
          code: 'SKU-2',
          quantity: 1,
          unitPrice: '150.000000',
          gross: 15000,
          vat: 21,
        },
      ]);

      const preview = await previewWith(input);
      expect(preview.voucherClass).toBe('B');
      expect(preview.voucherType).toBe(6);
      expect(preview.amounts.computedTotal).toBe(15000);
    });

    it('requires taxMetadata.arca.vatRate for a responsable inscripto', () => {
      expectAppError(
        () =>
          buildArcaIssueInput(
            orderFor(),
            parseArcaBillingSettings(credentials({ issuer: 'responsable_inscripto' }))
          ),
        'BILLING_TAX_RATE_REQUIRED'
      );
    });

    it('rejects a vatRate ARCA does not support', () => {
      expectAppError(
        () =>
          buildArcaIssueInput(
            orderFor({
              lines: [
                {
                  sku: 'SKU-3',
                  description: 'P',
                  quantity: 1,
                  unitPrice: 10,
                  taxMetadata: { arca: { vatRate: 17 } },
                },
              ],
            }),
            parseArcaBillingSettings(credentials({ issuer: 'responsable_inscripto' }))
          ),
        'BILLING_TAX_RATE_UNSUPPORTED'
      );
    });

    it('rejects orders that are not in ARS', () => {
      expectAppError(
        () =>
          buildArcaIssueInput(
            orderFor({ currencyCode: 'BOB' }),
            parseArcaBillingSettings(credentials())
          ),
        'BILLING_CURRENCY_UNSUPPORTED'
      );
    });
  });

  describe('emitInvoice', () => {
    const strategy = new ArcaBillingStrategy();
    const config: BillingProviderCredentials = { provider: 'ARCA', credentials: credentials() };

    const issue = vi.fn();
    const client = { issue } as unknown as ReturnType<typeof createArcaClientMock>;

    beforeEach(() => {
      issue.mockReset();
      createArcaClientMock.mockReset();
    });

    it('returns the CAE and the QR of an authorized voucher', async () => {
      createArcaClientMock.mockReturnValue(client);
      issue.mockResolvedValue({
        kind: 'authorized',
        voucher: { cae: '74123456789012', caeExpiry: '2026-12-20', qr: 'https://www.arca.gob.ar/qr' },
      });

      const result = await strategy.emitInvoice(orderFor(), config);

      expect(result).toEqual({
        invoiceId: '74123456789012',
        invoiceUrl: 'https://www.arca.gob.ar/qr',
      });
      expect(createArcaClientMock).toHaveBeenCalledWith(
        expect.objectContaining({
          taxId: settings.taxId,
          certificatePem,
          privateKeyPem,
          environment: 'test',
          store: expect.anything(),
        })
      );
      expect(issue).toHaveBeenCalledWith(
        expect.objectContaining({ issuer: 'monotributo', salesPoint: 3 }),
        { idempotencyKey: orderFor().id }
      );
    });

    it('is idempotent: the same order reuses its idempotency key', async () => {
      createArcaClientMock.mockReturnValue(client);
      issue.mockResolvedValue({
        kind: 'authorized',
        voucher: { cae: '74123456789013', caeExpiry: '2026-12-20', qr: null },
      });

      await strategy.emitInvoice(orderFor(), config);
      await strategy.emitInvoice(orderFor(), config);

      expect(issue).toHaveBeenCalledTimes(2);
      for (const call of issue.mock.calls) {
        expect(call[1]).toEqual({ idempotencyKey: orderFor().id });
      }
    });

    it('maps the ARCA outcomes to clear billing errors', async () => {
      createArcaClientMock.mockReturnValue(client);

      issue.mockResolvedValueOnce({
        kind: 'rejected',
        attempted: { salesPoint: 3, voucherType: 11, number: 7 },
        issues: [{ code: '600', message: 'Invalid CUIT' }],
      });
      await expect(strategy.emitInvoice(orderFor(), config)).rejects.toMatchObject({
        code: 'BILLING_GATEWAY_ERROR',
      });

      issue.mockResolvedValueOnce({
        kind: 'indeterminate',
        attempted: { salesPoint: 3, voucherType: 11, number: 8 },
      });
      await expect(strategy.emitInvoice(orderFor(), config)).rejects.toMatchObject({
        code: 'BILLING_INDETERMINATE',
      });

      issue.mockResolvedValueOnce({ kind: 'conflict' });
      await expect(strategy.emitInvoice(orderFor(), config)).rejects.toMatchObject({
        code: 'BILLING_CONFLICT',
      });
    });

    it('fails clearly when the tenant has no ARCA credentials', async () => {
      await expect(
        strategy.emitInvoice(orderFor(), { provider: 'ARCA', credentials: {} })
      ).rejects.toMatchObject({ code: 'BILLING_CREDENTIALS_MISSING' });
      expect(issue).not.toHaveBeenCalled();
    });
  });

  describe('store de ARCA en Postgres', () => {
    it('lee, escribe y bloquea claves en la tabla arca_store', async () => {
      const store = createArcaStore();
      const key = `test:${Date.now()}`;

      expect(await store.get(key)).toBeNull();
      expect(await store.add(key, 'first')).toBe(true);
      expect(await store.add(key, 'second')).toBe(false);
      expect(await store.get(key)).toBe('first');

      await store.set(key, 'third');
      expect(await store.get(key)).toBe('third');

      // El lock usa una clave propia: una clave con datos recientes no se toma
      // hasta que vence el lease del SDK.
      const lockKey = `${key}:lock`;
      if (store.withLock) {
        const value = await store.withLock(lockKey, async () => 'inside-lock');
        expect(value).toBe('inside-lock');
      }
      expect(await store.get(lockKey)).toBeNull();

      await store.delete?.(key);
      expect(await store.get(key)).toBeNull();
    });
  });

  describe('billing config por país', () => {
    const suffix = Date.now().toString();
    const arTenantId = `arca-ar-${suffix}`;
    const boTenantId = `arca-bo-${suffix}`;
    const orderContext = orderFor({ tenantId: arTenantId });

    beforeAll(async () => {
      await prisma.tenant.createMany({
        data: [
          { id: arTenantId, name: 'ARCA AR', slug: `arca-ar-${suffix}`, countryCode: 'AR' },
          { id: boTenantId, name: 'ARCA BO', slug: `arca-bo-${suffix}`, countryCode: 'BO' },
        ],
      });
    });

    afterAll(async () => {
      await prisma.tenantBillingConfig.deleteMany({
        where: { tenantId: { in: [arTenantId, boTenantId] } },
      });
      await prisma.tenant.deleteMany({ where: { id: { in: [arTenantId, boTenantId] } } });
      await prisma.$disconnect();
    });

    it('only allows the providers supported by the tenant country', async () => {
      await expect(
        saveBillingConfig(boTenantId, {
          provider: 'ARCA',
          isEnabled: true,
          credentials: credentials(),
        })
      ).rejects.toMatchObject({ code: 'BILLING_PROVIDER_NOT_SUPPORTED' });

      await expect(
        saveBillingConfig(arTenantId, {
          provider: 'FACTELEC',
          isEnabled: true,
          credentials: { apiToken: 'token' },
        })
      ).rejects.toMatchObject({ code: 'BILLING_PROVIDER_NOT_SUPPORTED' });

      const saved = await saveBillingConfig(arTenantId, {
        provider: 'ARCA',
        isEnabled: true,
        credentials: credentials(),
      });

      expect(saved.isEnabled).toBe(true);
      expect(saved.credentialsMasked.taxId).toContain('****');
      expect(JSON.stringify(saved)).not.toContain('PRIVATE KEY');
    });

    it('emits through BillingContext with the decrypted tenant credentials', async () => {
      registerBuiltinStrategies();
      expect(getBillingStrategy('ARCA')).toBeInstanceOf(ArcaBillingStrategy);

      createArcaClientMock.mockReturnValue({
        issue: vi.fn().mockResolvedValue({
          kind: 'authorized',
          voucher: { cae: '99999999999999', caeExpiry: '2026-12-20', qr: 'https://www.arca.gob.ar/qr' },
        }),
      } as unknown as ReturnType<typeof createArcaClientMock>);

      const result = await BillingContext.emitInvoice(arTenantId, orderContext);

      expect(result).toEqual({
        invoiceId: '99999999999999',
        invoiceUrl: 'https://www.arca.gob.ar/qr',
      });
      expect(createArcaClientMock).toHaveBeenCalledWith(
        expect.objectContaining({ taxId: '20123456786' })
      );
    });

    it('keeps the rest of the billing registry intact', () => {
      expect(getBillingStrategy('FACTELEC')).toBeDefined();
      expect(() => getBillingStrategy('ARCA')).not.toThrow();
    });

    describe('retry de facturación', () => {
      let branchId: string;
      let variantId: string;
      let paidOrderId: string;
      let pendingOrderId: string;
      let routeOrderId: string;

      const createOrder = async (status: string, gatewayStatus: string) => {
        const order = await prisma.order.create({
          data: {
            tenantId: arTenantId,
            branchId,
            customerName: 'Cliente ARCA',
            customerPhone: '5491112345678',
            customerEmail: `arca-${suffix}@test.com`,
            status,
            currencyCode: 'ARS',
            totalSnapshot: 200,
            whatsappMessage: 'msg',
            whatsappUrl: 'https://wa.me/5491112345678',
            paymentGateway: 'MERCADO_PAGO',
            gatewayStatus,
            items: {
              create: {
                variantId,
                quantity: 2,
                unitPriceSnapshot: 100,
                skuSnapshot: `ARCA-${suffix}`,
                attributesSnapshot: {},
                tenantId: arTenantId,
              },
            },
          },
        });
        return order.id;
      };

      const postRetry = (orderId: string, token?: string) =>
        retryPOST(
          new NextRequest(`http://localhost/api/orders/${orderId}/billing/retry`, {
            method: 'POST',
            ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
          }),
          { params: Promise.resolve({ id: orderId }) }
        );

      const mockAuthorized = (cae: string) => {
        createArcaClientMock.mockReturnValue({
          issue: vi.fn().mockResolvedValue({
            kind: 'authorized',
            voucher: { cae, caeExpiry: '2026-12-20', qr: 'https://www.arca.gob.ar/qr' },
          }),
        } as unknown as ReturnType<typeof createArcaClientMock>);
      };

      beforeAll(async () => {
        const branch = await prisma.branch.create({
          data: { name: 'Sucursal ARCA', type: 'physical', tenantId: arTenantId },
        });
        branchId = branch.id;

        const product = await prisma.product.create({
          data: { name: 'Producto ARCA', tenantId: arTenantId },
        });
        const variant = await prisma.variant.create({
          data: {
            productId: product.id,
            tenantId: arTenantId,
            sku: `ARCA-${suffix}`,
            price: 100,
            cost: 40,
          },
        });
        variantId = variant.id;

        paidOrderId = await createOrder('completed', 'paid');
        pendingOrderId = await createOrder('pending', 'initiated');
        routeOrderId = await createOrder('completed', 'paid');
      });

      afterAll(async () => {
        await prisma.order.deleteMany({ where: { tenantId: arTenantId } });
        await prisma.variant.deleteMany({ where: { tenantId: arTenantId } });
        await prisma.product.deleteMany({ where: { tenantId: arTenantId } });
        await prisma.branch.deleteMany({ where: { tenantId: arTenantId } });
      });

      it('persists the CAE of a paid order', async () => {
        mockAuthorized('55555555555555');

        const invoice = await retryOrderBilling(arTenantId, paidOrderId);

        expect(invoice).toEqual({
          invoiceId: '55555555555555',
          invoiceUrl: 'https://www.arca.gob.ar/qr',
        });

        const order = await prisma.order.findUnique({ where: { id: paidOrderId } });
        expect(order).toMatchObject({
          billingInvoiceId: '55555555555555',
          billingInvoiceUrl: 'https://www.arca.gob.ar/qr',
        });
        expect(createArcaClientMock).toHaveBeenCalledWith(
          expect.objectContaining({ taxId: '20123456786' })
        );
      });

      it('does not emit twice for the same order', async () => {
        await expect(retryOrderBilling(arTenantId, paidOrderId)).rejects.toMatchObject({
          code: 'BILLING_ALREADY_EMITTED',
        });
      });

      it('rejects orders that are not paid yet', async () => {
        mockAuthorized('66666666666666');

        await expect(retryOrderBilling(arTenantId, pendingOrderId)).rejects.toMatchObject({
          code: 'BILLING_NOT_PAID',
        });
      });

      it('does not expose orders of another tenant', async () => {
        await expect(retryOrderBilling(boTenantId, routeOrderId)).rejects.toMatchObject({
          code: 'ORDER_NOT_FOUND',
        });
      });

      it('exposes the retry through an authenticated route', async () => {
        mockAuthorized('77777777777777');

        const token = generateAccessToken({
          userId: 'arca-admin',
          role: 'ADMIN',
          tenantId: arTenantId,
        });

        const response = await postRetry(routeOrderId, token);
        expect(response.status).toBe(200);
        expect((await response.json()).data).toEqual({
          invoiceId: '77777777777777',
          invoiceUrl: 'https://www.arca.gob.ar/qr',
        });

        const order = await prisma.order.findUnique({ where: { id: routeOrderId } });
        expect(order?.billingInvoiceId).toBe('77777777777777');
      });

      it('requires authentication on the retry route', async () => {
        const response = await postRetry(routeOrderId);
        expect(response.status).toBe(401);
      });
    });
  });
});
