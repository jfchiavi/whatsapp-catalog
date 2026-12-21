import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { AppError } from '@/lib/errors';

/** `null` de Prisma para Json nullable; `undefined` deja el valor sin tocar. */
const jsonOrNull = (value: Prisma.InputJsonValue | null | undefined) =>
  value === null ? Prisma.DbNull : value;

export const getVariantsByProduct = async (productId: string, tenantId: string) => {
  const product = await prisma.product.findFirst({
    where: { id: productId, tenantId },
  });

  if (!product) {
    throw new AppError('Product not found', 404, 'NOT_FOUND');
  }

  return prisma.variant.findMany({
    where: { productId, tenantId },
    orderBy: { createdAt: 'asc' },
  });
};

export const getVariantById = async (id: string, tenantId: string) => {
  return prisma.variant.findFirst({
    where: { id, tenantId },
  });
};

export const createVariant = async (data: {
  productId: string;
  sku: string;
  imageUrl?: string | null;
  price: number;
  cost: number;
  codigoProductoSin?: string | null;
  taxMetadata?: Prisma.InputJsonValue | null;
  attributes?: Prisma.InputJsonValue;
  tenantId: string;
}) => {
  const product = await prisma.product.findFirst({
    where: { id: data.productId, tenantId: data.tenantId },
  });

  if (!product) {
    throw new AppError('Product not found', 404, 'NOT_FOUND');
  }

  const existing = await prisma.variant.findFirst({
    where: { sku: data.sku, tenantId: data.tenantId },
  });

  if (existing) {
    throw new AppError('Variant with this SKU already exists', 409, 'CONFLICT');
  }

  return prisma.variant.create({
    data: {
      productId: data.productId,
      sku: data.sku,
      imageUrl: data.imageUrl ?? null,
      price: data.price,
      cost: data.cost,
      codigoProductoSin: data.codigoProductoSin ?? null,
      taxMetadata: jsonOrNull(data.taxMetadata),
      attributes: data.attributes ?? ({} as Prisma.InputJsonValue),
      tenantId: data.tenantId,
    },
  });
};

export const updateVariant = async (
  id: string,
  tenantId: string,
  data: Partial<{
    sku: string;
    imageUrl: string | null;
    price: number;
    cost: number;
    codigoProductoSin: string | null;
    taxMetadata?: Prisma.InputJsonValue | null;
    attributes: Prisma.InputJsonValue;
  }>
) => {
  const variant = await prisma.variant.findFirst({
    where: { id, tenantId },
  });

  if (!variant) {
    throw new AppError('Variant not found', 404, 'NOT_FOUND');
  }

  if (data.sku && data.sku !== variant.sku) {
    const existing = await prisma.variant.findFirst({
      where: { sku: data.sku, tenantId, id: { not: id } },
    });

    if (existing) {
      throw new AppError('Variant with this SKU already exists', 409, 'CONFLICT');
    }
  }

  return prisma.variant.update({
    where: { id },
    data: {
      sku: data.sku,
      imageUrl: data.imageUrl,
      price: data.price,
      cost: data.cost,
      codigoProductoSin: data.codigoProductoSin,
      taxMetadata: jsonOrNull(data.taxMetadata),
      attributes: data.attributes,
    },
  });
};

export const deleteVariant = async (id: string, tenantId: string) => {
  const variant = await prisma.variant.findFirst({
    where: { id, tenantId },
  });

  if (!variant) {
    throw new AppError('Variant not found', 404, 'NOT_FOUND');
  }

  const [stockCount, movementCount, orderItemCount, cartItemCount, discountCount] =
    await Promise.all([
      prisma.stock.count({ where: { variantId: id, tenantId } }),
      prisma.stockMovement.count({ where: { variantId: id, tenantId } }),
      prisma.orderItem.count({ where: { variantId: id, tenantId } }),
      prisma.cartItem.count({ where: { variantId: id, tenantId } }),
      prisma.discount.count({ where: { variantId: id, tenantId } }),
    ]);

  if (
    stockCount > 0 ||
    movementCount > 0 ||
    orderItemCount > 0 ||
    cartItemCount > 0 ||
    discountCount > 0
  ) {
    throw new AppError(
      'Variant has stock or transactional history and cannot be deleted; deactivate the product instead',
      409,
      'VARIANT_IN_USE'
    );
  }

  return prisma.variant.delete({ where: { id: variant.id } });
};
