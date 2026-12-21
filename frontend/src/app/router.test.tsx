import { describe, expect, it } from 'vitest';
import { getAppRoutes } from './router';

const collectPaths = (
  routes: ReturnType<typeof getAppRoutes>,
  parent = ''
): string[] =>
  routes.flatMap((route) => {
    const path = route.path
      ? route.path.startsWith('/')
        ? route.path
        : `${parent}/${route.path}`
      : parent || '*';
    const children = route.children ? collectPaths(route.children, path === '*' ? '' : path) : [];
    return [path, ...children];
  });

const topPaths = (mode: 'platform' | 'subdomain' | 'custom-domain') =>
  collectPaths(getAppRoutes(mode));

describe('app router host modes', () => {
  it('keeps marketplace and backoffice routes on the platform domain', () => {
    const paths = topPaths('platform');
    expect(paths).toContain('/');
    expect(paths).toContain('/:countrySlug');
    expect(paths).toContain('/:countrySlug/:tenantSlug');
    expect(paths).toContain('/login');
    expect(paths).toContain('/dashboard');
    expect(paths).toContain('/platform/settings');
  });

  it('mounts only storefront routes at root on subdomain and custom domains', () => {
    for (const mode of ['subdomain', 'custom-domain'] as const) {
      const routes = getAppRoutes(mode);
      expect(routes).toHaveLength(1);
      const children = routes[0].children ?? [];
      const childPaths = children.map((route) => route.path);

      expect(childPaths).toEqual(['/', '/catalogo', '/product/:id', '*']);
      expect(childPaths).not.toContain('/login');
      expect(childPaths).not.toContain('/:countrySlug/:tenantSlug');
    }
  });
});
