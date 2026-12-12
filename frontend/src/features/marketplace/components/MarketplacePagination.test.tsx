import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MarketplacePagination } from './MarketplacePagination';

describe('MarketplacePagination', () => {
  it('calculates pages from the real total and reports page changes', () => {
    const onPageChange = vi.fn();

    render(
      <MarketplacePagination
        page={2}
        pageSize={20}
        total={60}
        onPageChange={onPageChange}
      />
    );

    expect(screen.getByRole('button', { name: '2' })).toHaveAttribute('aria-current', 'page');

    fireEvent.click(screen.getByRole('button', { name: '3' }));
    expect(onPageChange).toHaveBeenCalledWith(3);

    fireEvent.click(screen.getByRole('button', { name: 'Página anterior' }));
    expect(onPageChange).toHaveBeenCalledWith(1);
  });

  it('does not render when there is only one page', () => {
    const { container } = render(
      <MarketplacePagination page={1} pageSize={20} total={12} onPageChange={vi.fn()} />
    );

    expect(container).toBeEmptyDOMElement();
  });
});
