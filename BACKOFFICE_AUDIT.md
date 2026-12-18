# Relevamiento Backoffice / Dashboard multitenant

**Alcance:** inspección estática de `backend/src/app/api/**` y `frontend/src`, servicios, hooks, router, formularios, tablas, layout y `frontend/DESIGN.md`.

**Cobertura backend:** 81 archivos de rutas y 106 métodos HTTP exportados.

**Naturaleza del relevamiento:** evidencias obtenidas del código fuente. No incluye ejecución de flujos en navegador ni pruebas funcionales que escriban en la base de datos.

---

## 1. Resumen ejecutivo

El backend ya cubre gran parte de la operación: catálogo, variantes, stock, sucursales, pedidos, ventas, pagos, facturación, clientes, descuentos, importación, reportes, notificaciones y auditoría. Sin embargo, el Backoffice no aprovecha toda esa cobertura y presenta cuatro problemas dominantes:

1. **Riesgos de seguridad y consistencia que deben resolverse antes de ampliar UI:** pedidos administrativos sin RBAC, precedencia insegura de `X-Tenant-ID`, rol `SUPER_ADMIN` con alcance global excesivo, webhooks no verificados y exposición de datos internos.
2. **Capacidades huérfanas relevantes:** gestión completa de sucursales, detalle de venta, conversión de pedidos WhatsApp a venta, visor de auditoría, edición completa de usuarios/descuentos y alta del primer administrador de un tenant.
3. **Defectos funcionales ya visibles:** refresh token leído con la forma incorrecta, variantes de descuentos con `405`, venta manual inviable para administradores sin sucursal, detalle de pedido desactualizado y contratos de venta/PDF incorrectos.
4. **Sistema visual fragmentado:** no se usa TanStack Table, React Hook Form/Zod solo aparece en login, hay 22 tablas HTML crudas, modales sin accesibilidad y estados de carga/error/vacío inconsistentes.

**Patrones que conviene conservar y extender:** conciliación de pagos, configuración de pagos/facturación, métricas del editor de storefront y el patrón portal/scroll-lock del drawer de carrito.

---

## 2. Mapa completo de endpoints vs. pantallas

