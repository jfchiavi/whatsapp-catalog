import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CartSummary } from './CartSummary';
import { useCartStore } from '../../store/cart.store';
import { useTenant } from '@/hooks/useTenant';

vi.mock('../../store/cart.store', () => ({
  useCartStore: vi.fn(),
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

describe('CartSummary', () => {
  beforeEach(() => {
    useCartStoreMock.mockReturnValue({
      subtotal: () => 100,
      pricing: null,
      submitOrder: vi.fn(),
      isSubmitting: false,
      branchId: 'branch-1',
      tenantId: 'tenant-1',
    } as never);
  });

  it('shows the tenant-colored online payment button when online payments are active', () => {
    useTenantMock.mockReturnValue({
      tenant: { id: 'tenant-1', primaryColor: '#2b4bb5', hasOnlinePayments: true },
    } as never);

    render(<CartSummary onClose={vi.fn()} />);

    const onlineButton = screen.getByRole('button', { name: 'Pagar en línea ahora' });
    expect(onlineButton).toHaveClass('bg-tenant-primary');
    expect(
      screen.getByRole('button', { name: 'Coordinar pedido por WhatsApp' })
    ).toBeInTheDocument();
  });

  it('hides the online payment button when the tenant has no active online payment method', () => {
    useTenantMock.mockReturnValue({
      tenant: { id: 'tenant-1', primaryColor: '#2b4bb5', hasOnlinePayments: false },
    } as never);

    render(<CartSummary onClose={vi.fn()} />);

    expect(
      screen.queryByRole('button', { name: 'Pagar en línea ahora' })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Coordinar pedido por WhatsApp' })
    ).toBeInTheDocument();
  });
});
