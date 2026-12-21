import { describe, expect, it } from 'vitest';
import { isLocalUploadUrl, isValidImageUrlInput, resolveAssetUrl } from './assetUrl';

describe('resolveAssetUrl', () => {
  it('returns external, data and empty URLs without rewriting them', () => {
    expect(resolveAssetUrl('https://cdn.example.com/a.webp')).toBe('https://cdn.example.com/a.webp');
    expect(resolveAssetUrl('data:image/png;base64,abc')).toBe('data:image/png;base64,abc');
    expect(resolveAssetUrl('/other/path.png')).toBe('/other/path.png');
    expect(resolveAssetUrl(null)).toBe('');
    expect(resolveAssetUrl('   ')).toBe('');
  });

  it('resolves /uploads against the current origin when VITE_API_URL is relative', () => {
    expect(
      resolveAssetUrl('/uploads/tenant-1/products/a.webp', {
        apiBaseUrl: '/api',
        origin: 'https://tienda.example.com',
      })
    ).toBe('https://tienda.example.com/uploads/tenant-1/products/a.webp');
  });

  it('resolves /uploads against the API origin when VITE_API_URL is absolute', () => {
    expect(
      resolveAssetUrl('/uploads/tenant-1/products/a.webp', {
        apiBaseUrl: 'https://api.example.com/api',
        origin: 'https://tienda.example.com',
      })
    ).toBe('https://api.example.com/uploads/tenant-1/products/a.webp');
  });

  it('recognizes and validates local upload paths', () => {
    expect(isLocalUploadUrl('/uploads/tenant/products/file.webp')).toBe(true);
    expect(isLocalUploadUrl('https://cdn.example.com/file.webp')).toBe(false);
    expect(isValidImageUrlInput('/uploads/tenant/products/file.webp')).toBe(true);
    expect(isValidImageUrlInput('https://cdn.example.com/file.png')).toBe(true);
    expect(isValidImageUrlInput('/uploads/../secret.webp')).toBe(false);
    expect(isValidImageUrlInput('javascript:alert(1)')).toBe(false);
    expect(isValidImageUrlInput('')).toBe(false);
  });
});
