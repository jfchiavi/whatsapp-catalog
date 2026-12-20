import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import { adjustStock } from '@/modules/stock/stock.service';
import { checkLowStock } from '@/modules/notifications/notifications.service';

export const parseCSV = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const pushField = () => {
    row.push(field);
    field = '';
  };

  const pushRow = () => {
    pushField();
    if (row.length > 1 || row[0]?.trim() !== '') {
      rows.push(row);
    }
    row = [];
  };

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      pushField();
    } else if (char === '\n') {
      pushRow();
    } else if (char === '\r') {
      // ignorar CR (CRLF)
    } else {
      field += char;
    }
  }

  if (field !== '' || row.length > 0) {
    pushRow();
  }

  return rows;
};

export const toCSV = (
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): string => {
  const escape = (value: string | number | boolean | null | undefined) => {
    const text = value === null || value === undefined ? '' : String(value);
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };

  return [headers.map(escape).join(','), ...rows.map((row) => row.map(escape).join(','))].join('\n');
};

const parseAttributes = (raw: string | undefined): Record<string, string> => {
  if (!raw?.trim()) return {};

  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return Object.fromEntries(
          Object.entries(parsed as Record<string, unknown>).map(([key, value]) => [key, String(value)])
        );
      }
    } catch {
      throw new AppError('Invalid attributes JSON', 400, 'INVALID_ATTRIBUTES');
    }
  }

  return Object.fromEntries(
    trimmed
      .split(';')
      .map((pair) => pair.split('='))
      .filter((parts) => parts.length >= 2)
      .map(([key, ...rest]) => [key.trim(), rest.join('=').trim()])
  );
};

const headerIndex = (headers: string[], name: string) => {
  const index = headers.indexOf(name);
  return index === -1 ? null : index;
};

const valueAt = (row: string[], index: number | null) => (index === null ? undefined : row[index]?.trim());

export type ImportRowError = { row: number; message: string };

export type ImportSummary = {
  created: number;
  updated: number;
  errors: ImportRowError[];
};

export type ProductImportPreviewRow = {
  row: number;
  status: 'create' | 'update';
  name: string;
  sku: string;
  price: number;
  cost: number;
  currentName?: string;
  currentPrice?: number;
  currentCost?: number;
};

export type StockImportPreviewRow = {
  row: number;
  sku: string;
  branchId: string;
  branchName: string;
  delta: number;
  currentStock: number;
  resultingStock: number;
};

export type ProductsImportPreview = {
  kind: 'products';
  rows: ProductImportPreviewRow[];
  errors: ImportRowError[];
  summary: { total: number; create: number; update: number; errors: number };
};

export type StockImportPreview = {
  kind: 'stock';
  rows: StockImportPreviewRow[];
  errors: ImportRowError[];
  summary: {
    total: number;
    valid: number;
    errors: number;
    netDelta: number;
    positiveDelta: number;
    negativeDelta: number;
  };
};

export type ImportPreview = ProductsImportPreview | StockImportPreview;

type ParsedProductRow = {
  row: number;
  name: string;
  sku: string;
  price: number;
  cost: number;
  attributes: Record<string, string>;
  imageUrl: string | null;
  batch: string | null;
  expirationDate: Date | null;
};

