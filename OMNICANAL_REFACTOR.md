# Plan de Refactorización: Modelo Omnicanal Unificado

## 0. Contexto y decisiones cerradas

Este proyecto **no está en producción**. No hay datos productivos que preservar y se pueden resetear bases de desarrollo, reemplazar migraciones y actualizar seeds/fixtures sin scripts de backfill.

Decisiones aprobadas:

1. **Legacy definitivamente eliminado:** se eliminan `Sale`, `SaleItem`, `WhatsappOrder`, sus servicios, rutas y pantallas.
2. **`Order` es la entidad comercial única:** soporta `WEB_CHECKOUT`, `WHATSAPP` y `POS_LOCAL`.
3. **`Payment` es la fuente autoritativa de cobros:** soporta pagos totales, parciales, señas, métodos mixtos, reembolsos y caja.
4. **Stock `WEB_CHECKOUT`:**
   - Mientras está pendiente solo reserva (`reservedQuantity` + `RESERVATION`).
   - Prepago: `SALE_OUT` al confirmar pago completo (`PAID`).
   - Pago contra entrega (`CASH_ON_DELIVERY`): `SALE_OUT` al pasar a `PREPARING`.
   - Cancelar antes de la salida definitiva: `RESERVATION_RELEASE`.
   - Cancelar después de la salida definitiva: `RETURN`.
   - Un reembolso no devuelve stock por sí solo.
5. **Entrega `WHATSAPP`:**
   - Por defecto exige `paymentStatus = PAID` antes de `DELIVERED`.
   - Se permiten pagos parciales/señas en `PARTIAL` mientras el pedido está en `PREPARING`.
   - Excepción explícita mediante `allowCreditDelivery`, con usuario, fecha y nota.
6. **Cobro `POS_LOCAL`:**
   - La suma de `Payment` debe cubrir **exactamente** el 100% de `totalSnapshot`.
   - Se permiten pagos mixtos en la misma operación (por ejemplo `CASH` + `TRANSFER`).
   - Nace `paymentStatus = PAID` y `fulfillmentStatus = DELIVERED`.
   - No hay vuelto ni saldo pendiente en POS.
7. **Moneda:** se mantiene `Float` con `roundMoney`. No se migra a `Decimal` en este refactor.
8. **Frontend:** todo se concentra en **Órdenes** con filtro por canal `POS_LOCAL`; se eliminan `/sales` y sus pantallas/rutas.
9. **Base de datos:** no hay migración de datos. Se reemplaza el historial de migraciones por una baseline limpia y se resetea la base local.

---

## 1. Diagnóstico del código actual

### 1.1 Backend

#### Pedidos

- `backend/prisma/schema.prisma`
  - `Order`, `OrderItem`, `Sale`, `SaleItem`, `WhatsappOrder`, `Stock`, `StockMovement`.
- `backend/src/modules/cart/cart.service.ts`
  - `submitCart`: crea `Order + OrderItem` desde el carrito.
- `backend/src/modules/orders/order.service.ts`
  - `getOrders`, `getOrderById`, `updateOrderStatus`, `confirmOrder`.
  - `confirmOrder` descuenta stock y crea `Sale + SaleItem`.
- `backend/src/app/api/orders/route.ts`
- `backend/src/app/api/orders/[id]/route.ts`
- `backend/src/app/api/orders/[id]/status/route.ts`
- `backend/src/app/api/orders/[id]/confirm/route.ts`

#### Ventas POS

- `backend/src/modules/sales/sale.service.ts`
  - `getSales`, `createSale`, `createSaleInTransaction`.
- `backend/src/app/api/sales/route.ts`
- `backend/src/app/api/sales/[id]/route.ts`

#### WhatsApp legacy

- `backend/src/modules/whatsapp/whatsapp.service.ts`
  - `createWhatsappOrder`, `getWhatsappOrders`, `updateWhatsappStatus`, `convertWhatsappToSale`.
- `backend/src/app/api/whatsapp/orders/route.ts`
- `backend/src/app/api/whatsapp/orders/[id]/status/route.ts`
- `backend/src/app/api/whatsapp/orders/[id]/convert-to-sale/route.ts`

#### Checkout, pagos, webhooks y facturación

- `backend/src/modules/payments/checkout.service.ts`
- `backend/src/modules/payments/payment-webhook.service.ts`
- `backend/src/modules/payments/payment-reconciliation.service.ts`
- `backend/src/modules/payments/billing.service.ts`
- `backend/src/modules/payments/order-context.ts`
- `backend/src/modules/payments/libelula-payment.strategy.ts`
- `backend/src/modules/payments/mercadopago-payment.strategy.ts`
- `backend/src/modules/payments/arca-billing.strategy.ts`
- `backend/src/modules/payments/factelec-billing.strategy.ts`
- `backend/src/app/api/checkout/**`
- `backend/src/app/api/webhooks/**`