| Dominio | Endpoints backend disponibles | Cobertura frontend actual |
|---|---|---|
| **Auth** | `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/tenants` | Login conectado. Refresh tiene bug de envelope. Logout server-side y registro tenant+admin no tienen UI. |
| **Configuración tenant** | `GET/PUT /api/tenants/billing-config`, `GET/PUT /api/tenants/payment-config`, `GET/PUT /api/tenants/:id/config`, `GET /api/tenant/:slug/config`, `GET /api/tenant/resolve` | `/dashboard/settings` cubre identidad, pagos y facturación. Navegación con permiso incorrecto. |
| **Storefront** | `GET /api/storefront/:slug`, `POST /api/storefront/:slug/metrics`, `GET/PUT /api/storefront/admin`, `POST /api/storefront/admin/publish`, `GET /api/storefront/admin/history`, `POST /api/storefront/admin/history/:revision/restore`, `GET /api/storefront/admin/metrics` | `/dashboard/storefront`: edición, preview, publicación, historial, restore y métricas. Restore no sincroniza el contenido local. |
| **Usuarios y roles** | `GET/POST /api/users`, `GET/PUT/DELETE /api/users/:id` | `/users`: crear, activar/desactivar y borrado lógico. Falta edición completa de nombre, email, rol y sucursal; filtro por sucursal sin usar. |
| **Plataforma** | `GET /api/platform/stats`, `GET/POST /api/platform/tenants`, `GET/PUT/DELETE /api/platform/tenants/:id` | `/platform` y `/platform/tenants`: métricas y CRUD. Alta de tenant sin onboarding de su primer administrador. |
| **Países** | `GET /api/countries`, `GET /api/countries/:slug` | Usados en registro/configuración y marketplace. No requieren ABM en esta fase. |
| **Productos y variantes** | `GET/POST /api/products`, `GET/PUT/DELETE /api/products/:id`, `POST /api/products/:id/variants`, `PUT/DELETE /api/variants/:id` | `/products`: crear/editar/eliminar productos y variantes, exportar CSV. No hay detalle administrativo ni edición de `baseAttributes`. |
| **Sucursales** | `GET/POST /api/branches`, `GET/PUT/DELETE /api/branches/:id` | Solo selectores. No existe pantalla de gestión de sucursales, aunque hooks y servicios están implementados. |
| **Stock** | `POST /api/stock/adjust`, `POST /api/stock/transfer`, `PATCH /api/stock/transfer/:movementId/receive`, `PATCH /api/stock/transfer/:movementId/cancel`, `GET /api/stock/transfers/pending`, `GET /api/stock/branch/:branchId`, `GET /api/stock/product/:productId`, `GET /api/stock/history/:variantId` | `/stock`: ajuste, transferencia, recepción/cancelación e historial. Stock por producto existe pero no se consume. Acciones de transferencia bloqueadas para ADMIN sin sucursal propia. |
| **Carrito / checkout** | `POST /api/carts`, `GET /api/carts/:id`, `POST /api/carts/:id/items`, `PATCH/DELETE /api/carts/:id/items/:itemId`, `PATCH /api/carts/:id/branch`, `POST /api/checkout`, `GET /api/checkout/:orderId` | Flujo público cubierto. No necesita Backoffice. |
| **Pedidos WhatsApp legacy** | `GET/POST /api/whatsapp/orders`, `PUT /api/whatsapp/orders/:id/status`, `POST /api/whatsapp/orders/:id/convert-to-sale` | Lista y cambio de estado. Falta creación manual y conversión real a `Sale` desde frontend. |
| **Pedidos** | `POST/GET /api/orders`, `GET /api/orders/:id`, `PATCH /api/orders/:id/status`, `POST /api/orders/:id/confirm`, `POST /api/orders/:id/billing/retry`, `POST /api/orders/:id/sync-payment` | `/orders` y `/orders/:id`: contacto, confirmación, cancelación, cierre, pago y factura. Detalle con invalidación incompleta y acciones sin pending/error. |
| **Ventas** | `GET/POST /api/sales`, `GET /api/sales/:id` | `/sales` lista/exporta e imprime; `/sales/new` crea venta manual. `GET /sales/:id` no tiene servicio ni pantalla; el router conserva TODO. |
| **Pagos / conciliación / webhooks** | `GET /api/payments/reconciliation`, `GET /api/payments/reconciliation/export`, `GET/POST /api/webhooks/payments/:gateway` | `/payments`: rango, paginación y CSV. Es una de las mejores referencias de UX. Webhooks no requieren UI. |
| **Clientes** | `GET /api/customers`, `GET /api/customers/:id`, `GET /api/customers/:id/orders` | `/customers` y `/customers/:id`: búsqueda, detalle e historial. No existe CRUD en backend ni estaba previsto. Paginación real desperdiciada. |
| **Descuentos** | `GET/POST /api/discounts`, `GET/PUT/DELETE /api/discounts/:id` | `/discounts`: crear, activar/desactivar y eliminar. Falta edición completa, filtro activo y selección por variante funcional. |
| **Importar / exportar** | `POST /api/import/products`, `POST /api/import/stock`, `GET /api/export/products`, `GET /api/export/sales` | `/import`: carga CSV y resumen; exportaciones desde productos/ventas. Falta staging, confirmación, errores e invalidación de caches. |
| **Reportes** | `GET /api/reports/sales`, `GET /api/reports/products`, `GET /api/reports/inventory`, `GET /api/reports/branches` | `/reports`: gráficos, tablas y PDF. Hay errores de alcance temporal, precio histórico y feedback de exportación. |
| **Notificaciones** | `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all` | `/notifications` y bell. Falta paginación y uso del contador total; filtros de pedidos sin productores reales. |
| **Auditoría** | `GET /api/audit` con filtros y paginación | Sin servicio frontend, página o enlace. Estaba explícitamente diferido, no accidental. |
| **Catálogo público / marketplace** | `GET /api/catalog/products`, `GET /api/catalog/products/:id`, `GET /api/catalog/branches`, `GET /api/marketplace/products`, `GET /api/marketplace/tenants` | Marketplace y storefront públicos cubiertos. No requieren dashboard. |

### Observación sobre categorías

No hay un CRUD de categorías de productos. Actualmente las categorías del storefront se derivan de facetas de `baseAttributes`. Esto es una decisión deliberada, no un endpoint faltante. El problema real es que **la UI de productos no permite editar esos atributos manualmente**.

---

