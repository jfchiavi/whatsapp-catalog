import { fireEvent, render, screen } from '@testing-library/react';
import type { ColumnDef } from '@tanstack/react-table';
import { describe, expect, it, vi } from 'vitest';
import { DataTable } from './DataTable';

interface TestRow {
  id: string;
  name: string;
  amount: number;
}

const columns: ColumnDef<TestRow>[] = [
  { accessorKey: 'name', header: 'Nombre' },
  {
    accessorKey: 'amount',
    header: 'Monto',
    meta: { align: 'right' },
    cell: ({ row }) => row.original.amount.toLocaleString('es-BO'),
  },
];

const rows: TestRow[] = [
  { id: '1', name: 'Zeta', amount: 30 },
  { id: '2', name: 'Alfa', amount: 10 },
  { id: '3', name: 'Beta', amount: 20 },
];

describe('DataTable', () => {
  it('paginates, sorts and updates the visible rows', () => {
    render(
      <DataTable
        columns={columns}
        data={rows}
        getRowId={(row) => row.id}
        initialPageSize={2}
        ariaLabel="Tabla de prueba"
      />
    );

    expect(screen.getByText('Zeta')).toBeInTheDocument();
    expect(screen.queryByText('Beta')).not.toBeInTheDocument();
    expect(screen.getByText(/Mostrando 1–2 de 3 resultados/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(screen.getByText('Beta')).toBeInTheDocument();
    expect(screen.queryByText('Zeta')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Nombre' }));
    fireEvent.click(screen.getByRole('button', { name: 'Página anterior' }));

    const bodyRows = screen.getAllByRole('row').slice(1);
    expect(bodyRows[0]).toHaveTextContent('Alfa');
    expect(bodyRows[1]).toHaveTextContent('Beta');
  }, 15000);

  it('shows loading and empty states without crashing', () => {
    const { rerender } = render(
      <DataTable columns={columns} data={[]} isLoading ariaLabel="Tabla de prueba" />
    );

    expect(screen.queryByText('No hay resultados')).not.toBeInTheDocument();

    rerender(
      <DataTable
        columns={columns}
        data={[]}
        emptyTitle="Sin registros"
        emptyDescription="Probá con otro filtro."
        ariaLabel="Tabla de prueba"
      />
    );

    expect(screen.getByText('Sin registros')).toBeInTheDocument();
    expect(screen.getByText('Probá con otro filtro.')).toBeInTheDocument();
  });

  it('renders expandable row content', () => {
    const expandableColumns: ColumnDef<TestRow>[] = [
      {
        id: 'name',
        header: 'Nombre',
        cell: ({ row }) => (
          <button type="button" onClick={() => row.toggleExpanded()}>
            Expandir {row.original.name}
          </button>
        ),
      },
    ];

    render(
      <DataTable
        columns={expandableColumns}
        data={[rows[0]]}
        renderExpanded={(row) => <div>Detalle de {row.name}</div>}
        ariaLabel="Tabla expandible"
      />
    );

    expect(screen.queryByText('Detalle de Zeta')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Expandir Zeta' }));
    expect(screen.getByText('Detalle de Zeta')).toBeInTheDocument();
  });

  it('shows errors and lets the user retry', () => {
    const onRetry = vi.fn();
    render(
      <DataTable
        columns={columns}
        data={[]}
        error="No se pudieron cargar los datos."
        onRetry={onRetry}
        ariaLabel="Tabla de prueba"
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudieron cargar los datos.');
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