#### Stock

- `backend/src/modules/stock/stock.service.ts`
  - `adjustStock`, `transferStock`, `receiveTransfer`, `cancelTransfer`, consultas e historial.
- `backend/src/app/api/stock/**`
- Descuento de stock duplicado actualmente en `sale.service.ts` y `order.service.ts`.

#### Lectores que dependen de `Sale` o `WhatsappOrder`

- `backend/src/modules/reports/report.service.ts`
- `backend/src/modules/import-export/import-export.service.ts`
- `backend/src/modules/customers/customers.service.ts`
- `backend/src/modules/platform/platform.service.ts`
- `backend/src/modules/branches/branch.service.ts`
- `backend/src/modules/variants/variant.service.ts`
- `backend/src/modules/notifications/notifications.service.ts`

### 1.2 Frontend

#### Órdenes y checkout público

- `frontend/src/services/cart.api.ts`
- `frontend/src/hooks/useCart.ts`
- `frontend/src/store/cart.store.ts`
- `frontend/src/components/cart/CartSummary.tsx`
- `frontend/src/components/cart/CheckoutResult.tsx`
- `frontend/src/services/checkout.api.ts`
- `frontend/src/hooks/useCheckout.ts`
- `frontend/src/features/orders/OrdersPage.tsx`
- `frontend/src/features/orders/OrderDetailPage.tsx`
- `frontend/src/utils/orderStatus.ts`

#### Ventas/POS actual

- `frontend/src/types/sales.ts`
- `frontend/src/services/sales.api.ts`
- `frontend/src/hooks/useSales.ts`
- `frontend/src/features/sales/CreateSalePage.tsx`
- `frontend/src/features/sales/components/SaleItemsEditor.tsx`
- `frontend/src/features/sales/SalesListPage.tsx`
- `frontend/src/features/sales/SaleDetailPage.tsx`
- `frontend/src/features/sales/SalesPage.tsx` (demo sin ruta; se elimina)
- `frontend/src/utils/pdfGenerator.ts`

#### WhatsApp actual

- `frontend/src/types/whatsapp.ts`
- `frontend/src/services/whatsapp.api.ts`
- `frontend/src/hooks/useWhatsAppOrders.ts`
- `frontend/src/features/whatsapp/WhatsAppOrdersPage.tsx`
- `frontend/src/features/whatsapp/ConvertWhatsAppModal.tsx`

#### Pagos y conciliación

- `frontend/src/services/payments.api.ts`
- `frontend/src/hooks/usePayments.ts`
- `frontend/src/features/payments/ReconciliationPage.tsx`

### 1.3 Problemas estructurales confirmados

- No existe `Payment`; el pago está embebido en `Order` con `gatewayStatus`, una sola transacción y campos de facturación.
- `Order` y `Sale` no tienen relación persistente.
- `WhatsappOrder` no tiene ítems estructurados, sucursal, cliente relacionado, pago ni vínculo con la venta.
- `Sale` es la fuente de reportes/caja/exportaciones mientras `Order` es la fuente de checkout/webhooks/facturación.
- Crear una orden web no reserva stock; el stock se descuenta recién al cerrar.
- `Sale.createdAt` y `Order.createdAt` representan momentos distintos.
- La venta POS actual no registra método de pago, cliente ni pagos múltiples.
- No hay endpoint de caja basado en cobros reales (`Payment`).

---

## 2. Modelo de datos objetivo

### 2.1 Modelos y conceptos eliminados

Se eliminan del schema y del código:

- `Sale`
- `SaleItem`
- `WhatsappOrder`

También se eliminan de `Order` los campos de compatibilidad que dejan de ser fuente de verdad:

- `status` legacy.
- `gatewayStatus`.
- `gatewayTransactionId`.
- `gatewayQrUrl`.
- `gatewayPaymentUrl`.
- `paymentGateway` embebido.

La información de pago pasa a `Payment`. Se conservan en `Order` los campos de facturación (`billingInvoiceId`, `billingInvoiceUrl`) y las referencias externas necesarias para que libro/gateway encuentren la orden.

### 2.2 Enums nuevos

```prisma
enum OrderChannel {
  WEB_CHECKOUT
  WHATSAPP
  POS_LOCAL
}

enum OrderPaymentStatus {
  PENDING
  PARTIAL
  PAID
  REFUNDED
}

enum OrderFulfillmentStatus {
  PENDING
  CONFIRMED
  PREPARING
  READY_FOR_PICKUP
  SHIPPED
  DELIVERED
  CANCELLED
}

enum OrderPaymentCollectionMode {
  PREPAID
  CASH_ON_DELIVERY
}

enum PaymentMethod {
  CASH
  TRANSFER
  CARD
  QR_GATEWAY
  OTHER
}

enum PaymentStatus {
  COMPLETED
  PENDING
  FAILED
  REFUNDED
}

enum StockMovementType {
  ADJUST
  TRANSFER
  RESERVATION
  RESERVATION_RELEASE
  SALE_OUT
  RETURN
}

enum StockMovementStatus {
  PENDING
  COMPLETED
  CANCELLED
}
```