## 3. Endpoints huérfanos o capacidades parcialmente expuestas

| Capacidad | Estado | Evidencia / impacto |
|---|---|---|
| **CRUD completo de sucursales** | **Huérfano, prioridad alta** | `services/branches.api.ts` y `hooks/useBranches.ts` implementan operaciones, pero solo se consume el listado en selectores. No hay ruta `/branches`. |
| **Detalle de venta `GET /sales/:id`** | **Huérfano funcional** | No hay `getSaleById` en `sales.api.ts`; `router.tsx` contiene TODO para `/sales/:id`. |
| **Conversión `WhatsappOrder → Sale`** | **Huérfano crítico de negocio** | No existe llamada a `/convert-to-sale`. La lista cambia el estado a `completed`, sin crear venta ni descontar stock. |
| **Creación manual de pedido WhatsApp** | **Huérfano** | `POST /api/whatsapp/orders` no tiene llamada frontend. |
| **Visor de auditoría `GET /api/audit`** | **Diferido deliberadamente** | Backend, filtros y paginación existen; no hay pantalla. Documentado en `development-plan.md`. |
| **Stock por producto** | **Capacidad sin consumir** | `fetchStockByProduct` y `useStockByProduct` existen, pero ninguna vista los invoca. |
| **Detalle administrativo de producto** | **Wrapper sin consumir** | `GET /products/:id` tiene wrapper sin pantalla. La lista ya incluye variantes, por lo que no es bloqueante. |
| **Edición completa de usuarios** | **Parcialmente expuesta** | PUT solo se usa para `active`; no se editan nombre, email, rol o sucursal. `useUser` queda sin uso. |
| **Filtro de usuarios por sucursal** | **Sin UI** | Servicio y hook aceptan `branchId`, pero `UsersPage` no lo envía. |
| **Edición completa de descuentos** | **Parcialmente expuesta** | PUT solo modifica `active`; no hay editor de alcance, valor o fechas, ni filtro por estado. |
| **Registro tenant + primer admin** | **Huérfano de onboarding** | `POST /api/auth/tenants` implementa la operación atómica, pero no hay signup ni se usa desde plataforma. |
| **Revocación server-side de sesión** | **Huérfano** | `POST /api/auth/logout` no se llama desde el frontend. |
| **Historial filtrado por sucursal** | **Sin UI** | `StockHistoryModal` no envía `branchId`; muestra historial global de la variante. |
| **Exportación de ventas por fechas** | **Capacidad sin UI** | `exportSalesCsv` acepta `from`/`to`, pero se invoca siempre sin parámetros. |

**No clasificados como huérfanos:** confirmar pedido, reintentar factura, sincronizar pago, crear/editar/borrar productos y variantes, gestión de plataforma, import/export, conciliación, lectura de clientes y publicación/restauración del storefront. Todos tienen alguna cobertura UI actual.

---

## 4. Defectos funcionales confirmados en frontend y contratos

### Prioridad crítica / alta

| Problema | Evidencia y consecuencia |
|---|---|
| **Refresh token leído con forma incorrecta** | `frontend/src/services/api.ts` hace `axios.post('/auth/refresh')` y lee `data.accessToken`; backend devuelve `{ success, data: { accessToken } }`. El refresh guarda `undefined` como JWT. |
| **Logout no revoca refresh** | `Topbar.tsx` solo ejecuta logout local. Además, `LoginPage.tsx` registra la respuesta completa con tokens en consola. |
| **Descuentos por variante rotos** | `variants.api.ts` solicita `GET /products/:id/variants`, pero el backend solo exporta `POST`. El modal oculta el error y no permite elegir variante. |
| **Venta manual falla para administradores sin sucursal** | `CreateSalePage` no permite seleccionar sucursal y solo envía `branchId` si el usuario ya tiene una. Backend exige sucursal. |
| **Venta manual sin validación operativa** | Permite cantidades inválidas, no consulta stock, incluye productos inactivos, no permite editar cantidades y no muestra errores del POST. |
| **Detalle de pedido queda obsoleto** | `useUpdateOrderStatus` invalida solo `['orders']`; `useConfirmOrder` no invalida `['order', tenantId, orderId]`. El detalle conserva estado y acciones anteriores. |
| **Completar pedido no garantiza venta** | `PATCH /orders/:id/status` permite `confirmed → completed`, pero `POST /orders/:id/confirm` es el que crea venta y movimientos. El estado puede cerrarse sin efectos comerciales. |
| **Contrato de venta incorrecto** | `types/sales.ts` declara `status`, `subtotal`, `discount`, `paymentMethod` y `items[].name`, que el backend no devuelve. La tabla muestra estado vacío y el PDF imprime nombres `undefined`. |
| **CORS omite PATCH** | `backend/src/middleware.ts` solo anuncia `GET,POST,PUT,DELETE,OPTIONS`; afecta pedidos, transferencias, carrito y notificaciones en origen cruzado. |
| **Configuración invisible para ADMIN** | El link usa permiso `tenants`, mientras backend y roles operativos usan `settings`. Un ADMIN puede acceder manualmente, pero no ve la opción. |

