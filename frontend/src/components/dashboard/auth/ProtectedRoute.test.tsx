import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { ProtectedRoute } from './ProtectedRoute';
import { useAuthStore } from '@/store/auth.store';
import type { AuthUser } from '@/types/auth';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<div>Login</div>} />
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<div>Dashboard</div>} />
          <Route path="/users" element={<div>Usuarios</div>} />
          <Route path="/platform" element={<div>Plataforma</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

const seller: AuthUser = {
  id: 'u1',
  name: 'Vendedor',
  email: 'seller@test.com',
  role: 'SELLER',
  branchId: 'b1',
  tenantId: 't1',
};

const admin: AuthUser = {
  ...seller,
  id: 'u2',
  role: 'ADMIN',
};

const tenantBoundSuperAdmin: AuthUser = {
  ...seller,
  id: 'u3',
  role: 'SUPER_ADMIN',
};

describe('ProtectedRoute', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
  });

  it('redirects unauthenticated users to login', () => {
    renderAt('/dashboard');
    expect(screen.getByText('Login')).toBeInTheDocument();
  });

  it('denies a route when the role lacks the required permission', () => {
    useAuthStore.setState({ user: seller, token: 'token', isAuthenticated: true });
    renderAt('/users');

    expect(screen.queryByText('Usuarios')).not.toBeInTheDocument();
    expect(screen.getByText('No tenés acceso a esta sección')).toBeInTheDocument();
  });

  it('allows a route when the role has the permission', () => {
    useAuthStore.setState({ user: admin, token: 'token', isAuthenticated: true });
    renderAt('/users');
    expect(screen.getByText('Usuarios')).toBeInTheDocument();
  });

  it('hides platform routes from a tenant-bound SUPER_ADMIN', () => {
    useAuthStore.setState({
      user: tenantBoundSuperAdmin,
      token: 'token',
      isAuthenticated: true,
    });
    renderAt('/platform');
    expect(screen.queryByText('Plataforma')).not.toBeInTheDocument();
    expect(screen.getByText('No tenés acceso a esta sección')).toBeInTheDocument();
  });
});