### 2.3 `Order`

```prisma
model Order {
  id                    String                     @id @default(uuid())
  tenantId              String
  tenant                Tenant                     @relation(fields: [tenantId], references: [id])

  channel               OrderChannel

  cartId                String?

  branchId              String
  branch                Branch                     @relation(fields: [branchId], references: [id])

  customerId            String?
  customer              Customer?                  @relation(fields: [customerId], references: [id])

  representativeId      String?
  representative        User?                      @relation("OrderRepresentative", fields: [representativeId], references: [id])

  createdByUserId       String?
  createdByUser         User?                      @relation("OrderCreatedByUser", fields: [createdByUserId], references: [id])

  customerName          String?
  customerPhone         String?
  customerEmail         String?
  customerNit           String?
  customerNotes         String?

  totalSnapshot         Float
  currencyCode          String                     @default("BOB")

  paymentStatus         OrderPaymentStatus         @default(PENDING)
  fulfillmentStatus     OrderFulfillmentStatus     @default(PENDING)

  paymentCollectionMode OrderPaymentCollectionMode @default(PREPAID)

  allowCreditDelivery                  Boolean   @default(false)
  creditDeliveryAuthorizedByUserId     String?
  creditDeliveryAuthorizedBy           User?     @relation("OrderCreditDeliveryAuthorizedBy", fields: [creditDeliveryAuthorizedByUserId], references: [id])
  creditDeliveryAuthorizedAt           DateTime?
  creditDeliveryNote                   String?

  finalizedAt           DateTime?
  deliveredAt           DateTime?
  cancelledAt           DateTime?

  whatsappMessage       String?
  whatsappUrl           String?

  billingInvoiceId      String?
  billingInvoiceUrl     String?

  idempotencyKey        String?

  createdAt             DateTime                   @default(now())
  updatedAt             DateTime                   @updatedAt

  items                 OrderItem[]
  payments              Payment[]
  stockMovements        StockMovement[]

  @@unique([tenantId, idempotencyKey])
  @@index([tenantId, channel, fulfillmentStatus, createdAt])
  @@index([tenantId, branchId, paymentStatus])
  @@index([tenantId, branchId, fulfillmentStatus])
}
```

### 2.4 `OrderItem`

```prisma
model OrderItem {
  id                   String   @id @default(uuid())
  orderId              String
  order                Order    @relation(fields: [orderId], references: [id], onDelete: Cascade)

  variantId            String
  variant              Variant  @relation(fields: [variantId], references: [id])

  quantity             Int
  unitPriceSnapshot    Float

  skuSnapshot          String
  productNameSnapshot  String?
  attributesSnapshot   Json

  tenantId             String
  tenant               Tenant   @relation(fields: [tenantId], references: [id])
}
```

No se agrega `@@unique([tenantId, orderId, variantId])`. La agregación de variantes duplicadas se hará en la capa de aplicación para pedidos nuevos.

### 2.5 `Payment`

```prisma
model Payment {
  id                    String               @id @default(uuid())
  tenantId              String
  tenant                Tenant               @relation(fields: [tenantId], references: [id])

  branchId              String
  branch                Branch               @relation(fields: [branchId], references: [id])

  orderId               String
  order                 Order                @relation(fields: [orderId], references: [id])

  amount                Float
  currencyCode          String
  method                PaymentMethod
  status                PaymentStatus

  reference             String?
  gateway               PaymentGatewayType?
  gatewayTransactionId  String?
  gatewayEventId        String?

  notes                 String?

  createdByUserId       String?
  createdByUser         User?                @relation("PaymentCreatedByUser", fields: [createdByUserId], references: [id])

  refundOfPaymentId     String?
  refundOfPayment       Payment?             @relation("PaymentRefunds", fields: [refundOfPaymentId], references: [id])
  refunds               Payment[]            @relation("PaymentRefunds")

  paidAt                DateTime?
  createdAt             DateTime             @default(now())
  updatedAt             DateTime             @updatedAt

  idempotencyKey        String?

  stockMovements        StockMovement[]

  @@unique([tenantId, idempotencyKey])
  @@unique([tenantId, gateway, gatewayTransactionId])
  @@unique([tenantId, gateway, gatewayEventId])
  @@index([tenantId, orderId, status])
  @@index([tenantId, branchId, method, paidAt])
}
```

### 2.6 `Stock` y `StockMovement`

