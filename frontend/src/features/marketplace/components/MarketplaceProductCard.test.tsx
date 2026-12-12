import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { makeMarketplaceProduct } from '@/test/fixtures';
import { MarketplaceProductCard } from './MarketplaceProductCard';

describe('MarketplaceProductCard', () => {
  it('uses the minimum variant price, tenant currency and canonical links', () => {
    const product = makeMarketplaceProduct();

    render(
      <MemoryRouter>
        <MarketplaceProductCard product={product} />
      </MemoryRouter>
    );

    expect(screen.getByText('Desde')).toBeInTheDocument();
    expect(screen.getByText(/80/)).toBeInTheDocument();
    expect(screen.getByText('2 opciones')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Yeso decorativo/i })[0]).toHaveAttribute(
      'href',
      '/bo/athelnova/product/product-1'
    );
    expect(screen.getByRole('link', { name: /Athelnova/i })).toHaveAttribute(
      'href',
      '/bo/athelnova'
    );
  });

  it('renders the editorial fallback without a stock image', () => {
    render(
      <MemoryRouter>
        <MarketplaceProductCard product={makeMarketplaceProduct()} />
      </MemoryRouter>
    );

    expect(screen.getByText('Producto de catálogo')).toBeInTheDocument();
    expect(screen.getAllByText('Lana · Invierno').length).toBeGreaterThan(0);
    expect(document.querySelector('img')).toBeNull();
  });
});