### Otros defectos relevantes

- **Restaurar borrador del storefront:** `StorefrontEditorPage` inicializa contenido una sola vez; el refetch posterior al restore no actualiza el estado local. Guardar puede sobrescribir la restauración.
- **Eliminación de productos:** el modal promete eliminar producto y variantes, pero Prisma tiene `ON DELETE RESTRICT`; un producto con variantes no se elimina. El error no se muestra.
- **Transferencias para ADMIN:** los botones recibir/cancelar se evalúan contra `user.branchId`, normalmente vacío para ADMIN, aunque el backend sí lo permite.
- **Reportes:**
  - La fecha final se interpreta a las 00:00 UTC, excluyendo casi todo el día seleccionado.
  - Ingresos por producto se calculan con el precio actual de variante, no con `SaleItem.price`.
  - El filtro de fechas solo afecta ventas, no productos, inventario ni sucursales.
  - La exportación PDF puede dejar `exporting` bloqueado ante errores.
- **Notificaciones:** solo se crean alertas `LOW_STOCK`; los filtros de pedidos no tienen productores reales.
- **Importación:** no invalida productos, stock, transferencias, historial ni reportes; no muestra errores HTTP.
- **Paginación desperdiciada:**
  - Clientes queda limitado a los primeros 50 y se descarta `meta`.
  - Notificaciones queda limitado a 100; el badge se calcula con la primera página, no con el contador real.
- **Plataforma:** “Tenants recientes” se ordena por nombre, no por recencia; el modelo `Tenant` no tiene `createdAt`.
- **Onboarding:** `/platform/tenants` crea el tenant sin primer usuario y no ofrece un flujo posterior para crearlo.
- **Ruta RBAC:** `ProtectedRoute` solo valida autenticación. Ocultar enlaces en sidebar no impide entrar manualmente a páginas no autorizadas.
- **React Query:** la app crea un cliente nuevo en `App.tsx` en lugar de usar `app/queryClient.ts`.
- **Optimistic stock:** `useSales` actualiza claves `['stock', branchId]`, mientras las queries reales usan `['stock', 'branch', branchId]`.

**Botones sin acción:** no se encontró evidencia confirmada de un botón visible del Backoffice completamente desconectado. El problema predominante es que muchos sí ejecutan acciones, pero **sin pending, error, confirmación o actualización del estado**.

---

## 5. Riesgos transversales de seguridad y aislamiento

Estos puntos condicionan el roadmap y deberían preceder a nuevas funcionalidades.

### P0 — Exposición y control de acceso

1. **Administración de pedidos sin JWT/RBAC**
   - `GET /api/orders`
   - `GET /api/orders/:id`
   - `PATCH /api/orders/:id/status`
   - `POST /api/orders/:id/confirm`

   Usan únicamente `resolveTenantContext`, que acepta un `X-Tenant-ID` activo. Permiten consultar clientes, cambiar estados y confirmar ventas sin identidad autenticada.

2. **Header de tenant con precedencia sobre JWT**
   - `resolveTenantContext` valida primero `X-Tenant-ID`, aunque exista un JWT de otro tenant.
   - Un caller autenticado puede cambiar el contexto de tenant enviando otro ID activo.

3. **`SUPER_ADMIN` de tenant obtiene alcance global**
   - El onboarding de `POST /api/auth/tenants` crea el administrador con rol `SUPER_ADMIN`.
   - Las rutas `/api/platform/**` validan solo ese rol, sin exigir una cuenta de plataforma sin tenant.
   - Esto permite consultar/modificar/eliminar otros tenants.