```prisma
model Stock {
  id                String   @id @default(uuid())
  variantId         String
  variant           Variant  @relation(fields: [variantId], references: [id])
  branchId          String
  branch            Branch   @relation(fields: [branchId], references: [id])

  quantity          Int
  reservedQuantity  Int      @default(0)

  tenantId          String
  tenant            Tenant   @relation(fields: [tenantId], references: [id])

  @@unique([tenantId, variantId, branchId])
}
```

```prisma
model StockMovement {
  id               String               @id @default(uuid())
  variantId        String
  variant          Variant              @relation(fields: [variantId], references: [id])

  fromBranchId     String?
  toBranchId       String?
  fromBranch       Branch?              @relation("StockMovementFromBranch", fields: [fromBranchId], references: [id])
  toBranch         Branch?              @relation("StockMovementToBranch", fields: [toBranchId], references: [id])

  quantity         Int
  receivedQuantity Int?

  type             StockMovementType
  status           StockMovementStatus   @default(COMPLETED)

  orderId          String?
  order            Order?               @relation(fields: [orderId], references: [id])
  paymentId        String?
  payment          Payment?             @relation(fields: [paymentId], references: [id])

  operationKey     String?

  userId           String?
  user             User?                @relation(fields: [userId], references: [id])
  tenantId         String
  tenant           Tenant               @relation(fields: [tenantId], references: [id])

  createdAt        DateTime             @default(now())

  @@unique([tenantId, operationKey])
  @@index([tenantId, orderId, type])
}
```

Restricción SQL adicional:

```sql
ALTER TABLE "Stock"
ADD CONSTRAINT "Stock_availability_valid"
CHECK (
  quantity >= 0
  AND reservedQuantity >= 0
  AND reservedQuantity <= quantity
);
```

### 2.7 Relaciones inversas a agregar

En `User`:

```prisma
ordersRepresentative             Order[] @relation("OrderRepresentative")
ordersCreated                    Order[] @relation("OrderCreatedByUser")
ordersCreditDeliveryAuthorized   Order[] @relation("OrderCreditDeliveryAuthorizedBy")
paymentsCreated                  Payment[] @relation("PaymentCreatedByUser")
```

Agregar colecciones de `Payment` en `Tenant` y `Branch`.

---

## 3. Reglas de negocio

### 3.1 Matriz de canales

| Canal | Al crear | Stock | Cobro | Finalización de stock |
|---|---|---|---|---|
| `POS_LOCAL` | `paymentStatus = PAID`, `fulfillmentStatus = DELIVERED` | Sin reserva; `SALE_OUT` inmediato | Pagos mixtos `COMPLETED` que suman exactamente el total | Al crear la orden |
| `WEB_CHECKOUT` prepago | `PENDING / PENDING` | `RESERVATION` al crear | `Payment PENDING` de gateway → `COMPLETED` por webhook | `SALE_OUT` al quedar `PAID` |
| `WEB_CHECKOUT` contra entrega | `PENDING / PENDING`, `CASH_ON_DELIVERY` | `RESERVATION` al crear | `Payment` de contado pendiente/completado | `SALE_OUT` al pasar a `PREPARING` |
| `WHATSAPP` | `PENDING / PENDING` | `RESERVATION` al confirmar ítems/sucursal | Pagos manuales parciales o totales | `SALE_OUT` al `PAID` o al `DELIVERED` con crédito autorizado |

### 3.2 `POS_LOCAL`

En una única transacción:

1. Validar tenant, sucursal, ítems, precios y stock disponible.
2. Calcular `totalSnapshot` con `roundMoney`.
3. Recibir `payments[]`:
   - Uno o más registros.
   - `method` puede variar (`CASH`, `TRANSFER`, `CARD`, `QR_GATEWAY`, `OTHER`).
   - Todos con `status = COMPLETED`, `amount > 0`, misma moneda.
4. Exigir:

```text
roundMoney(sum(payments.amount)) === roundMoney(totalSnapshot)
```

5. Si no coincide, devolver `PAYMENT_TOTAL_MISMATCH` sin crear orden ni descontar stock.
6. Crear `Order`:
   - `channel = POS_LOCAL`.
   - `paymentStatus = PAID`.
   - `fulfillmentStatus = DELIVERED`.
   - `finalizedAt = deliveredAt = now()`.
7. Crear todos los `Payment` con su método y `paidAt = now()`.
8. Descontar stock con `StockMovement` `SALE_OUT` y `operationKey` determinística.
9. Crear cliente opcional si se capturó teléfono; si no, orden anónima.
10. La operación es idempotente mediante `Idempotency-Key`/`Order.idempotencyKey`.

No se soporta vuelto ni pago parcial en POS: la suma debe ser exacta.

### 3.3 `WEB_CHECKOUT`

