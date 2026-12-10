-- Slice 17: nuevo proveedor de facturación electrónica de Argentina (ARCA).
-- Se separa en su propia migración porque PostgreSQL exige que el valor nuevo
-- del enum quede commiteado antes de poder usarlo en un UPDATE.
ALTER TYPE "BillingProviderType" ADD VALUE IF NOT EXISTS 'ARCA';
