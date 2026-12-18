import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AttributesEditor } from './AttributesEditor';

describe('AttributesEditor', () => {
  it('adds and parses typed storefront attributes', () => {
    const onChange = vi.fn();
    const onValidityChange = vi.fn();

    render(
      <AttributesEditor
        value={{}}
        onChange={onChange}
        onValidityChange={onValidityChange}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Agregar atributo' }));
    expect(onValidityChange).toHaveBeenLastCalledWith(false);

    fireEvent.change(screen.getByLabelText('Clave del atributo'), {
      target: { value: 'categoria' },
    });
    fireEvent.change(screen.getByLabelText('Valor del atributo'), {
      target: { value: 'Herramientas' },
    });

    expect(onValidityChange).toHaveBeenLastCalledWith(true);
    expect(onChange).toHaveBeenLastCalledWith({ categoria: 'Herramientas' });
  });

  it('shows validation errors for duplicate keys', () => {
    const onChange = vi.fn();
    const onValidityChange = vi.fn();
    render(
      <AttributesEditor
        value={{ categoria: 'A', material: 'B' }}
        onChange={onChange}
        onValidityChange={onValidityChange}
      />
    );

    fireEvent.change(screen.getAllByLabelText('Clave del atributo')[1], {
      target: { value: 'categoria' },
    });

    expect(onValidityChange).toHaveBeenLastCalledWith(false);
    expect(screen.getAllByText('La clave está duplicada.')).toHaveLength(2);
    expect(onChange).not.toHaveBeenCalled();
  });
});
