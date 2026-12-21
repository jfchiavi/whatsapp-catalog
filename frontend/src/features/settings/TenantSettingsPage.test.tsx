import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TenantSettingsPage from './TenantSettingsPage';
import { useAuth } from '@/hooks/useAuth';
import { useTenantConfig, useUpdateTenantConfig } from '@/hooks/useTenantConfig';

vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: vi.fn(),
  useUpdateTenantConfig: vi.fn(),
}));
vi.mock('@/hooks/useStorageConfig', () => ({
  useTenantStorageStatus: () => ({
    data: { driver: 'local', source: 'default', cdnAvailable: false, configured: true },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));
vi.mock('./PaymentConfigSection', () => ({
  PaymentConfigSection: ({ gateways }: { gateways: string[] }) => (
    <div data-testid="payment-section">{gateways.join(',')}</div>
  ),
}));
vi.mock('./BillingConfigSection', () => ({
  BillingConfigSection: ({ providers }: { providers: string[] }) => (
    <div data-testid="billing-section">{providers.join(',')}</div>
  ),
}));

const useAuthMock = vi.mocked(useAuth);
const useTenantConfigMock = vi.mocked(useTenantConfig);
const useUpdateTenantConfigMock = vi.mocked(useUpdateTenantConfig);

const tenant = {
  id: 'tenant-1',
  name: 'Demo Tenant',
  slug: 'demo',
  domain: null,
  countryCode: 'BO',
  currencyCode: null,
  locale: null,
  timezone: null,
  logoUrl: null,
  primaryColor: '#2563eb',
  description: 'Tienda demo',
  whatsappNumber: '59170000000',
  active: true,
  country: {
    code: 'BO',
    slug: 'bo',
    name: 'Bolivia',
    defaultCurrencyCode: 'BOB',
    supportedCurrencies: ['BOB', 'USD'],
    locale: 'es-BO',
    timezone: 'America/La_Paz',
    phonePrefix: '+591',
    supportedPaymentGateways: ['LIBELULA'],
    supportedBillingProviders: ['FACTELEC'],
    active: true,
  },
  effectiveCurrencyCode: 'BOB',
  effectiveLocale: 'es-BO',
  effectiveTimezone: 'America/La_Paz',
};

describe('TenantSettingsPage', () => {
  const mutate = vi.fn();

  beforeEach(() => {
    mutate.mockReset();
    useAuthMock.mockReturnValue({
      user: { id: 'u1', tenantId: 'tenant-1' },
    } as never);
    useTenantConfigMock.mockReturnValue({
      data: tenant,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as never);
    useUpdateTenantConfigMock.mockReturnValue({
      mutate,
      isPending: false,
      isError: false,
      isSuccess: false,
    } as never);
  });

  it('renders the redesigned settings sections and submits the tenant configuration', () => {
    render(
      <MemoryRouter>
        <TenantSettingsPage />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Configuración' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Nombre/)).toHaveValue('Demo Tenant');
    expect(screen.getByLabelText(/Color primario/)).toHaveValue('#2563eb');
    expect(screen.getByTestId('payment-section')).toHaveTextContent('LIBELULA');
    expect(screen.getByTestId('billing-section')).toHaveTextContent('FACTELEC');

    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'Tienda Nueva' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar cambios/ }));

    expect(mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Tienda Nueva',
        slug: 'demo',
        currencyCode: null,
        locale: null,
        timezone: null,
        primaryColor: '#2563eb',
      })
    );
  });
});
