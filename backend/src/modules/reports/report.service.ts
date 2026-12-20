import { prisma } from '@/lib/prisma';
import {
  SalesReportItem,
  ProductReportItem,
  InventoryReportItem,
  BranchComparisonItem,
} from '@/types/reports';

export const getSalesReport = async (
  tenantId: string,
  from: Date,
  to: Date
): Promise<SalesReportItem[]> => {
  return prisma.$queryRaw<SalesReportItem[]>`
    SELECT
      DATE(s."finalizedAt") as date,
      COUNT(s.id)::int as "totalSales",
      SUM(s."totalSnapshot")::float as "totalAmount"
    FROM "Order" s
    WHERE s."finalizedAt" IS NOT NULL
      AND s."finalizedAt" BETWEEN ${from} AND ${to}
      AND s."tenantId" = ${tenantId}
    GROUP BY DATE(s."finalizedAt")
    ORDER BY date ASC
  `;
};

export const getProductsReport = async (
  tenantId: string,
  from: Date,
  to: Date
): Promise<ProductReportItem[]> => {
  return prisma.$queryRaw<ProductReportItem[]>`
    SELECT
      p.id as "productId",
      p.name,
      SUM(si.quantity)::int as "quantitySold",
      SUM(si.quantity * si."unitPriceSnapshot")::float as "totalRevenue"
    FROM "OrderItem" si
    JOIN "Variant" v ON v.id = si."variantId"
    JOIN "Product" p ON p.id = v."productId"
    JOIN "Order" s ON s.id = si."orderId"
    WHERE s."tenantId" = ${tenantId}
      AND s."finalizedAt" IS NOT NULL
      AND s."finalizedAt" BETWEEN ${from} AND ${to}
    GROUP BY p.id, p.name
    ORDER BY "quantitySold" DESC
  `;
};

export const getInventoryReport = async (
  tenantId: string,
  to: Date
): Promise<InventoryReportItem[]> => {
  const [stocks, laterMovements] = await prisma.$transaction([
    prisma.stock.findMany({
      where: { tenantId },
      include: {
        variant: {
          select: {
            id: true,
            cost: true,
            product: { select: { id: true, name: true } },
          },
        },
      },
    }),
    prisma.stockMovement.findMany({
      where: { tenantId, createdAt: { gt: to } },
      select: {
        type: true,
        quantity: true,
        receivedQuantity: true,
        status: true,
        variantId: true,
        fromBranchId: true,
        toBranchId: true,
      },
    }),
  ]);

  const adjustments = new Map<string, number>();
  const addAdjustment = (variantId: string, branchId: string | null, delta: number) => {
    if (!branchId) return;
    const key = `${variantId}\u0000${branchId}`;
    adjustments.set(key, (adjustments.get(key) ?? 0) + delta);
  };

  for (const movement of laterMovements) {
    if (movement.type === 'ADJUST') {
      addAdjustment(movement.variantId, movement.fromBranchId, -movement.quantity);
    } else if (movement.type === 'SALE_OUT') {
      addAdjustment(movement.variantId, movement.fromBranchId, movement.quantity);
    } else if (movement.type === 'RETURN') {
      addAdjustment(movement.variantId, movement.fromBranchId ?? movement.toBranchId, -movement.quantity);
    } else if (movement.type === 'TRANSFER') {
      if (movement.status !== 'CANCELLED') {
        addAdjustment(movement.variantId, movement.fromBranchId, movement.quantity);
      }
      if (movement.status === 'COMPLETED') {
        addAdjustment(
          movement.variantId,
          movement.toBranchId,
          -(movement.receivedQuantity ?? movement.quantity)
        );
      }
    }
  }

  const byProduct = new Map<string, InventoryReportItem>();

  for (const stock of stocks) {
    const adjustment =
      adjustments.get(`${stock.variantId}\u0000${stock.branchId}`) ?? 0;
    const quantityAtCutoff = Math.max(0, stock.quantity + adjustment);
    const current = byProduct.get(stock.variant.product.id) ?? {
      productId: stock.variant.product.id,
      name: stock.variant.product.name,
      totalStock: 0,
      inventoryValue: 0,
    };
    current.totalStock += quantityAtCutoff;
    current.inventoryValue += quantityAtCutoff * stock.variant.cost;
    byProduct.set(stock.variant.product.id, current);
  }

  return [...byProduct.values()]
    .map((item) => ({
      ...item,
      inventoryValue: Math.round(item.inventoryValue * 100) / 100,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
};

export const getBranchComparison = async (
  tenantId: string,
  from: Date,
  to: Date
): Promise<BranchComparisonItem[]> => {
  return prisma.$queryRaw<BranchComparisonItem[]>`
    SELECT
      b.id as "branchId",
      b.name as "branchName",
      COUNT(s.id)::int as "totalSales",
      SUM(s."totalSnapshot")::float as "totalAmount"
    FROM "Order" s
    JOIN "Branch" b ON b.id = s."branchId"
    WHERE s."tenantId" = ${tenantId}
      AND s."finalizedAt" IS NOT NULL
      AND s."finalizedAt" BETWEEN ${from} AND ${to}
    GROUP BY b.id, b.name
    ORDER BY "totalAmount" DESC
  `;
};
