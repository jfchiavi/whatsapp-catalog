import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { MobileSidebar } from './MobileSidebar';
import { useAuthStore } from '@/store/auth.store';

describe('MobileSidebar', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.setState({
      user: {
        id: 'u1',
        name: 'Vendedor',
        email: 'seller@test.com',
        role: 'SELLER',
        branchId: 'b1',
        tenantId: 't1',
      },
      token: 'token',
      isAuthenticated: true,
    });
  });

  it('shows four primary destinations and a More sheet with the remaining allowed sections', () => {
    render(
      <MemoryRouter>
        <MobileSidebar />
      </MemoryRouter>
    );

    const mobileNav = screen.getByRole('navigation', {
      name: 'Navegación principal móvil',
    });
    expect(within(mobileNav).getAllByRole('link')).toHaveLength(4);
    expect(within(mobileNav).getByRole('link', { name: 'Ventas' })).toBeInTheDocument();
    expect(within(mobileNav).queryByRole('link', { name: 'Usuarios' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ver más secciones' }));

    const sheet = screen.getByRole('dialog', { name: 'Más secciones' });
    expect(within(sheet).getByRole('link', { name: 'Clientes' })).toBeInTheDocument();
    expect(within(sheet).getByRole('link', { name: 'Notificaciones' })).toBeInTheDocument();
    expect(within(sheet).queryByRole('link', { name: 'Usuarios' })).not.toBeInTheDocument();
  });
});