#### Prepago (`PREPAID`)

1. `submitCart` crea `Order` pendiente y reserva stock por ítem.
2. `initiateCheckout` crea un `Payment PENDING` con `method = QR_GATEWAY`, importe de la orden y referencia del gateway.
3. El webhook verificado:
   - Actualiza el `Payment` a `COMPLETED`, `paidAt`, referencia y `gatewayTransactionId`.
   - Recalcula `Order.paymentStatus`.
4. Si `paymentStatus` pasa a `PAID`:
   - Convierte la reserva en salida definitiva: `quantity -= q`, `reservedQuantity -= q`.
   - Crea `StockMovement` `SALE_OUT`.
   - Registra `finalizedAt`.
   - La facturación sigue siendo un proceso posterior idempotente.
5. El paso a `PREPARING` es una transición logística explícita. Puede automatizarse si el negocio lo decide.
6. Cancelación:
   - Antes de `SALE_OUT`: `RESERVATION_RELEASE`, sin tocar `quantity`.
   - Después de `SALE_OUT`: cancelar no incrementa stock; requiere devolución física `RETURN`.
7. Un reembolso solo actualiza `Payment`/`paymentStatus`; el stock se repone únicamente con devolución física aceptada.

#### Pago contra entrega (`CASH_ON_DELIVERY`)

1. Pedido nace con `paymentCollectionMode = CASH_ON_DELIVERY`.
2. Reserva stock al crearse.
3. Se puede registrar un `Payment` `PENDING` con `method = CASH` por el total (recomendado para trazabilidad) o crearlo al cobrar.
4. Al pasar a `PREPARING`:
   - Ejecuta `SALE_OUT` (sale de inventario definitiva).
   - Registra `finalizedAt`.
5. Cancelación:
   - Antes de `PREPARING`: `RESERVATION_RELEASE`.
   - Después de `PREPARING`: `RETURN`.
6. Al cobrar/entregar, el `Payment` se marca `COMPLETED` y se recalcula `paymentStatus`.

### 3.4 `WHATSAPP`

1. Crear `Order` con `channel = WHATSAPP`, `paymentStatus = PENDING`, `fulfillmentStatus = PENDING`.
2. El vendedor selecciona sucursal, edita ítems y precios antes de confirmar la solicitud.
3. Al confirmar ítems/sucursal se reserva stock (`RESERVATION`).
4. Se registran uno o más `Payment` manuales:
   - `CASH`, `TRANSFER`, `CARD`, `QR_GATEWAY` u `OTHER`.
   - Pueden ser señas o pagos parciales.
5. `PREPARING` está permitido con `paymentStatus = PARTIAL`.
6. `DELIVERED`:
   - Permitido si `paymentStatus = PAID`.
   - Si no está `PAID`, solo si `allowCreditDelivery = true` y existe autorización registrada.
7. Stock:
   - Al quedar `PAID`: `SALE_OUT`.
   - Si se entrega con crédito autorizado antes de `PAID`: `SALE_OUT` al pasar a `DELIVERED`.
   - Cancelar antes de `SALE_OUT`: `RESERVATION_RELEASE`.
   - Cancelar/devolver después de `SALE_OUT`: `RETURN`.
8. La autorización de crédito se realiza con endpoint específico, nota obligatoria, usuario y timestamp:
   - `allowCreditDelivery = true`.
   - `creditDeliveryAuthorizedByUserId`.
   - `creditDeliveryAuthorizedAt`.
   - `creditDeliveryNote`.
   - Auditoría.
9. Si se revoca antes de entregar, se limpian los metadatos y se audita.

### 3.5 Recálculo automático de `paymentStatus`

Importes siempre positivos. Un reembolso es otro `Payment` con `status = REFUNDED` y `refundOfPaymentId`.

```text
captured = SUM(amount WHERE status = COMPLETED)
refunded = SUM(amount WHERE status = REFUNDED)
netPaid  = MAX(0, captured - refunded)
```

```text
captured = 0                         → PENDING
captured > 0 y refunded >= captured  → REFUNDED
netPaid >= totalSnapshot             → PAID
netPaid > 0                          → PARTIAL
resto                                → PENDING
```

Cada alta, anulación o reembolso de `Payment` debe ejecutarse en la misma transacción que:

1. Inserta/actualiza el `Payment`.
2. Calcula agregados de la orden.
3. Actualiza `Order.paymentStatus`.
4. Ejecuta la transición de stock/logística si corresponde.

### 3.6 Transiciones logísticas

Reglas base:

