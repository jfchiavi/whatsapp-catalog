import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DiscountEditorModal } from './DiscountEditorModal';

const mocks = vi.hoisted(() => ({
  createMutateAsync: vi.fn(),
  updateMutateAsync: vi.fn(),
}));

vi.mock('@/hooks/useDiscounts', () => ({
  useCreateDiscount: () => ({ mutateAsync: mocks.createMutateAsync, isPending: false }),
  useUpdateDiscount: () => ({ mutateAsync: mocks.updateMutateAsync, isPending: false }),
}));

vi.mock('@/hooks/useProducts', () => ({
  useProducts: () => ({ data: [] }),
}));

vi.mock('@/hooks/useVariants', () => ({
  useVariantsByProduct: () => ({ data: [] }),
}));

describe('DiscountEditorModal', () => {
  beforeEach(() => {
    mocks.createMutateAsync.mockReset();
    mocks.createMutateAsync.mockResolvedValue({});
  });

  it('validates percentage values and submits the full discount payload', async () => {
    const onClose = vi.fn();
    render(<DiscountEditorModal onClose={onClose} />);

    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'Promo' } });
    fireEvent.change(screen.getByLabelText(/Valor/), { target: { value: '150' } });

    expect(screen.getByText('El porcentaje no puede superar 100%.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear descuento' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Valor/), { target: { value: '20' } });
    expect(screen.queryByText('El porcentaje no puede superar 100%.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Crear descuento' }));

    await waitFor(() => expect(mocks.createMutateAsync).toHaveBeenCalledTimes(1));
    expect(mocks.createMutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Promo',
        type: 'PERCENTAGE',
        value: 20,
        productId: null,
        variantId: null,
        active: true,
        startDate: expect.any(String),
        endDate: expect.any(String),
      })
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
