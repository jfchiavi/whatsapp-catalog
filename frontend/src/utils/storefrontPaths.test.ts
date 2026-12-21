import { describe, expect, it } from 'vitest';
import { getStorefrontPaths } from './storefrontPaths';

describe('getStorefrontPaths', () => {
  it('builds country + tenant marketplace paths', () => {
    const paths = getStorefrontPaths('bo', 'demo');
    expect(paths).toMatchObject({
      basePath: '/bo/demo',
      homePath: '/bo/demo',
      catalogPath: '/bo/demo/catalogo',
    });
    expect(paths.productPath('p1')).toBe('/bo/demo/product/p1');
  });

  it('keeps legacy /t/:slug paths when only tenant slug is present', () => {
    const paths = getStorefrontPaths(undefined, 'demo');
    expect(paths.basePath).toBe('/t/demo');
    expect(paths.catalogPath).toBe('/t/demo/catalogo');
    expect(paths.productPath('p1')).toBe('/t/demo/product/p1');
  });

  it('builds root storefront paths for tenant hosts', () => {
    const paths = getStorefrontPaths(undefined, undefined);
    expect(paths.basePath).toBe('');
    expect(paths.homePath).toBe('/');
    expect(paths.catalogPath).toBe('/catalogo');
    expect(paths.productPath('p1')).toBe('/product/p1');
  });
});
