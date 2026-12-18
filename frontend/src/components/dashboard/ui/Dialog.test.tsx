import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { Dialog } from './Dialog';

function DialogHarness() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir diálogo
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Editar producto"
        description="Actualizá los datos del producto."
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button data-autofocus onClick={() => setOpen(false)}>
              Guardar
            </Button>
          </>
        }
      >
        <p>Contenido del formulario</p>
      </Dialog>
    </>
  );
}

describe('Dialog', () => {
  it('focuses the initial control, traps Tab, closes on Escape and restores focus', async () => {
    render(<DialogHarness />);
    const openButton = screen.getByRole('button', { name: 'Abrir diálogo' });
    openButton.focus();
    fireEvent.click(openButton);

    const dialog = screen.getByRole('dialog', { name: 'Editar producto' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(document.body.style.overflow).toBe('hidden');

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Guardar' })).toHaveFocus()
    );

    fireEvent.keyDown(document, { key: 'Tab' });
    expect(screen.getByRole('button', { name: 'Cerrar' })).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(screen.getByRole('button', { name: 'Guardar' })).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(document.body.style.overflow).toBe('');
    await waitFor(() => expect(openButton).toHaveFocus());
  });

  it('closes from the backdrop and the close button', () => {
    const onClose = vi.fn();
    render(
      <Dialog onClose={onClose} title="Confirmar acción">
        <p>Contenido</p>
      </Dialog>
    );

    const dialog = screen.getByRole('dialog', { name: 'Confirmar acción' });
    fireEvent.click(dialog.previousElementSibling as Element);
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
