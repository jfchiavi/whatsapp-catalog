import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ActionMenu } from './ActionMenu';

describe('ActionMenu', () => {
  it('opens an accessible menu, focuses the first action and closes on selection', () => {
    const onEdit = vi.fn();
    render(
      <ActionMenu
        ariaLabel="Acciones del pedido"
        items={[
          { id: 'edit', label: 'Editar', onClick: onEdit },
          { id: 'delete', label: 'Eliminar', onClick: vi.fn(), variant: 'danger' },
        ]}
      />
    );

    const trigger = screen.getByRole('button', { name: 'Acciones del pedido' });
    fireEvent.click(trigger);

    expect(screen.getByRole('menu', { name: 'Acciones del pedido' })).toBeInTheDocument();
    const editItem = screen.getByRole('menuitem', { name: 'Editar' });
    expect(editItem).toHaveFocus();

    fireEvent.click(editItem);
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('closes with Escape and restores focus to the trigger', async () => {
    render(
      <ActionMenu
        ariaLabel="Acciones"
        items={[{ id: 'edit', label: 'Editar', onClick: vi.fn() }]}
      />
    );

    const trigger = screen.getByRole('button', { name: 'Acciones' });
    fireEvent.click(trigger);
    expect(screen.getByRole('menu')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });
});