const parseProductImportRows = (csv: string) => {
  const table = parseCSV(csv);
  if (table.length < 2) {
    throw new AppError('CSV must include a header row and at least one data row', 400, 'EMPTY_CSV');
  }

  const headers = table[0].map((header) => header.trim().toLowerCase());
  const idx = {
    name: headerIndex(headers, 'name'),
    sku: headerIndex(headers, 'sku'),
    price: headerIndex(headers, 'price'),
    cost: headerIndex(headers, 'cost'),
    attributes: headerIndex(headers, 'attributes'),
    imageUrl: headerIndex(headers, 'imageurl'),
    batch: headerIndex(headers, 'batch'),
    expirationDate: headerIndex(headers, 'expirationdate'),
  };

  if (idx.name === null || idx.sku === null || idx.price === null || idx.cost === null) {
    throw new AppError('CSV must include name, sku, price and cost columns', 400, 'INVALID_HEADER');
  }

  const parsedRows: ParsedProductRow[] = [];
  const errors: ImportRowError[] = [];
  const seenSkus = new Map<string, number>();

  for (let i = 1; i < table.length; i += 1) {
    const row = table[i];
    const rowNumber = i + 1;

    try {
      const name = valueAt(row, idx.name);
      const sku = valueAt(row, idx.sku);
      const price = Number(valueAt(row, idx.price));
      const cost = Number(valueAt(row, idx.cost));

      if (!name || !sku) {
        throw new AppError('name and sku are required', 400, 'INVALID_ROW');
      }
      if (!Number.isFinite(price) || price < 0 || !Number.isFinite(cost) || cost < 0) {
        throw new AppError('price and cost must be non-negative numbers', 400, 'INVALID_ROW');
      }

      const normalizedSku = sku.toLowerCase();
      const duplicateRow = seenSkus.get(normalizedSku);
      if (duplicateRow) {
        throw new AppError(
          `Duplicate SKU in file (first seen at row ${duplicateRow})`,
          400,
          'DUPLICATE_SKU'
        );
      }
      seenSkus.set(normalizedSku, rowNumber);

      const attributes = parseAttributes(valueAt(row, idx.attributes));
      const imageUrl = valueAt(row, idx.imageUrl) || null;
      const batch = valueAt(row, idx.batch) || null;
      const expirationRaw = valueAt(row, idx.expirationDate);
      const expirationDate = expirationRaw ? new Date(expirationRaw) : null;
      if (expirationDate && Number.isNaN(expirationDate.getTime())) {
        throw new AppError('expirationDate must be a valid date', 400, 'INVALID_ROW');
      }

      parsedRows.push({
        row: rowNumber,
        name,
        sku,
        price,
        cost,
        attributes,
        imageUrl,
        batch,
        expirationDate,
      });
    } catch (error) {
      errors.push({
        row: rowNumber,
        message: error instanceof AppError ? error.message : 'Row could not be parsed',
      });
    }
  }

  return { parsedRows, errors, total: table.length - 1 };
};

const buildProductImportPlan = async (tenantId: string, csv: string) => {
  const { parsedRows, errors, total } = parseProductImportRows(csv);
  const rows: ProductImportPreviewRow[] = [];

  for (const row of parsedRows) {
    try {
      const existingVariant = await prisma.variant.findFirst({
        where: { tenantId, sku: row.sku },
        include: { product: true },
      });

      rows.push({
        row: row.row,
        status: existingVariant ? 'update' : 'create',
        name: row.name,
        sku: row.sku,
        price: row.price,
        cost: row.cost,
        ...(existingVariant
          ? {
              currentName: existingVariant.product.name,
              currentPrice: existingVariant.price,
              currentCost: existingVariant.cost,
            }
          : {}),
      });
    } catch (error) {
      errors.push({
        row: row.row,
        message: error instanceof Error ? error.message : 'Row could not be inspected',
      });
    }
  }

  errors.sort((a, b) => a.row - b.row);
  return { rows, errors, total, parsedRows };
};

export const previewProductsImport = async (
  tenantId: string,
  csv: string
): Promise<ProductsImportPreview> => {
  const plan = await buildProductImportPlan(tenantId, csv);
  return {
    kind: 'products',
    rows: plan.rows,
    errors: plan.errors,
    summary: {
      total: plan.total,
      create: plan.rows.filter((row) => row.status === 'create').length,
      update: plan.rows.filter((row) => row.status === 'update').length,
      errors: plan.errors.length,
    },
  };
};

export const importProducts = async (tenantId: string, csv: string): Promise<ImportSummary> => {
  const plan = await buildProductImportPlan(tenantId, csv);
  const summary: ImportSummary = {
    created: 0,
    updated: 0,
    errors: [...plan.errors],
  };

  for (const row of plan.parsedRows) {
    try {
      const existingVariant = await prisma.variant.findFirst({
        where: { tenantId, sku: row.sku },
        include: { product: true },
      });

      if (existingVariant) {
        await prisma.$transaction(async (tx) => {
          await tx.variant.update({
            where: { id: existingVariant.id },
            data: { price: row.price, cost: row.cost, attributes: row.attributes },
          });
          await tx.product.update({
            where: { id: existingVariant.productId },
            data: {
              name: row.name,
              ...(row.imageUrl ? { imageUrl: row.imageUrl } : {}),
              ...(row.batch ? { batch: row.batch } : {}),
              ...(row.expirationDate ? { expirationDate: row.expirationDate } : {}),
            },
          });
        });
        summary.updated += 1;
        continue;
      }

      await prisma.$transaction(async (tx) => {
        let product = await tx.product.findFirst({
          where: { tenantId, name: row.name },
        });
        if (!product) {
          product = await tx.product.create({
            data: {
              tenantId,
              name: row.name,
              imageUrl: row.imageUrl,
              batch: row.batch,
              expirationDate: row.expirationDate,
              active: true,
              baseAttributes: row.attributes,
            },
          });
        }
        await tx.variant.create({
          data: {
            tenantId,
            productId: product.id,
            sku: row.sku,
            price: row.price,
            cost: row.cost,
            attributes: row.attributes,
          },
        });
      });
      summary.created += 1;
    } catch (error) {
      summary.errors.push({
        row: row.row,
        message: error instanceof AppError ? error.message : 'Row could not be imported',
      });
    }
  }

  summary.errors.sort((a, b) => a.row - b.row);
  return summary;
};