4. **Escalación de roles**
   - Un `ADMIN` puede crear o actualizar usuarios a `SUPER_ADMIN`; no hay restricción en schemas ni servicio.
   - Combinado con el punto anterior, habilita escalamiento cross-tenant.

### P0 — Datos y efectos comerciales

5. **Webhooks `LIBELULA` y `CUCU` sin verificación de autenticidad**
   - Buscan la orden por `transaction_id` y ejecutan `processPaidOrder`.
   - No se observa firma, secreto compartido ni consulta fresca al gateway.
   - Mercado Pago sí tiene validación de firma/estado.

6. **Ventas exponen hash de contraseña del usuario**
   - `getSales` y `GET /sales/:id` usan `include: { user: true }`, devolviendo todos los campos escalares del usuario, incluido `password`.
   - Debe reemplazarse por selección pública explícita.

### P1 — Otros riesgos confirmados

- Usuarios desactivados pueden autenticarse porque login/refresh no verifican `user.active`.
- Login con email duplicado en varios tenants usa `findFirst({ email })`, sin discriminador de tenant.
- `createUser`/`updateUser` no validan que `branchId` pertenezca al tenant.
- Rutas de sucursales usan permiso `dashboard`, por lo que un `SELLER` puede crear/editar/desactivar sucursales.
- Catálogo y marketplace devuelven variantes completas, incluyendo `cost`, `codigoProductoSin` y `taxMetadata`.
- El detalle de venta no aplica la misma restricción de sucursal que el listado.
- `POST /api/whatsapp/orders` exige JWT, pero no el permiso `whatsapp_orders` aplicado a rutas adyacentes.

---

## 6. Auditoría de usabilidad y estética

### Métricas verificadas

| Aspecto | Situación actual |
|---|---|
| **TanStack Table** | Instalado, pero **0 usos de `useReactTable`/`flexRender`**. |
| **Tablas** | **22 `<table>` crudas** en features. |
| **Overflow responsive** | Solo **4** tienen contenedor explícito. |
| **React Hook Form + Zod** | Solo login; los demás formularios usan estado local, `FormData` o editores manuales. |
| **Modales** | 11 overlays sin semántica de diálogo, focus trap, Escape, foco inicial/restauración o scroll lock consistente. |
| **Feedback** | No existe sistema común de toast/live region. Muchas fallas se muestran como cero, vacío o ausencia de datos. |
| **Métricas tabulares** | `tabular-nums` prácticamente solo se usa en métricas de storefront. |
| **Iconografía** | Se usa Lucide, pero sin estandarizar el `strokeWidth={1.75}` definido por diseño. |

### Pantallas más costosas para operación diaria

1. **`/sales/new`**
   - Selects largos, sin búsqueda ni stock.
   - No se puede editar cantidad del carrito.
   - Sin sucursal para admin, errores ni comprobante final claro.
   - Requiere rediseño funcional, no solo visual.

2. **`/orders` y `/orders/:id`**
   - Estado obsoleto después de acciones.
   - Muchas acciones por fila, sin pending ni confirmaciones.
   - Sin filtros por estado, fecha, cliente o sucursal.

3. **`/stock`**
   - Advertencias que no siempre bloquean el submit.
   - Tablas anchas, sin búsqueda ni filtros.
   - ADMIN no puede recibir/cancelar aunque backend lo permite.

4. **`/products`**
   - Todo el catálogo y variantes se renderiza simultáneamente.
   - Sin búsqueda, filtro activo, orden o paginación.
   - Cuatro modales con validación y accesibilidad débiles.
   - Errores de mutación invisibles.

5. **`/import`**
   - Seleccionar archivo dispara mutaciones inmediatas.
   - No hay preview, mapeo, confirmación ni revisión de deltas.
   - Alto riesgo de duplicar ajustes de stock.

### Consistencia respecto a `frontend/DESIGN.md`

- Predominan `gray`, `rounded-xl` y sombras en lugar del sistema **border-led `zinc`** propuesto.
- Gutters y paddings se duplican entre layout y páginas.
- Botones negros, azules y colores pastel carecen de una jerarquía común.
- Números, monedas y cantidades no comparten alineación ni formato tabular.
- Tablas operativas no tienen patrón responsive, prioridad de columnas o sticky headers.
- Recharts existe, pero mezcla unidades y moneda en un mismo eje, con etiquetas congestionadas y tooltips sin formato monetario.
- El dashboard manual no usa Recharts para sus gráficos de barras.

