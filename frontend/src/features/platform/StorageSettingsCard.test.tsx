import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StorageSettingsCard } from './StorageSettingsCard';
import { useStorageConfig, useUpdateStorageConfig } from '@/hooks/useStorageConfig';
import type { StorageConfigData } from '@/services/storageConfig.api';

vi.mock('@/hooks/useStorageConfig', () => ({
  useStorageConfig: vi.fn(),
  useUpdateStorageConfig: vi.fn(),
}));

vi.mock('@/components/dashboard/ui/toast-context', () => ({
  useToast: () => ({
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  }),
}));

const useStorageConfigMock = vi.mocked(useStorageConfig);
const useUpdateStorageConfigMock = vi.mocked(useUpdateStorageConfig);

const baseConfig: StorageConfigData = {
  driver: 'local',
  source: 'default',
  envDriver: 'local',
  envDriverValid: true,
  databaseDriver: null,
  configured: true,
  missingEnv: [],
  available: { local: true, cdn: false },
  local: {
    uploadDir: '/app/uploads',
    appPublicUrl: null,
  },
  s3: {
    configured: false,
    missing: ['S3_ENDPOINT', 'S3_BUCKET'],
    endpoint: null,
    bucket: null,
    publicUrl: null,
    region: 'auto',
    forcePathStyle: true,
  },
};

describe('StorageSettingsCard', () => {
  const mutate = vi.fn();

  beforeEach(() => {
    mutate.mockReset();
    useStorageConfigMock.mockReturnValue({
      data: baseConfig,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as never);
    useUpdateStorageConfigMock.mockReturnValue({
      mutate,
      isPending: false,
      isError: false,
      error: null,
    } as never);
  });

  it('shows the active local driver, S3 health and disables CDN until configured', () => {
    render(<StorageSettingsCard />);

    expect(screen.getAllByText('Servidor local').length).toBeGreaterThan(0);
    expect(screen.getByText('Variables faltantes:')).toBeInTheDocument();
    expect(screen.getByText('S3_ENDPOINT, S3_BUCKET')).toBeInTheDocument();

    const unavailable = screen.getByRole('button', { name: 'No disponible' });
    expect(unavailable).toBeDisabled();
    expect(screen.getByText('En uso')).toBeInTheDocument();
  });

  it('asks for confirmation and calls the update mutation when CDN is available', () => {
    useStorageConfigMock.mockReturnValue({
      data: {
        ...baseConfig,
        available: { local: true, cdn: true },
        s3: {
          ...baseConfig.s3,
          configured: true,
          missing: [],
          endpoint: 'https://s3.example.com',
          bucket: 'bucket-test',
          publicUrl: 'https://cdn.example.com',
        },
      },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as never);

    render(<StorageSettingsCard />);

    fireEvent.click(screen.getByRole('button', { name: 'Usar este proveedor' }));
    expect(screen.getByRole('dialog', { name: 'Cambiar proveedor de almacenamiento' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Activar CDN externo' }));
    expect(mutate).toHaveBeenCalledWith('cdn', expect.any(Object));
  });
});
