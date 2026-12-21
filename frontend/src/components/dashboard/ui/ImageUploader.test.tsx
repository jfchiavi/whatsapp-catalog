import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ImageUploader } from './ImageUploader';
import { uploadImage } from '@/services/uploads.api';

vi.mock('@/services/uploads.api', () => ({
  uploadImage: vi.fn(),
}));

const uploadImageMock = vi.mocked(uploadImage);

describe('ImageUploader', () => {
  beforeEach(() => {
    uploadImageMock.mockReset();
  });

  it('uploads a file with progress and emits the resulting URL', async () => {
    let finishUpload: ((result: { url: string; provider: 'local' | 'cdn' }) => void) | undefined;
    uploadImageMock.mockImplementation((_file, _folder, onProgress) => {
      onProgress?.(40);
      return new Promise((resolve) => {
        finishUpload = resolve;
      });
    });

    const onChange = vi.fn();
    render(<ImageUploader value={null} onChange={onChange} folder="products" />);

    const file = new File(['image'], 'photo.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Seleccionar archivo de imagen'), {
      target: { files: [file] },
    });

    const progressbar = await screen.findByRole('progressbar');
    expect(progressbar).toHaveAttribute('aria-valuenow', '40');
    expect(uploadImageMock).toHaveBeenCalledWith(file, 'products', expect.any(Function));

    await act(async () => {
      finishUpload?.({ url: '/uploads/tenant-1/products/photo.webp', provider: 'local' });
    });

    await waitFor(() =>
      expect(onChange).toHaveBeenCalledWith('/uploads/tenant-1/products/photo.webp')
    );
  });

  it('shows an existing preview and clears it when removed', () => {
    const onChange = vi.fn();
    render(
      <ImageUploader
        value="/uploads/tenant-1/products/existing.webp"
        onChange={onChange}
        folder="products"
      />
    );

    expect(screen.getByAltText('Vista previa de imagen')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Quitar/ }));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('accepts an external URL from the secondary input', () => {
    const onChange = vi.fn();
    render(<ImageUploader value={null} onChange={onChange} folder="branding" />);

    fireEvent.click(screen.getByRole('button', { name: 'Pegar URL externa' }));
    fireEvent.change(screen.getByLabelText('URL externa de imagen'), {
      target: { value: 'https://cdn.example.com/logo.png' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Usar URL' }));
    expect(onChange).toHaveBeenCalledWith('https://cdn.example.com/logo.png');
  });

  it('rejects invalid external URLs and unsupported client files before uploading', () => {
    const onChange = vi.fn();
    render(<ImageUploader value={null} onChange={onChange} folder="products" />);

    fireEvent.click(screen.getByRole('button', { name: 'Pegar URL externa' }));
    fireEvent.change(screen.getByLabelText('URL externa de imagen'), {
      target: { value: 'javascript:alert(1)' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Usar URL' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Ingresá una URL');

    fireEvent.change(screen.getByLabelText('Seleccionar archivo de imagen'), {
      target: { files: [new File(['text'], 'file.txt', { type: 'text/plain' })] },
    });
    expect(uploadImageMock).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Formato no permitido');
  });
});