- `PENDING` → `CONFIRMED` o `CANCELLED`.
- `CONFIRMED` → `PREPARING` o `CANCELLED`.
- `PREPARING` → `READY_FOR_PICKUP`, `SHIPPED` o `CANCELLED`.
- `READY_FOR_PICKUP` → `DELIVERED` o `CANCELLED`.
- `SHIPPED` → `DELIVERED` o `CANCELLED` (cancelar luego de salida definitiva requiere devolución).
- `DELIVERED` es terminal para fulfillment; devoluciones se registran con `RETURN`.
- `CANCELLED` es terminal.

Cada endpoint de transición debe validar:

- Estado actual.
- Canal.
- `paymentStatus`.
- `paymentCollectionMode`.
- `allowCreditDelivery`.
- Estado de reserva/salida de stock.
- Idempotencia de la operación.

---

## 4. API REST objetivo

### 4.1 Órdenes

```text
GET    /api/orders
POST   /api/orders                       // checkout web existente
POST   /api/orders/pos                   // POS_LOCAL con payments[] mixtos
GET    /api/orders/:id
PATCH  /api/orders/:id/fulfillment
POST   /api/orders/:id/cancel
POST   /api/orders/:id/return
POST   /api/orders/:id/credit-delivery   // autorizar excepción WhatsApp
GET    /api/orders/:id/payments
POST   /api/orders/:id/payments
POST   /api/orders/:id/payments/:paymentId/refund
```

`GET /api/orders` soporta filtros:

- `channel`
- `paymentStatus`
- `fulfillmentStatus`
- `branchId`
- `customer`
- `dateFrom` / `dateTo`
- `search`

La respuesta de `Order` debe incluir:

- `channel`.
- `paymentStatus`, `fulfillmentStatus`.
- `paymentCollectionMode`.
- `allowCreditDelivery` y metadatos de autorización.
- `items[]`.
- `payments[]`.
- `captured`, `refunded`, `netPaid`, `balanceDue`.
- `finalizedAt`, `deliveredAt`, `cancelledAt`.
- Estado de reserva/salida por ítem.

### 4.2 Checkout y caja

```text
POST /api/checkout
GET  /api/checkout/:orderId
GET  /api/reports/cash
```

`GET /api/reports/cash` debe filtrar por sucursal, rango de fechas y método, y devolver:

- Total capturado.
- Total reembolsado.
- Neto.
- Saldos pendientes.
- Movimientos `Payment` paginados.

### 4.3 Rutas eliminadas

```text
/api/sales
/api/sales/:id
/api/whatsapp/orders
/api/whatsapp/orders/:id/status
/api/whatsapp/orders/:id/convert-to-sale
```

WhatsApp pasa a ser una vista filtrada de órdenes:

```text
GET /api/orders?channel=WHATSAPP
```

---

## 5. Estrategia de migración de base de datos

Al no existir producción:

1. Eliminar el historial de migraciones actual.
2. Reescribir `backend/prisma/schema.prisma` con el modelo objetivo.
3. Generar una baseline limpia desde una base vacía.
4. Resetear la base local con `prisma migrate reset`.
5. Regenerar cliente Prisma.
6. Reescribir seed y fixtures para el nuevo modelo.
7. Actualizar todos los tests que construyen datos con `Sale`, `SaleItem` o `WhatsappOrder`.

No se requieren scripts de backfill ni adaptadores de datos legacy.

---

## 6. Plan de implementación por fases

### Fase 1 — Schema limpio y servicios core

1. Reescribir schema Prisma.
2. Eliminar `Sale`, `SaleItem`, `WhatsappOrder`.
3. Crear baseline limpia y resetear base de desarrollo.
4. Actualizar seed/fixtures.
5. Implementar:

   **`OrderService`**
   - `createWebOrder`
   - `createPosOrder`
   - `createWhatsappOrder`
   - `transitionFulfillment`
   - `cancelOrder`
   - `returnOrder`
   - `authorizeCreditDelivery`
   - `revokeCreditDelivery`

   **`PaymentService`**
   - `recordPayments`
   - `registerGatewayPayment`
   - `markPaymentCompleted`
   - `markPaymentFailed`
   - `refundPayment`
   - `recalculatePaymentStatus`

   **`StockService`**
   - `reserve`
   - `finalizeSaleOut`
   - `releaseReservation`
   - `returnStock`
   - `getAvailableQuantity`

6. Centralizar toda mutación de stock en `StockService`.
7. Eliminar lógica duplicada de `sale.service.ts` y `order.service.ts`.
8. Tests unitarios e integración por canal, concurrencia, idempotencia, reservas, pagos y devoluciones.

### Fase 2 — Endpoints y flujos backend

1. Implementar endpoints de órdenes, pagos, fulfillment, cancelación, devolución y crédito.
2. Refactorizar `submitCart`, checkout, webhooks, conciliación y facturación para usar `Order + Payment`.
3. Eliminar `sale.service.ts`, rutas `/api/sales/**` y `/api/whatsapp/orders/**`.
4. Actualizar reportes, exportaciones, clientes, plataforma, sucursales y variantes.
5. Implementar endpoint de caja.
6. Tests de API y compatibilidad del storefront.

