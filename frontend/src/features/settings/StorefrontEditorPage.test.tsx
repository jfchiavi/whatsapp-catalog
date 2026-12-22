import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import StorefrontEditorPage from './StorefrontEditorPage';
import { useAuth } from '@/hooks/useAuth';
import { useProducts } from '@/hooks/useProducts';
import {
  usePublishTenantHomeDraft,
  useRestoreTenantHomePublication,
  useSaveTenantHomeDraft,
  useStorefrontMetrics,
  useTenantHomeDraft,
  useTenantHomePublicationHistory,
} from '@/hooks/useStorefront';
import type { TenantHomeContent } from '@/types/storefront';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: vi.fn(),
}));

vi.mock('@/hooks/useProducts', () => ({
  useProducts: vi.fn(),
}));

vi.mock('@/hooks/useStorefront', () => ({
  useStorefrontMetrics: vi.fn(),
  usePublishTenantHomeDraft: vi.fn(),
  useRestoreTenantHomePublication: vi.fn(),
  useSaveTenantHomeDraft: vi.fn(),
  useTenantHomeDraft: vi.fn(),
  useTenantHomePublicationHistory: vi.fn(),
}));

const mutateMocks = vi.hoisted(() => ({
  restore: vi.fn(),
  save: vi.fn(),
  publish: vi.fn(),
}));

const originalContent: TenantHomeContent = {
  version: 2,
  industry: 'other',
  sections: [
    {
      id: 'hero-main',
      type: 'hero',
      enabled: true,
      title: 'Original',
      description: '',
      imageUrl: null,
      ctaLabel: 'Ver catálogo',
    },
  ],
};

const restoredContent: TenantHomeContent = {
  ...originalContent,
  sections: [
    {
      ...originalContent.sections[0],
      id: 'hero-main',
      type: 'hero',
      enabled: true,
      title: 'Restaurado',
      description: '',
      imageUrl: null,
      ctaLabel: 'Ver catálogo',
    },
  ],
};

describe('StorefrontEditorPage', () => {
  beforeEach(() => {
    mutateMocks.restore.mockReset();
    mutateMocks.save.mockReset();
    mutateMocks.publish.mockReset();

    vi.mocked(useAuth).mockReturnValue({ role: 'ADMIN' } as never);
    vi.mocked(useProducts).mockReturnValue({ data: [] } as never);
    vi.mocked(useStorefrontMetrics).mockReturnValue({ data: null, isLoading: false } as never);
    vi.mocked(useTenantHomeDraft).mockReturnValue({
      data: {
        tenant: {
          id: 'tenant-1',
          name: 'Tienda',
          slug: 'tienda',
          logoUrl: null,
          primaryColor: null,
          description: null,
          whatsappNumber: null,
        },
        draftContent: originalContent,
        publishedAt: new Date().toISOString(),
        revision: 1,
        hasPublishedContent: true,
      },
      isLoading: false,
      error: null,
    } as never);
    vi.mocked(useTenantHomePublicationHistory).mockReturnValue({
      data: [{ id: 'pub-1', revision: 1, publishedAt: new Date().toISOString() }],
    } as never);
    vi.mocked(useSaveTenantHomeDraft).mockReturnValue({
      mutate: mutateMocks.save,
      isPending: false,
      isSuccess: false,
      error: null,
    } as never);
    vi.mocked(usePublishTenantHomeDraft).mockReturnValue({
      mutateAsync: mutateMocks.publish,
      isPending: false,
      isSuccess: false,
      error: null,
    } as never);
    vi.mocked(useRestoreTenantHomePublication).mockReturnValue({
      mutate: mutateMocks.restore,
      isPending: false,
      error: null,
    } as never);

    mutateMocks.restore.mockImplementation(
      (
        _revision: number,
        options?: { onSuccess?: (content: TenantHomeContent) => void }
      ) => {
        options?.onSuccess?.(restoredContent);
      }
    );
  });

  it('tracks dirty state and synchronizes local content after restoring a publication', async () => {
    const router = createMemoryRouter(
      [{ path: '/dashboard/storefront', element: <StorefrontEditorPage /> }],
      { initialEntries: ['/dashboard/storefront'] }
    );
    render(<RouterProvider router={router} />);

    expect(screen.queryByText('Cambios sin guardar')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Título'), {
      target: { value: 'Cambiado' },
    });
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Restaurar borrador' }));

    expect(mutateMocks.restore).toHaveBeenCalledWith(1, expect.any(Object));
    await waitFor(() =>
      expect(screen.getByLabelText('Título')).toHaveValue('Restaurado')
    );
    expect(screen.queryByText('Cambios sin guardar')).not.toBeInTheDocument();
  });

  it('lets the admin pick one of 10 benefit icons and saves the selection', () => {
    vi.mocked(useTenantHomeDraft).mockReturnValue({
      data: {
        tenant: {
          id: 'tenant-1',
          name: 'Tienda',
          slug: 'tienda',
          logoUrl: null,
          primaryColor: null,
          description: null,
          whatsappNumber: null,
        },
        draftContent: {
          version: 2,
          industry: 'other',
          sections: [
            {
              id: 'benefits-main',
              type: 'benefits',
              enabled: true,
              title: 'Por qué elegirnos',
              items: [
                {
                  title: 'Envío gratis',
                  description: 'Llegamos a todo el país',
                  icon: 'truck',
                },
              ],
            },
          ],
        },
        publishedAt: new Date().toISOString(),
        revision: 1,
        hasPublishedContent: true,
      },
      isLoading: false,
      error: null,
    } as never);

    const router = createMemoryRouter(
      [{ path: '/dashboard/storefront', element: <StorefrontEditorPage /> }],
      { initialEntries: ['/dashboard/storefront'] }
    );
    render(<RouterProvider router={router} />);

    const iconGroup = screen.getByRole('group', { name: 'Ícono del beneficio 1' });
    expect(within(iconGroup).getAllByRole('button')).toHaveLength(10);

    const discountButton = within(iconGroup).getByRole('button', { name: 'Elegir ícono Descuento' });
    fireEvent.click(discountButton);
    expect(discountButton).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/Seleccionado: Descuento/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Guardar borrador' }));

    expect(mutateMocks.save).toHaveBeenCalledTimes(1);
    const savedContent = mutateMocks.save.mock.calls[0][0] as TenantHomeContent;
    const benefits = savedContent.sections[0];
    expect(benefits.type).toBe('benefits');
    if (benefits.type === 'benefits') {
      expect(benefits.items[0]?.icon).toBe('badge-percent');
    }
  });
});
