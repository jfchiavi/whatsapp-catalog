import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/errors';
import { Prisma } from '@prisma/client';

export const getProducts = async (tenantId: string) => {
  return prisma.product.findMany({
    where: { tenantId },
    orderBy: { name: 'asc' },
    include: {
      variants: {
        orderBy: { createdAt: 'asc' },
      },
    },
  });
};

export const getProductById = async (id: string, tenantId: string) => {
  return prisma.product.findFirst({
    where: { id, tenantId },
    include: {
      variants: true,
    },
  });
};

export const createProduct = async (data: {
  name: string;
  imageUrl?: string | null;
  batch?: string;
  expirationDate?: Date;
  baseAttributes?: Prisma.InputJsonValue;
  active?: boolean;
  tenantId: string;
}) => {
  return prisma.product.create({
    data: {
      name: data.name,
      imageUrl: data.imageUrl,
      batch: data.batch,
      expirationDate: data.expirationDate,
      baseAttributes: data.baseAttributes ?? ({} as Prisma.InputJsonValue),
      active: data.active ?? true,
      tenantId: data.tenantId,
    },
  });
};

export const updateProduct = async (
  id: string,
  tenantId: string,
  data: Partial<{
    name: string;
    imageUrl?: string | null;
    batch?: string;
    expirationDate?: Date;
    baseAttributes?: Prisma.InputJsonValue;
    active?: boolean;
  }>
) => {
  const product = await prisma.product.findFirst({
    where: { id, tenantId },
  });

  if (!product) {
    throw new AppError('Product not found', 404, 'NOT_FOUND');
  }

  return prisma.product.update({
    where: { id: product.id },
    data: {
      name: data.name,
      imageUrl: data.imageUrl,
      batch: data.batch,
      expirationDate: data.expirationDate,
      baseAttributes: data.baseAttributes,
      active: data.active,
    },
  });
};

export const deleteProduct = async (id: string, tenantId: string) => {
  const product = await prisma.product.findFirst({
    where: { id, tenantId },
  });

  if (!product) {
    throw new AppError('Product not found', 404, 'NOT_FOUND');
  }

  const variantsCount = await prisma.variant.count({
    where: { productId: product.id, tenantId },
  });

  if (variantsCount > 0) {
    throw new AppError(
      'Product has variants and cannot be deleted; deactivate it instead',
      409,
      'PRODUCT_HAS_VARIANTS'
    );
  }

  const discountsCount = await prisma.discount.count({
    where: { productId: product.id, tenantId },
  });

  if (discountsCount > 0) {
    throw new AppError(
      'Product has associated discounts and cannot be deleted',
      409,
      'PRODUCT_HAS_DISCOUNTS'
    );
  }

  return prisma.product.delete({ where: { id: product.id } });
};
