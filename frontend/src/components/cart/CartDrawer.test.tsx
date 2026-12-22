import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CartDrawer } from './CartDrawer';
import { useCartStore } from '../../store/cart.store';
import { useTenant } from '@/hooks/useTenant';

vi.mock('../../store/cart.store', () => ({
  useCartStore: vi.fn(),
}));

vi.mock('../../hooks/useCatalog', () => ({
  useCatalogBranches: () => ({ data: undefined }),
}));

vi.mock('@/hooks/useTenant', () => ({
  useTenant: vi.fn(),
}));

vi.mock('@/hooks/useMoney', () => ({
  useMoney: () => ({ format: (value: number) => `$${value}` }),
}));

vi.mock('@/hooks/useCheckout', () => ({
  useInitiatePayment: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

const useCartStoreMock = vi.mocked(useCartStore);
const useTenantMock = vi.mocked(useTenant);

describe('CartDrawer', () => {
  beforeEach(() => {
    useCartStoreMock.mockReturnValue({
      items: [],
      branchId: null,
      setBranch: vi.fn(),
      isLoading: false,
    } as never);
    useTenantMock.mockReturnValue({
      tenant: { id: 'tenant-1', primaryColor: '#2b4bb5', hasOnlinePayments: false },
    } as never);
  });

  it('applies the tenant primary color to the portaled drawer', () => {
    render(<CartDrawer open onClose={vi.fn()} />);

    const drawer = screen.getByRole('dialog', { name: 'Carrito de compras' });
    expect(drawer.style.getPropertyValue('--tenant-primary')).toBe('#2b4bb5');
  });
});