### Lo que sí está mejor resuelto

- **Conciliación de pagos:** errores específicos, pending, paginación y overflow. Es la mejor referencia operativa.
- **Editor de storefront:** layout restringido, métricas tabulares y controles claros.
- **Configuración de pagos/facturación:** feedback inline de pending/error/éxito.
- **Drawer de carrito:** portal, motion y scroll lock útiles como referencia, aunque un modal administrativo debe añadir focus trapping.

---

## 7. Roadmap priorizado para MVP operativo

### Fase 0 — Bloqueantes de seguridad y contrato

**Objetivo:** que las nuevas pantallas no se construyan sobre permisos o datos incorrectos.

1. Exigir JWT + RBAC en listado/detalle/status/confirmación de pedidos.
2. Separar resolución pública por header del contexto autenticado; nunca permitir que el header reemplace el tenant del JWT.
3. Redefinir `SUPER_ADMIN` como rol de plataforma y evitar escalación desde `ADMIN`.
4. Seleccionar campos seguros en ventas y endpoints públicos; no devolver password, costos ni metadatos internos.
5. Verificar autenticidad y estado real en webhooks `LIBELULA`/`CUCU`.
6. Corregir CORS para `PATCH`.
7. Impedir completar pedidos sin pasar por el flujo de confirmación/venta idempotente.
8. Corregir refresh/logout y validar usuarios/tenants activos en auth.

**Criterio de salida:** permisos probados cross-tenant, sin datos sensibles y con una única forma válida de cerrar pedidos.

---

### Fase A — Fundaciones del Backoffice y sistema de diseño

**Objetivo:** eliminar inconsistencias sin reescribir todas las pantallas.

1. Usar el `QueryClient` configurado.
2. Crear primitivas compartidas:
   - Page header, Button, Badge, Card.
   - Alert/EmptyState/Skeleton.
   - Toast con live region.
   - Dialog/Drawer accesible con portal, foco, Escape y scroll lock.
   - Confirmación destructiva común.
3. Crear `DataTable` con TanStack:
   - Loading, error y empty.
   - Overflow/sticky header.
   - Alineación numérica/tabular.
   - Column priority responsive.
4. Normalizar tokens: `border-zinc-200`, gutters, headings, botones y Lucide `1.75`.
5. Rehacer navegación mobile: 4–5 destinos principales + drawer “Más”, preservando exclusiones por rol.
6. Implementar route guards reales por permiso.

**Criterio de salida:** conciliación y una tabla operativa piloto migradas sin regresiones; diálogos navegables con teclado.

---

### Fase B — Flujo completo Pedidos → Ventas → Pagos

#### B1. Pedidos

- Invalidar correctamente detalle y listas tras cada mutación.
- Pending/error/success por acción.
- Confirmar cancelación y cierre.
- Filtros por estado, sucursal, fecha y cliente.
- Menú de acciones para evitar filas saturadas.

#### B2. Venta manual

- Selector de sucursal obligatorio.
- Productos activos, stock visible y cantidades validadas.
- Búsqueda por nombre/SKU y posibilidad de escanear código.
- Carrito editable y errores visibles.
- Estado final con comprobante y acción de impresión.
- Corregir DTO de venta y nombres del PDF.
- Incorporar `/sales/:id` usando el endpoint existente.

#### B3. Pagos y facturación

- Mantener reintento de factura y sync ya existentes.
- Enlazar pedidos desde conciliación.
- Estado consistente entre pago, venta, stock y factura.
- Mostrar confirmación clara de operaciones parcialmente exitosas.

#### B4. WhatsApp legacy

- Implementar `convert-to-sale` real.
- Evitar que “Completar” sea solamente un cambio cosmético de estado.
- Definir si se conserva o retira la creación manual de pedidos.

**Criterio de salida:** cada pedido cerrado genera una sola venta y un solo efecto de stock; pago, factura y vista quedan sincronizados.

---

### Fase C — Catálogo, sucursales e inventario