### Fase 3 — Frontend Backoffice y storefront

#### 6.1 POS rápido dentro de Órdenes

- Reutilizar `CreateSalePage` y `SaleItemsEditor` como composer POS.
- Nuevo panel de cobro mixto:
  - Agregar uno o más métodos con importe.
  - Validar suma exacta contra total.
  - Errores `PAYMENT_TOTAL_MISMATCH`, stock insuficiente, doble submit.
- Al confirmar, navegar al detalle de la orden y permitir imprimir comprobante.

#### 6.2 Órdenes con Drawer

- `OrdersPage` concentra todo:
  - Filtro por canal: Todas, Web, WhatsApp, POS_LOCAL.
  - Filtros de cobro, logística, sucursal, fechas y cliente.
  - Acciones por fila.
- Drawer de detalle reutilizando la lógica de `OrderDetailPage`.
- Mantener `/orders/:id` como deep link.
- En Drawer:
  - Ítems y snapshots.
  - Cliente y canal.
  - Pagos y saldo.
  - Registrar pagos parciales/mixtos.
  - Reembolsar.
  - Autorizar/revocar crédito de entrega.
  - Avanzar estados logísticos según reglas.
  - Cancelar con liberación/devolución.
  - Ver comprobante PDF.

#### 6.3 Caja

- Nueva pantalla:
  - Filtros por sucursal, fecha y método.
  - KPI de capturado, reembolsado, neto y pendientes.
  - Tabla de movimientos `Payment` con enlace a orden.
  - Exportación CSV.
- `ReconciliationPage` sigue siendo conciliación de pasarela, no caja.

#### 6.4 Eliminación de pantallas legacy

- Eliminar `/sales`, `/sales/new`, `/sales/:id`.
- Eliminar `SalesListPage`, `SaleDetailPage`, `SalesPage`.
- Eliminar `types/sales.ts`, `sales.api.ts`, `useSales.ts`.
- Eliminar `WhatsAppOrdersPage` y `ConvertWhatsAppModal`.
- Eliminar `types/whatsapp.ts`, `whatsapp.api.ts` y `useWhatsAppOrders.ts` o reemplazarlos por servicios de órdenes por canal.

#### 6.5 Storefront y comprobantes

- `CartSummary` mantiene creación de orden y reintento de pago sobre la misma orden.
- `CheckoutResult` mantiene QR, link, polling, factura y estados.
- Adaptar tipos a `Order`/`Payment` derivados.
- `pdfGenerator` recibe un DTO de comprobante de `Order + Payment + OrderItem`; no depende de `Sale`.

### Fase 4 — Pruebas, seed y limpieza

- Backend:
  - POS: pagos mixtos exactos, mismatch, stock insuficiente, doble submit.
  - Web prepago: reserva, pago parcial, pago completo, webhook duplicado, cancelación y liberación.
  - Web COD: salida al `PREPARING`, cancelación antes/después, cobro.
  - WhatsApp: edición de ítems, seña + saldo, `PREPARING` parcial, `DELIVERED` bloqueado sin pago, excepción con `allowCreditDelivery`, devolución.
  - Reembolsos parciales/totales y recálculo de `paymentStatus`.
  - Concurrencia: pago + cancelación + cierre sin stock negativo ni doble movimiento.
  - Reportes y caja por tenant, sucursal y moneda.
- Frontend:
  - POS con pagos mixtos y errores.
  - Drawer de órdenes, pagos, transiciones y crédito.
  - Caja.
  - Checkout público sin regresiones.
  - PDF/comprobante con varios pagos.
- Actualizar seed y documentación.
- Eliminar código muerto y referencias a `Sale`, `SaleItem`, `WhatsappOrder`.

---

## 7. Criterios de aceptación

1. No existen referencias en código a `Sale`, `SaleItem` ni `WhatsappOrder`.
2. `Order` es la única entidad comercial y soporta los tres canales.
3. `Payment` registra todos los cobros y refleja correctamente `paymentStatus`.
4. POS solo se crea con pagos que suman exactamente el total y pagos mixtos.
5. Web preparado reserva al crear y descuenta al pagar completo.
6. Web COD reserva al crear y descuenta al pasar a `PREPARING`.
7. WhatsApp permite pagos parciales y bloquea `DELIVERED` sin pago salvo autorización de crédito.
8. Cancelar libera reserva o genera devolución según el momento.
9. Reembolsos no alteran stock sin devolución física.
10. Reportes, caja y comprobantes usan `Order + Payment`, sin depender de tablas legacy.
11. Storefront mantiene el comportamiento de carrito, checkout, pago online, links WhatsApp, polling y factura.
12. La base puede recrearse desde cero con baseline limpia, seed y tests verdes.

