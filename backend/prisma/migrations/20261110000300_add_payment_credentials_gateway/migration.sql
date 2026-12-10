-- Generalize tenant payment credentials and persist the gateway used by orders.

ALTER TABLE "TenantPaymentConfig" ADD COLUMN "credentialsEncrypted" JSONB;

UPDATE "TenantPaymentConfig"
SET "credentialsEncrypted" = jsonb_build_object('appkey', "appkeyEncrypted")
WHERE "credentialsEncrypted" IS NULL;

ALTER TABLE "TenantPaymentConfig" ALTER COLUMN "credentialsEncrypted" SET NOT NULL;
ALTER TABLE "TenantPaymentConfig" DROP COLUMN "appkeyEncrypted";

ALTER TABLE "Order" ADD COLUMN "paymentGateway" "PaymentGatewayType";

CREATE INDEX "Order_paymentGateway_gatewayTransactionId_idx"
ON "Order"("paymentGateway", "gatewayTransactionId");
