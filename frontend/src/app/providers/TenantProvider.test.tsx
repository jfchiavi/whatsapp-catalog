import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TenantProvider } from './TenantProvider';
import { useTenant } from './tenantContext';
import { api } from '@/services/api';

vi.mock('@/services/api', () => ({
  api: { get: vi.fn() },
}));

const apiGetMock = vi.mocked(api.get);
const originalLocation = window.location;

const setLocation = (url: string) => {
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: new URL(url),
  });
};

function TenantState() {
  const { tenant, loading, error } = useTenant();
  return (
    <div data-testid="tenant-state">
      {loading ? 'loading' : error ? `error:${error}` : `tenant:${tenant?.id ?? 'none'}`}
    </div>
  );
}

const tenantFixture = {
  id: 'tenant-host',
  name: 'Host Tenant',
  slug: 'demo',
  domain: 'demo.example.com',
  countryCode: 'BO',
  currencyCode: 'BOB',
  locale: 'es-BO',
  timezone: 'America/La_Paz',
  logoUrl: null,
  primaryColor: '#2563eb',
  description: null,
  whatsappNumber: null,
  hasOnlinePayments: false,
  country: {
    code: 'BO',
    slug: 'bo',
    name: 'Bolivia',
    defaultCurrencyCode: 'BOB',
    supportedCurrencies: ['BOB'],
    locale: 'es-BO',
    timezone: 'America/La_Paz',
    phonePrefix: '+591',
    supportedPaymentGateways: [],
    supportedBillingProviders: [],
    active: true,
  },
};

describe('TenantProvider', () => {
  beforeEach(() => {
    apiGetMock.mockReset();
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    });
  });

  it('resolves the tenant by hostname in host mode', async () => {
    setLocation('https://demo.example.com/catalogo');
    apiGetMock.mockResolvedValue({ data: tenantFixture } as never);

    render(
      <TenantProvider hostMode>
        <TenantState />
      </TenantProvider>
    );

    await waitFor(() =>
      expect(screen.getByTestId('tenant-state')).toHaveTextContent('tenant:tenant-host')
    );
    expect(apiGetMock).toHaveBeenCalledWith('/public/tenants/resolve', {
      params: { host: 'demo.example.com' },
    });
  });

  it('exposes an error state when host resolution fails', async () => {
    setLocation('https://unknown.example.com/');
    apiGetMock.mockRejectedValue(new Error('not found'));

    render(
      <TenantProvider hostMode>
        <TenantState />
      </TenantProvider>
    );

    await waitFor(() =>
      expect(screen.getByTestId('tenant-state')).toHaveTextContent(
        'error:Failed to resolve tenant'
      )
    );
  });

  it('keeps slug and country resolution on platform routes', async () => {
    setLocation('https://tuplataforma.com/bo/demo');
    apiGetMock.mockResolvedValue({ data: tenantFixture } as never);

    render(
      <TenantProvider slug="demo" countrySlug="bo">
        <TenantState />
      </TenantProvider>
    );

    await waitFor(() =>
      expect(screen.getByTestId('tenant-state')).toHaveTextContent('tenant:tenant-host')
    );
    expect(apiGetMock).toHaveBeenCalledWith('/tenant/demo/config', {
      params: { country: 'bo' },
    });
  });
});
