export interface StorefrontPaths {
  basePath: string;
  homePath: string;
  catalogPath: string;
  productPath: (productId: string) => string;
}

export const getStorefrontPaths = (
  countrySlug?: string | null,
  tenantSlug?: string | null
): StorefrontPaths => {
  const basePath =
    countrySlug && tenantSlug
      ? `/${countrySlug}/${tenantSlug}`
      : tenantSlug
        ? `/t/${tenantSlug}`
        : '';

  return {
    basePath,
    homePath: basePath || '/',
    catalogPath: basePath ? `${basePath}/catalogo` : '/catalogo',
    productPath: (productId: string) =>
      basePath ? `${basePath}/product/${productId}` : `/product/${productId}`,
  };
};