type StockApplyRow = {
  row: number;
  sku: string;
  variantId: string;
  branchId: string;
  delta: number;
};

const buildStockImportPlan = async (tenantId: string, csv: string) => {
  const table = parseCSV(csv);
  if (table.length < 2) {
    throw new AppError('CSV must include a header row and at least one data row', 400, 'EMPTY_CSV');
  }

  const headers = table[0].map((header) => header.trim().toLowerCase());
  const idx = {
    sku: headerIndex(headers, 'sku'),
    branchId: headerIndex(headers, 'branchid'),
    quantity: headerIndex(headers, 'quantity'),
  };

  if (idx.sku === null || idx.branchId === null || idx.quantity === null) {
    throw new AppError('CSV must include sku, branchId and quantity columns', 400, 'INVALID_HEADER');
  }

  const rows: StockImportPreviewRow[] = [];
  const applyRows: StockApplyRow[] = [];
  const errors: ImportRowError[] = [];
  const seenRows = new Map<string, number>();

  for (let i = 1; i < table.length; i += 1) {
    const row = table[i];
    const rowNumber = i + 1;

    try {
      const sku = valueAt(row, idx.sku);
      const branchId = valueAt(row, idx.branchId);
      const delta = Number(valueAt(row, idx.quantity));

      if (!sku || !branchId) {
        throw new AppError('sku and branchId are required', 400, 'INVALID_ROW');
      }
      if (!Number.isInteger(delta)) {
        throw new AppError('quantity must be an integer delta', 400, 'INVALID_ROW');
      }

      const duplicateKey = `${sku.toLowerCase()}\u0000${branchId}`;
      const duplicateRow = seenRows.get(duplicateKey);
      if (duplicateRow) {
        throw new AppError(
          `Duplicate stock row for ${sku} and branch ${branchId} (first seen at row ${duplicateRow})`,
          400,
          'DUPLICATE_STOCK_ROW'
        );
      }
      seenRows.set(duplicateKey, rowNumber);

      const variant = await prisma.variant.findFirst({
        where: { tenantId, sku },
        select: { id: true },
      });
      if (!variant) {
        throw new AppError(`Variant with sku ${sku} not found`, 404, 'NOT_FOUND');
      }

      const branch = await prisma.branch.findFirst({
        where: { id: branchId, tenantId, active: true },
        select: { id: true, name: true },
      });
      if (!branch) {
        throw new AppError(`Branch with id ${branchId} not found`, 404, 'NOT_FOUND');
      }

      const currentStock =
        (
          await prisma.stock.findUnique({
            where: {
              tenantId_variantId_branchId: {
                tenantId,
                variantId: variant.id,
                branchId,
              },
            },
            select: { quantity: true },
          })
        )?.quantity ?? 0;
      const resultingStock = currentStock + delta;

      if (resultingStock < 0) {
        throw new AppError(
          `Resulting stock cannot be negative (current ${currentStock}, delta ${delta})`,
          400,
          'INSUFFICIENT_STOCK'
        );
      }

      rows.push({
        row: rowNumber,
        sku,
        branchId,
        branchName: branch.name,
        delta,
        currentStock,
        resultingStock,
      });
      applyRows.push({ row: rowNumber, sku, variantId: variant.id, branchId, delta });
    } catch (error) {
      errors.push({
        row: rowNumber,
        message: error instanceof AppError ? error.message : 'Row could not be parsed',
      });
    }
  }

  return { rows, applyRows, errors, total: table.length - 1 };
};

