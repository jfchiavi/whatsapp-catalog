-- Slice 17: habilitación de ARCA en Argentina, datos fiscales por proveedor y
-- store del SDK `facturas` (idempotencia de emisión + tickets WSAA).

-- Argentina habilita ARCA; Bolivia conserva FACTELEC / LIBELULA_NATIVE.
UPDATE "Country"
SET "supportedBillingProviders" = ARRAY['ARCA']::"BillingProviderType"[],
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "code" = 'AR';

-- Datos fiscales por proveedor (vatRate de ARCA, etc.); se generaliza
-- `codigoProductoSin` sin eliminar la columna para mantener FactElec.
ALTER TABLE "Variant" ADD COLUMN "taxMetadata" JSONB;

UPDATE "Variant"
SET "taxMetadata" = jsonb_build_object(
      'factelec',
      jsonb_build_object('codigoProductoSin', "codigoProductoSin")
    )
WHERE "codigoProductoSin" IS NOT NULL;

-- Store del SDK `facturas`: claves de idempotencia por venta y tickets WSAA.
CREATE TABLE "arca_store" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "arca_store_pkey" PRIMARY KEY ("key")
);