---

## 8. Estado de implementación y validación (2026-12-20)

### Validado con evidencia

- Backend: `npm test` → 19 archivos / 149 pruebas OK; `npx tsc --noEmit` OK; build de Next.js y smoke en Docker OK.
- Frontend: `npm test` → 25 archivos / 38 pruebas OK; `npx tsc -b` OK; `npm run build` (Vite) OK; imagen Docker reconstruida y servida con bundle actualizado (`byCurrency`/`Pendiente`), `/` y proxy `/api` responden 200.
- E2E API contra Docker con `seed-docker.sql` (login `admin@demo.com / 123456`), dejando la base reseedeada al final:
  - POS con pagos mixtos exactos, mismatch (`PAYMENT_TOTAL_MISMATCH`) sin mover stock y doble submit idempotente.
  - Web prepago: orden única al reintentar carrito, reserva, pago parcial/total, salida de stock una sola vez, polling pending/paid, 404 cross-tenant y errores controlados sin configuración de pago/facturación.
  - Web contra entrega: reserva al crear, pago anticipado sin salida de stock, `SALE_OUT` recién en `PREPARING`, cancelación previa liberando reserva y posterior con `RETURN`.
  - WhatsApp: crear con precio personalizado, editar ítems/precios con re-reserva atómica, seña `PARTIAL`, `PREPARING` parcial, `DELIVERED` bloqueado sin pago, autorización/revocación/reautorización de crédito, salida de stock al entregar con crédito, saldo posterior sin doble movimiento, aislamiento de sucursal para SELLER y revocación solo para managers.
  - Devoluciones parciales acumuladas con tope, reembolsos parciales/totales, `paymentStatus` recalculado, stock intacto por reembolsos y orden `REFUNDED` sin nuevos pagos.
  - Caja: filtros por fecha/método/sucursal/moneda, resumen separado por moneda con capturado/reembolsado/neto/pendiente, exportación CSV, alcance por sucursal y `400 VALIDATION_ERROR` ante filtros inválidos.
  - Checkout público: carrito, creación única de orden, reintento, link de WhatsApp, validación de email, polling pending/partial/paid y facturación bloqueada si no está pagada.
  - JWT prevalece sobre `X-Tenant-ID`; SELLER solo lista/consulta órdenes de su sucursal; `/api/sales` y `/api/whatsapp/orders` responden 404.
- Legacy: sin referencias a `Sale`, `SaleItem` ni `WhatsappOrder` en backend/frontend; se eliminó el histórico `backend/prisma/migrations_old/`.

### Correcciones aplicadas

- Alcance por sucursal en mutaciones de órdenes, pagos, reembolsos, devoluciones, edición WhatsApp, reintento de facturación y sincronización de pago.
- `createWhatsappOrder` valida sucursal activa del tenant y respeta idempotencia; `aggregateItems` conserva precio personalizado en variantes duplicadas.
- Pagos manuales rechazan órdenes pagadas/canceladas/reembolsadas/POS y sobrepago; COD no finaliza stock al cobrar antes de `PREPARING`.
- Devoluciones parciales acumuladas validadas con movimientos `RETURN`; cancelar tras salida definitiva repone solo lo pendiente.
- Crédito de entrega bloqueado en órdenes cerradas, revocación bloqueada tras entrega y limpieza de metadatos; permisos de manager para autorizar/revocar.
- Checkout polling expone `partial` y la UI muestra “Pago parcial”.
- UI WhatsApp permite editar precio unitario; pagos adicionales ocultos en POS/pagadas; controles de crédito/devolución según rol/estado.
- Filtros de caja/exportación validados con Zod (`cash.schema.ts`), incluyendo moneda ISO 4217; resumen agrupado por moneda y KPI de saldo pendiente (`Payment PENDING` del período).
- Autorización y revocación de crédito de entrega registradas en `AuditLog` (`CREDIT_DELIVERY_AUTHORIZE`/`CREDIT_DELIVERY_REVOKE`) con actor, tenant y orden.
- Eliminado `backend/prisma/migrations_old/` con SQL legacy y renombrado el fixture de test que contenía el literal `Sale`.

### Pendiente

- [ ] Validación visual en navegador del frontend actualizado (Drawer de órdenes, POS, edición de precios WhatsApp, Caja/CSV y badge parcial); la imagen Docker del frontend fue reconstruida y el smoke HTTP/proxy/bundle pasó, falta la revisión visual manual.
- [ ] Sandbox real de Libélula/Mercado Pago (QR/link, webhook pagado, factura nativa) y FactElec/ARCA con credenciales reales; los caminos felices quedan cubiertos por pruebas con mock/fetch.
- [ ] Confirmación manual del usuario de los checks manuales pendientes.