export const previewStockImport = async (
  tenantId: string,
  csv: string
): Promise<StockImportPreview> => {
  const plan = await buildStockImportPlan(tenantId, csv);
  const netDelta = plan.rows.reduce((sum, row) => sum + row.delta, 0);
  const positiveDelta = plan.rows.reduce(
    (sum, row) => sum + (row.delta > 0 ? row.delta : 0),
    0
  );
  const negativeDelta = plan.rows.reduce(
    (sum, row) => sum + (row.delta < 0 ? row.delta : 0),
    0
  );

  return {
    kind: 'stock',
    rows: plan.rows,
    errors: plan.errors,
    summary: {
      total: plan.total,
      valid: plan.rows.length,
      errors: plan.errors.length,
      netDelta,
      positiveDelta,
      negativeDelta,
    },
  };
};

export const importStock = async (
  tenantId: string,
  csv: string,
  userId?: string
): Promise<ImportSummary> => {
  const plan = await buildStockImportPlan(tenantId, csv);
  const summary: ImportSummary = {
    created: 0,
    updated: 0,
    errors: [...plan.errors],
  };

  for (const row of plan.applyRows) {
    try {
      await adjustStock(row.variantId, row.branchId, row.delta, tenantId, userId);
      summary.updated += 1;
    } catch (error) {
      summary.errors.push({
        row: row.row,
        message: error instanceof AppError ? error.message : 'Row could not be imported',
      });
    }
  }

  await checkLowStock(tenantId);
  summary.errors.sort((a, b) => a.row - b.row);
  return summary;
};

export const getImportTemplate = (kind: 'products' | 'stock') => {
  if (kind === 'products') {
    return toCSV(
      ['name', 'sku', 'price', 'cost', 'attributes', 'imageUrl', 'batch', 'expirationDate'],
      [
        [
          'Producto de ejemplo',
          'SKU-EJEMPLO',
          100,
          40,
          'categoria=Ejemplo;material=Algodon',
          '',
          '',
          '',
        ],
      ]
    );
  }

  return toCSV(
    ['sku', 'branchId', 'quantity'],
    [['SKU-EJEMPLO', 'ID-DE-SUCURSAL', 5]]
  );
};

export const exportProducts = async (tenantId: string) => {
  const products = await prisma.product.findMany({
    where: { tenantId },
    include: {
      variants: {
        include: { stock: true },
      },
    },
    orderBy: { name: 'asc' },
  });

  const rows = products.flatMap((product) =>
    product.variants.map((variant) => [
      product.name,
      variant.sku,
      variant.price,
      variant.cost,
      JSON.stringify(variant.attributes),
      product.imageUrl ?? '',
      product.batch ?? '',
      product.expirationDate ? product.expirationDate.toISOString() : '',
      product.active,
      variant.stock.reduce((sum, stock) => sum + stock.quantity, 0),
    ])
  );

  return toCSV(
    ['name', 'sku', 'price', 'cost', 'attributes', 'imageUrl', 'batch', 'expirationDate', 'active', 'stock'],
    rows
  );
};

export const exportSales = async (tenantId: string, from?: Date, to?: Date) => {
  const orders = await prisma.order.findMany({
    where: {
      tenantId,
      finalizedAt: {
        not: null,
        ...(from ? { gte: from } : {}),
        ...(to ? { lte: to } : {}),
      },
    },
    include: {
      branch: { select: { name: true } },
      representative: { select: { name: true } },
      createdByUser: { select: { name: true } },
      items: {
        include: {
          variant: { select: { sku: true, product: { select: { name: true } } } },
        },
      },
    },
    orderBy: { finalizedAt: 'desc' },
  });

  const rows = orders.flatMap((order) =>
    order.items.map((item) => [
      order.id,
      order.channel,
      order.finalizedAt?.toISOString() ?? '',
      order.branch.name,
      order.createdByUser?.name ?? order.representative?.name ?? 'Sistema',
      item.productNameSnapshot ?? item.variant.product.name,
      item.skuSnapshot,
      item.quantity,
      item.unitPriceSnapshot,
      item.unitPriceSnapshot * item.quantity,
      order.totalSnapshot,
    ])
  );

  return toCSV(
    [
      'orderId',
      'channel',
      'date',
      'branch',
      'user',
      'product',
      'sku',
      'quantity',
      'unitPrice',
      'lineTotal',
      'orderTotal',
    ],
    rows
  );
};
