import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ToastProvider } from './Toast';
import { useToast } from './toast-context';

function Trigger() {
  const toast = useToast();
  return (
    <button type="button" onClick={() => toast.success('Pedido actualizado', 'Los cambios se guardaron.')}>
      Disparar toast
    </button>
  );
}

describe('ToastProvider', () => {
  it('announces feedback in a live region', () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Disparar toast' }));

    expect(screen.getByRole('status')).toHaveTextContent('Pedido actualizado');
    expect(screen.getByText('Los cambios se guardaron.')).toBeInTheDocument();
  });
});
