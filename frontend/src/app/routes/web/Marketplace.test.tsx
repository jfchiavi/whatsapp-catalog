import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useCountries, useCountry } from '@/hooks/useCountries';
import { useMarketplaceProducts, useMarketplaceTenants } from '@/hooks/useMarketplace';
import type { CountryData } from '@/types/country';
import Marketplace from './Marketplace';

vi.mock('@/hooks/useCountries', () => ({
  useCountries: vi.fn(),
  useCountry: vi.fn(),
}));

vi.mock('@/hooks/useMarketplace', () => ({
  useMarketplaceProducts: vi.fn(),
  useMarketplaceTenants: vi.fn(),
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

describe('Marketplace', () => {
  beforeEach(() => {
    vi.mocked(useCountries).mockReturnValue({ data: [country] } as never);
    vi.mocked(useCountry).mockReturnValue({
      data: country,
      isLoading: false,
      error: null,
    } as never);
    vi.mocked(useMarketplaceProducts).mockReturnValue({
      data: {
        products: [],
        meta: { page: 2, pageSize: 20, total: 60 },
      },
      isLoading: false,
      isFetching: false,
      error: null,
    } as never);
    vi.mocked(useMarketplaceTenants).mockReturnValue({
      data: [],
      isLoading: false,
    } as never);
  });

  it('uses URL filters as the source of truth and displays the real total', () => {
    render(
      <MemoryRouter
        initialEntries={['/bo?search=yeso&tenantSlug=athelnova&sort=price_asc&page=2']}
      >
        <Routes>
          <Route path="/:countrySlug" element={<Marketplace />} />
        </Routes>
      </MemoryRouter>
    );

    expect(useMarketplaceProducts).toHaveBeenLastCalledWith({
      country: 'bo',
      search: 'yeso',
      tenantSlug: 'athelnova',
      sort: 'price_asc',
      page: 2,
      pageSize: 20,
    });
    expect(screen.getByText('Catálogo en Bolivia')).toBeInTheDocument();
    expect(screen.getAllByText('60 productos disponibles').length).toBeGreaterThan(0);
  });
});
