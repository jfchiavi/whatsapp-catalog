-- AlterTable
ALTER TABLE "Order" ADD COLUMN "currencyCode" TEXT NOT NULL DEFAULT 'BOB';

-- AlterTable
ALTER TABLE "Sale" ADD COLUMN "currencyCode" TEXT NOT NULL DEFAULT 'BOB';
