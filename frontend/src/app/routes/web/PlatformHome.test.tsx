import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useCountries } from '@/hooks/useCountries';
import type { CountryData } from '@/types/country';
import PlatformHome from './PlatformHome';

vi.mock('@/hooks/useCountries', () => ({
  useCountries: vi.fn(),
}));

const country: CountryData = {
  code: 'BO',
  slug: 'bo',
  name: 'Bolivia',
  defaultCurrencyCode: 'BOB',
  supportedCurrencies: ['BOB'],
  locale: 'es-BO',
  timezone: 'America/La_Paz',
  phonePrefix: '+591',
  supportedPaymentGateways: ['LIBELULA'],
  supportedBillingProviders: ['FACTELEC'],
  active: true,
  _count: { tenants: 7 },
};

const useCountriesMock = vi.mocked(useCountries);

describe('PlatformHome', () => {
  beforeEach(() => {
    useCountriesMock.mockReturnValue({
      data: [country],
      isLoading: false,
      error: null,
    } as never);
  });

  it('renders enriched country cards with real counts and canonical links', () => {
    render(
      <MemoryRouter>
        <PlatformHome />
      </MemoryRouter>
    );

    expect(screen.getByText('BO')).toBeInTheDocument();
    expect(screen.getByText('Bolivia')).toBeInTheDocument();
    expect(screen.getByText('Moneda local: BOB')).toBeInTheDocument();
    expect(screen.getByText('7 tiendas disponibles')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Bolivia/i })).toHaveAttribute('href', '/bo');
  });
});
