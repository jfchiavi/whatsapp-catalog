-- CreateTable
CREATE TABLE "Country" (
    "code" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "defaultCurrencyCode" TEXT NOT NULL,
    "supportedCurrencies" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "locale" TEXT NOT NULL,
    "timezone" TEXT NOT NULL,
    "phonePrefix" TEXT NOT NULL,
    "supportedPaymentGateways" "PaymentGatewayType"[] DEFAULT ARRAY[]::"PaymentGatewayType"[],
    "supportedBillingProviders" "BillingProviderType"[] DEFAULT ARRAY[]::"BillingProviderType"[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Country_pkey" PRIMARY KEY ("code")
);

-- CreateIndex
CREATE UNIQUE INDEX "Country_slug_key" ON "Country"("slug");

-- Seed countries
INSERT INTO "Country" (
    "code",
    "slug",
    "name",
    "defaultCurrencyCode",
    "supportedCurrencies",
    "locale",
    "timezone",
    "phonePrefix",
    "supportedPaymentGateways",
    "supportedBillingProviders",
    "active",
    "createdAt",
    "updatedAt"
) VALUES
(
    'BO',
    'bo',
    'Bolivia',
    'BOB',
    ARRAY['BOB']::TEXT[],
    'es-BO',
    'America/La_Paz',
    '+591',
    ARRAY['LIBELULA', 'CUCU']::"PaymentGatewayType"[],
    ARRAY['FACTELEC', 'LIBELULA_NATIVE']::"BillingProviderType"[],
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
),
(
    'AR',
    'ar',
    'Argentina',
    'ARS',
    ARRAY['ARS']::TEXT[],
    'es-AR',
    'America/Argentina/Buenos_Aires',
    '+54',
    ARRAY['MERCADO_PAGO']::"PaymentGatewayType"[],
    ARRAY[]::"BillingProviderType"[],
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
)
ON CONFLICT ("code") DO NOTHING;

-- AlterTable: agregar columnas nullable y backfillear tenants existentes a Bolivia
ALTER TABLE "Tenant" ADD COLUMN "countryCode" TEXT;
ALTER TABLE "Tenant" ADD COLUMN "currencyCode" TEXT;
ALTER TABLE "Tenant" ADD COLUMN "locale" TEXT;
ALTER TABLE "Tenant" ADD COLUMN "timezone" TEXT;

UPDATE "Tenant" SET "countryCode" = 'BO' WHERE "countryCode" IS NULL;

ALTER TABLE "Tenant" ALTER COLUMN "countryCode" SET NOT NULL;

-- CreateIndex
CREATE INDEX "Tenant_countryCode_idx" ON "Tenant"("countryCode");

-- AddForeignKey
ALTER TABLE "Tenant" ADD CONSTRAINT "Tenant_countryCode_fkey" FOREIGN KEY ("countryCode") REFERENCES "Country"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