1. Tabla de productos con búsqueda, activo, orden y expansión de variantes.
2. Editor único de producto/variantes con formularios conectados y errores.
3. Editor de `baseAttributes` para habilitar categorías del storefront.
4. Resolver reglas de borrado según referencias, mostrando errores útiles.
5. Vista de stock por producto y sucursal.
6. Nueva página de sucursales usando el CRUD ya disponible.
7. Recibir/cancelar transferencias según rol y sucursal efectiva.
8. Filtros de stock por SKU/producto y validación de ajustes/recepción.

**Criterio de salida:** un admin puede operar catálogo, atributos, sucursales y transferencias sin depender de CSV ni de un `branchId` personal.

---

### Fase D — Usuarios, clientes, descuentos y notificaciones

1. Edición completa de usuarios con rol/sucursal y filtros.
2. Validar sucursales del mismo tenant y requisitos para vender.
3. Editor completo de descuentos y filtro activo.
4. Exponer `GET /products/:id/variants` o usar el listado ya incluido en productos.
5. Paginación real en clientes y notificaciones.
6. Badge de notificaciones desde el contador total.
7. Productores reales de notificaciones de pedidos o retiro de filtros ficticios.

**Criterio de salida:** los ABMs existentes tienen cobertura completa, sin acciones truncadas.

---

### Fase E — Configuración, onboarding y auditoría

1. Corregir permiso del enlace de configuración.
2. Agregar alta guiada de tenant + primer administrador usando `POST /api/auth/tenants`, o un flujo equivalente desde plataforma.
3. Sincronizar restore del storefront con el contenido local.
4. Añadir dirty state y advertencia de cambios sin guardar.
5. Implementar visor de auditoría con filtros y paginación si pasa a ser requisito operativo.
6. Añadir timestamps reales para “Tenants recientes”.

**Criterio de salida:** un tenant nuevo puede quedar operativo sin intervención manual en base de datos.

---

### Fase F — Importación y reportes confiables

1. Asistente de importación:
   - Archivo → preview → validación → confirmación → resultados.
   - Template descargable.
   - Revisión explícita de deltas de stock.
   - Invalidación completa y errores descargables.
2. Unificar alcance temporal de todos los reportes.
3. Calcular ingresos históricos con `SaleItem.price`.
4. Incluir todo el día final en el filtro.
5. Formatear moneda, separar ejes cuando las escalas difieran y limitar etiquetas.
6. Hacer exportación PDF a prueba de errores.

**Criterio de salida:** importar no produce efectos invisibles y los reportes no cambian cuando se edita el precio actual de una variante.

---

## 8. Decisiones de producto recomendadas antes de Fase B/C

1. **Venta POS:** decidir si necesita cliente, método de pago y descuentos. El modelo actual no los soporta; no conviene simularlos en UI.
2. **Rol de plataforma:** mantener `SUPER_ADMIN` exclusivamente para operadores globales y usar `ADMIN` como dueño del tenant.
3. **Clientes:** conservar búsqueda/detalle/historial antes de construir un CRM completo. No hay CRUD backend ni requisito previo.
4. **Categorías:** completar primero la edición de atributos; una taxonomía dedicada sería un proyecto separado.
5. **Auditoría:** está diferida en el plan anterior. Incorporarla por utilidad operativa, no solo porque el endpoint exista.
6. **Migración visual:** no reescribir todo el dashboard de una vez. Conciliación y storefront deben convertirse en referencias, no en excepciones.

### Orden recomendado final

**Seguridad/contratos → fundaciones compartidas → pedidos/ventas/pagos → catálogo/stock → ABMs y notificaciones → configuración/onboarding/auditoría → importación/reportes.**

---

## 9. Fuera de alcance / limitaciones deliberadas

- **UI de auditoría:** diferida explícitamente en `development-plan.md`.
- **Detalle de venta:** marcado como TODO opcional en `router.tsx`, aunque el endpoint existe.
- **CRUD de clientes:** el backend solo expone búsqueda, detalle e historial; no es un faltante accidental.
- **Taxonomía de categorías:** el modelo actual usa facetas de atributos del producto.
- **Carga gestionada de imágenes:** productos y storefront aceptan URLs; storage/CDN está fuera de alcance.
- **Separación `WhatsappOrder` / `Order`:** convivencia deliberada; la conversión faltante sí es un hueco funcional.
- **Código demo sin ruta:** `features/sales/SalesPage.tsx` contiene datos hardcodeados y no está importado por el router.
