import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { publicVariantSelect } from '@/modules/catalog/public-variant.select';
import type {
  MarketplaceProductQuery,
  MarketplaceSort,
  MarketplaceTenantQuery,
} from '@/validators/marketplace.schema';

type ProductPriceRow = {
  id: string;
  minPrice: number | null;
};

type CountRow = {
  total: bigint | number;
};

export type MarketplaceMeta = {
  page: number;
  pageSize: number;
  total: number;
};

export type MarketplaceTenantSummary = {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  primaryColor: string | null;
  productCount: number;
};

const tenantSelect = {
  id: true,
  name: true,
  slug: true,
  active: true,
  logoUrl: true,
  primaryColor: true,
  currencyCode: true,
  locale: true,
  country: {
    select: {
      code: true,
      slug: true,
      defaultCurrencyCode: true,
      locale: true,
    },
  },
} satisfies Prisma.TenantSelect;

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, '\\$&');
}

function buildOrderBy(sort: MarketplaceSort) {
  if (sort === 'price_asc') {
    return Prisma.sql`price."min_price" ASC NULLS LAST, p."id" ASC`;
  }
  if (sort === 'price_desc') {
    return Prisma.sql`price."min_price" DESC NULLS LAST, p."id" ASC`;
  }
  return Prisma.sql`p."createdAt" DESC, p."id" ASC`;
}

function buildCountryFilter(country?: string) {
  if (!country) return Prisma.empty;
  return Prisma.sql`AND (c."slug" = lower(${country}) OR c."code" = upper(${country}))`;
}

function buildSearchFilter(search?: string) {
  if (!search) return Prisma.empty;
  const pattern = `%${escapeLike(search)}%`;
  return Prisma.sql`AND (
    p."name" ILIKE ${pattern}
    OR COALESCE(p."baseAttributes"::text, '') ILIKE ${pattern}
    OR EXISTS (
      SELECT 1
      FROM "Variant" search_variant
      WHERE search_variant."productId" = p."id"
        AND search_variant."tenantId" = p."tenantId"
        AND COALESCE(search_variant."attributes"::text, '') ILIKE ${pattern}
    )
  )`;
}

function buildTenantFilter(tenantSlug?: string) {
  if (!tenantSlug) return Prisma.empty;
  return Prisma.sql`AND t."slug" = ${tenantSlug}`;
}

export async function listMarketplaceProducts(query: MarketplaceProductQuery) {
  const search = query.search || query.q;
  const where = Prisma.sql`
    WHERE p."active" = true
      AND t."active" = true
      AND c."active" = true
      ${buildCountryFilter(query.country)}
      ${buildTenantFilter(query.tenantSlug)}
      ${buildSearchFilter(search)}
  `;
  const offset = (query.page - 1) * query.pageSize;

  const [priceRows, countRows] = await Promise.all([
    prisma.$queryRaw<ProductPriceRow[]>`
      SELECT p."id", price."min_price" AS "minPrice"
      FROM "Product" p
      INNER JOIN "Tenant" t ON t."id" = p."tenantId"
      INNER JOIN "Country" c ON c."code" = t."countryCode"
      LEFT JOIN LATERAL (
        SELECT MIN(v."price") AS "min_price"
        FROM "Variant" v
        WHERE v."productId" = p."id"
          AND v."tenantId" = p."tenantId"
      ) price ON true
      ${where}
      ORDER BY ${buildOrderBy(query.sort)}
      LIMIT ${query.pageSize}
      OFFSET ${offset}
    `,
    prisma.$queryRaw<CountRow[]>`
      SELECT COUNT(*)::bigint AS "total"
      FROM "Product" p
      INNER JOIN "Tenant" t ON t."id" = p."tenantId"
      INNER JOIN "Country" c ON c."code" = t."countryCode"
      ${where}
    `,
  ]);

  const total = Number(countRows[0]?.total ?? 0);
  const pageIds = priceRows.map((row) => row.id);

  if (!pageIds.length) {
    return {
      items: [],
      meta: { page: query.page, pageSize: query.pageSize, total } satisfies MarketplaceMeta,
    };
  }

  const products = await prisma.product.findMany({
    where: {
      id: { in: pageIds },
      active: true,
      tenant: {
        active: true,
        country: { active: true },
      },
    },
    include: {
      variants: { select: publicVariantSelect, orderBy: { price: 'asc' } },
      tenant: { select: tenantSelect },
    },
  });

  const productsById = new Map(products.map((product) => [product.id, product]));
  const items = pageIds
    .map((id) => productsById.get(id))
    .filter((product): product is (typeof products)[number] => Boolean(product));

  return {
    items,
    meta: { page: query.page, pageSize: query.pageSize, total } satisfies MarketplaceMeta,
  };
}

export async function listMarketplaceTenants(
  query: MarketplaceTenantQuery
): Promise<MarketplaceTenantSummary[]> {
  const tenants = await prisma.tenant.findMany({
    where: {
      active: true,
      country: {
        active: true,
        ...(query.country
          ? {
              OR: [
                { slug: query.country.toLowerCase() },
                { code: query.country.toUpperCase() },
              ],
            }
          : {}),
      },
    },
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
      primaryColor: true,
      _count: {
        select: {
          products: { where: { active: true } },
        },
      },
    },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  });

  return tenants.map((tenant) => ({
    id: tenant.id,
    name: tenant.name,
    slug: tenant.slug,
    logoUrl: tenant.logoUrl,
    primaryColor: tenant.primaryColor,
    productCount: tenant._count.products,
  }));
}
