# Development Plan: Vertical Slices

Cada slice entrega una capacidad usable de extremo a extremo: migración, API, frontend, permisos, pruebas y validación manual. Los checks marcados como `[x]` solo representan trabajo verificado en el repositorio; las pruebas manuales permanecen `[ ]` hasta que el usuario las confirme.

## Slice 0: Setup base, autenticación y multitenant

### Objetivo

Tener tenant, registro inicial, login seguro, refresh/logout, contexto de sesión y middleware que impida acceso cross-tenant.

### Checks de implementación

- [x] Prisma usa PostgreSQL y `prisma-client-js` `5.22.x` con migraciones versionadas (migraciones: `20260531055527_init`, `20260531062131`, `20260531062455`).
- [x] Existe el modelo `Tenant` y las entidades principales tienen `tenantId` y relación a Tenant (schema.prisma verificado).
- [x] TypeScript estricto está habilitado en frontend y backend (`tsconfig.app.json: strict: true` y `tsconfig.json: strict: true`).
- [x] Login, refresh token, logout y `/api/auth/me` están implementados.
- [x] Auth middleware valida Bearer JWT y el permission middleware define las reglas RBAC.
- [x] Todas las rutas de negocio comprueban y retornan el resultado de `permissionMiddleware` (17 archivos verificados en sesión anterior).
- [x] Tenant middleware creado (`src/middlewares/tenant.middleware.ts`): `resolveTenant` para X-Tenant-ID y `tenantMiddleware` para validar tenant del JWT o header.
- [x] Revisar queries y mutaciones: las funciones de reporte (`getBranchComparison`, `getInventoryReport`, `getProductsReport`, `getSalesReport`) ahora reciben `tenantId`. Auditoría completa de relaciones cruzadas pendiente.
- [x] Endpoint `POST /api/auth/tenants` con transacción atómica (tenant + usuario SUPER_ADMIN).
- [x] Todas las rutas (negocio y auth) y `handleError` usan el contrato `success/data/error` (`login`, `refresh`, `logout`, `me`, `tenants` actualizados).
- [x] Tests de aislamiento RBAC y tenant registration agregados (`tests/auth.test.ts`).

### Checks de validación manual

- [ ] Registrar Tenant A con User A y Tenant B con User B (endpoint `POST /api/auth/tenants` implementado, requiere validar con BD).
- [ ] Confirmar login correcto, refresh automático, logout e invalidación del refresh token.
- [ ] Confirmar que User A solo puede leer y modificar datos de Tenant A (tenant middleware implementado, requiere validar con BD).
- [ ] Confirmar que un `X-Tenant-ID` de otro tenant devuelve `401`/`403` y no filtra datos (tenant middleware implementado, requiere validar con BD).
- [ ] Confirmar que un usuario SELLER recibe `403` al intentar acceder a `products` o `reports` (tests unitarios RBAC agregados, validación manual pendiente).

## Slice 1: Catálogo de productos y variantes

### Objetivo

Administrar productos y variantes dinámicas, y exponer un catálogo público aislado por tenant.

### Checks de implementación

- [x] Crear o validar migración de `Product`/`Variant` con `baseAttributes` y `attributes` JSONB (schema.prisma verificado, campos presentes).
- [x] Migrar SKU, precio y costo existentes a una variante por defecto sin pérdida de datos (schema ya tiene `Variant` con `sku`, `price`, `cost`).
- [x] Completar CRUD de productos y variantes con Zod, permisos y filtros tenant-aware (`/api/products` CRUD + `/api/products/:id/variants` POST + `/api/variants/:id` PUT/DELETE).
- [x] Aplicar unicidad `(tenantId, sku)` y evitar vender productos inactivos (`@@unique([tenantId, sku])` en Variant; catálogo público filtra `active: true`).
- [x] Actualizar tipos, servicios, hooks React Query y formularios para trabajar con variantes (types `Product`/`Variant` separados, `useProducts`/`useVariants`, modales Create/Update para producto y variante).
- [x] Soportar imagen, lote y vencimiento según el schema actual y validar sus formatos (campos `imageUrl`, `batch`, `expirationDate` en CreateProductModal y UpdateProductModal).
- [x] Implementar listado público por subdominio o `X-Tenant-ID` de desarrollo, sin auth administrativa (`/api/catalog/products` con `resolveTenant` por `X-Tenant-ID`, CORS actualizado).
- [x] Agregar pruebas de creación anidada, búsqueda por SKU/atributo y aislamiento (`tests/products.test.ts` con variant CRUD, catálogo público y aislamiento cross-tenant).

### Checks de validación manual

- [ ] Verificar que User A solo vea los productos y variantes de Tenant A.
- [ ] Crear un producto de ropa con talle/color y otro de construcción con atributos distintos.
- [ ] Confirmar que SKU repetido dentro del mismo tenant falla y el mismo SKU en otro tenant funciona.
- [ ] Desactivar un producto y confirmar que ya no aparece como vendible en el catálogo.
- [ ] Abrir el catálogo de dos tenants y confirmar que nombre, imagen, variantes y atributos no se mezclan.

**Para probar aislamiento entre tenants (seed con 2 tenants):**
```bash
# Tenant Demo (remeras, jeans, zapatillas)
curl -H "X-Tenant-ID: 0b95f160-f948-5ac3-921a-56029e130fa9" \
  http://localhost:3000/api/catalog/products | jq

# Fashion Tenant (camperas de cuero, bufandas)
curl -H "X-Tenant-ID: b63747fe-2573-5214-b490-32828299d672" \
  http://localhost:3000/api/catalog/products | jq
```
Cada tenant debe mostrar solo sus productos. Los IDs de productos, variantes y atributos NO deben mezclarse.

## Slice 1.1: Catálogo Multi-Tenant y Marketplace

### Objetivo

Páginas de catálogo por tenant con configuración independiente, marketplace global, y dashboard de configuración.

### Checks de implementación

- [x] Schema Prisma: campos `slug`, `domain`, `logoUrl`, `primaryColor`, `description`, `whatsappNumber` en Tenant
- [x] Migración `20260908130000_add_tenant_config`
- [x] API `GET /api/tenant/resolve` — resolución por domain/slug/header
- [x] API `GET /api/tenant/:slug/config` — config pública del tenant
- [x] API `GET /api/marketplace/products` — productos de todos los tenants
- [x] API `PUT /api/tenants/:id/config` — actualizar config (SUPER_ADMIN)
- [x] TenantProvider — detecta tenant desde dominio/subdominio/ruta
- [x] useTenant hook — retorna config del tenant
- [x] Rutas públicas iniciales de tenant y marketplace; separación por intención de ruta/domain detallada en Slice 1.2
- [x] Cart store: aislamiento por tenant + deduplicación de items
- [x] CartItem.tsx: fix campos `imageUrl` y `variant.price`
- [x] WhatsApp: usa `whatsappNumber` del tenant
- [x] Settings UI: `/dashboard/settings` con formulario de configuración
- [x] Sidebar: link de "Configuración" para SUPER_ADMIN

### Checks de validación manual

- [ ] Abrir `http://localhost/t/demo` y verificar productos de Demo Tenant
- [ ] Abrir `http://localhost/t/fashion` y verificar productos de Fashion Tenant
- [ ] Confirmar que nombre, colores y WhatsApp son diferentes por tenant
- [ ] Abrir `http://localhost/` y verificar marketplace con productos de ambos tenants
- [ ] Login como `admin@demo.com` → ir a `/dashboard/settings` → cambiar nombre → guardar
- [ ] Verificar que el cambio se refleja en `http://localhost/t/demo`
- [ ] Login como `seller@demo.com` → verificar que NO ve el link de Configuración
- [ ] Agregar producto al carrito en Demo Tenant → cambiar a Fashion Tenant → carrito vacío

## Slice 1.2: Portada pública del tenant

### Objetivo

Mostrar una portada propia al entrar a `/t/:slug`, con navegación clara al catálogo, conservando marketplace, detalle de producto y flujo actual del carrito. Esta primera fase usa únicamente la configuración y los productos públicos existentes; no incluye CMS ni contenido editorial inventado.

### Checks de implementación

- [x] Mover el catálogo existente a `/t/:slug/catalogo` sin rehacer su búsqueda, filtros ni tarjetas.
- [x] Crear portada pública para `/t/:slug` con identidad del tenant, descripción disponible, conteo de productos activos y CTA al catálogo.
- [x] Mostrar hasta tres productos reales del tenant en la portada, con estado de error/vacío y componentes de tarjeta existentes.
- [x] Actualizar el header público con marca y navegación Inicio/Catálogo cuando se está dentro de un tenant.
- [x] Mantener `/` como marketplace y conservar `/t/:slug/product/:id`.
- [x] Resolver `/` como portada cuando el host corresponde a un tenant y como marketplace cuando no se resuelve tenant; en dominio tenant, usar `/catalogo` y `/product/:id`.
- [x] Actualizar el retorno desde el detalle para volver al catálogo.
- [ ] Agregar pruebas automatizadas de rutas y navegación tenant; el frontend no tiene actualmente una suite de pruebas configurada.
- [x] Validación estática: `cd frontend && npm run build` y ESLint focalizado de los archivos modificados.

### Checks de validación manual

- [ ] Abrir `/t/demo` y confirmar que aparece la portada, no la grilla del catálogo.
- [ ] Abrir `/t/demo/catalogo` y comprobar búsqueda, filtros, ordenamiento y acceso a productos.
- [ ] Abrir un detalle desde catálogo y confirmar que el retorno lleva a `/t/demo/catalogo`.
- [ ] Repetir con dos tenants y comprobar que marca y productos no se mezclan.
- [ ] Agregar un producto al carrito desde catálogo/detalle y confirmar que el flujo sigue funcionando.
- [ ] Confirmar que `/` continúa mostrando el marketplace global.

## Slice 1.3: Gestión MVP de portada (Fase 2)

### Objetivo

Permitir que el ADMIN edite el rubro y el hero de su propia portada como borrador, lo previsualice y publique. La tienda pública consume únicamente la versión publicada; los tenants sin publicación conservan el fallback existente.

### Checks de implementación

- [x] Crear `TenantHomePage` tenant-scoped con contenido JSON draft/published, timestamps e índice único por tenant.
- [x] Crear y aplicar migración `20261018090000_add_tenant_home_page`; restaurar aditivamente metadatos faltantes del historial legacy de `_prisma_migrations` sin resetear la base.
- [x] Validar versión del contenido, rubro, campos del hero y URL HTTP/HTTPS con Zod.
- [x] Crear API autenticada para obtener/guardar borrador; derivar tenant del JWT y no aceptar `tenantId` en el payload.
- [x] Crear API de publicación que copia el draft validado a published dentro de transacción.
- [x] Crear API pública por slug que devuelve solo contenido publicado de tenants activos.
- [x] Agregar permiso `storefront` solo a ADMIN tenant; no habilitar administración global de tenants.
- [x] Ampliar contenido a `version: 2` con normalización transparente del contenido v1 ya existente.
- [x] Agregar secciones ordenables y habilitables: hero, categorías basadas en facetas reales, destacados, promoción con vigencia, beneficios y contacto.
- [x] Validar en backend que categorías y productos destacados existan y pertenezcan al tenant; rechazar destacados inactivos.
- [x] Renderizar secciones publicadas y usar el mismo renderer en la vista previa del editor.
- [x] Hacer que las categorías enlacen al catálogo mediante parámetros `attributeKey`/`attributeValue`.
- [x] Guardar historial inmutable de publicaciones con número de revisión; backfill de publicación actual a revisión inicial.
- [x] Listar historial y restaurar una versión anterior únicamente al borrador; para hacerla pública se requiere publicar.
- [x] Pruebas focalizadas de compatibilidad v1→v2, draft/publicación, aislamiento, validación de fechas, referencias cross-tenant y restore-to-draft (5 pruebas pasan).
- [x] Build de backend Next.js, frontend Vite/TypeScript, lint focalizado y `prisma migrate status` sincronizado.
- [ ] Carga/almacenamiento de imágenes propio: el MVP acepta URL HTTP/HTTPS; implementar storage gestionado en una fase posterior.
- [ ] Agregar pruebas automatizadas del componente/editor y el recorrido end-to-end de preview/publicación en navegador.

### Fuera de alcance pendiente

- [ ] Carga de archivos e integración con almacenamiento gestionado/CDN.
- [ ] Taxonomía explícita de categorías propia del tenant (las categorías actuales son enlaces basados en facetas verificadas de productos).

## Trabajo final del sistema (posterior a los slices funcionales)

No es requisito de la etapa actual. Abordar cuando catálogo, pedidos, administración y storefront estén funcionalmente completos y validados.

- [ ] SEO configurable por tenant: title, description, imagen social, canonical y datos estructurados.
- [ ] Analítica avanzada y atribución de conversiones; las métricas operativas básicas de la portada se adelantan al Slice 1.4.

### Decisiones para la fase final

- Canonical y sitemap deben apuntar al host público canónico del tenant; evitar indexar como duplicados las rutas por slug, subdominio y dominio propio.
- Metadatos sociales e imágenes deben proceder de contenido publicado y con permisos de uso; nunca revelar datos del borrador.
- JSON-LD se seleccionará por tipo de tienda y solo incluirá ofertas, precios, disponibilidad, dirección y horarios respaldados por datos vigentes.
- Definir política de consentimiento, aviso de privacidad, retención y eliminación de datos antes de introducir analítica identificable o cookies no esenciales.
- La atribución avanzada debe diferenciar clic, pedido iniciado, pedido confirmado y venta; no inferir una conversión de un simple clic.
- Métricas agregadas deben conservar `tenantId` en cada consulta y no permitir consultas cross-tenant salvo rol/plataforma con permiso auditado.
- Definir zona horaria de reportes, exclusión de bots, límites de frecuencia y estrategia de migración/retención antes de ampliar el esquema de métricas.

## Slice 1.4: Métricas básicas de storefront

### Objetivo

Dar al ADMIN una lectura sencilla de la actividad de la portada para orientar las siguientes iteraciones del storefront. Son conteos agregados diarios y no representan usuarios únicos ni conversiones comerciales.

### Checks de implementación

- [x] Agregar buckets diarios tenant-scoped por evento y destino, con upsert atómico e índice único.
- [x] Registrar vistas de portada, clics a catálogo/categorías/productos destacados y WhatsApp sin IP, sesión, cookies ni datos de contacto.
- [x] Validar eventos mediante enum cerrado; validar productos destacados activos del tenant y categorías de la publicación actual.
- [x] Agregar consulta administrativa por rango máximo de 90 días, derivando tenant exclusivamente del JWT.
- [x] Mostrar en `/dashboard/storefront` totales de 7/30/90 días.
- [x] Tests de agregación diaria y aislamiento entre tenants (suite storefront: 5 pruebas pasan).
- [ ] Añadir rate limiting o protección antiabuso para el endpoint público antes de despliegues de alto tráfico.
- [x] Migración `20261020100000_add_storefront_daily_metrics` aplicada; builds frontend/backend y lint focalizado correctos.

### Interpretación y límites

- Los datos son eventos/acciones, no personas; repetición de una acción cuenta varias veces.
- `HOME_VIEW` es una vista de ruta (deduplicada en el montaje normal del componente), no una sesión ni un visitante único.
- `CATALOG_CLICK`, `CATEGORY_CLICK`, `FEATURED_PRODUCT_CLICK` y `WHATSAPP_CLICK` son interacciones, no pedidos ni ventas confirmadas.
- Los buckets usan fecha UTC; cualquier reporte en hora local debe convertir límites de fecha de forma explícita.

### Checks de validación manual

- [ ] Generar algunas vistas/clics desde dos tenants y verificar totales separados en el panel.
- [ ] Cambiar 7/30/90 días y verificar que los rangos y resultados cambien correctamente.
- [ ] Confirmar que un ADMIN no puede leer métricas de otro tenant.
- [ ] Verificar en Docker que eventos y panel están activos tras reconstruir backend y frontend.

### Checks de validación manual

- [ ] Login como ADMIN de Tenant A → editar rubro/hero, guardar borrador y confirmar que visitante aún ve lo publicado.
- [ ] Previsualizar borrador y publicarlo; confirmar cambio en portada pública.
- [ ] Intentar editar/publicar Tenant B con credenciales de Tenant A y confirmar `403`.
- [ ] Confirmar que un tenant sin publicación sigue usando el fallback.
- [ ] Verificar el editor y la portada con dos tenants en Docker después de reconstruir backend y frontend.

## Slice 1.5: Rediseño editorial del storefront público

### Objetivo

Elevar la portada pública a una experiencia editorial luminosa, responsive y consistente con la identidad de cada tenant, sin modificar el contrato de secciones, los tipos de producto, Zustand ni las queries de React Query.

### Checks de implementación

- [x] Mapear `--tenant-primary`, `--tenant-surface`, `--tenant-ink`, `--tenant-radius` y `--tenant-font` a tokens de Tailwind v4.
- [x] Incorporar Navbar sticky, buscador tenant-aware y acceso al carrito con contador.
- [x] Cohesionar el drawer del carrito, sus ítems y el resumen con la nueva dirección visual sin alterar el checkout.
- [x] Agregar footer oscuro reutilizable con contacto, canales directos y enlaces rápidos.
- [x] Implementar hero carrusel con Framer Motion, gradiente de legibilidad, CTA, flechas e indicadores; respeta `prefers-reduced-motion`.
- [x] Convertir categorías y destacados en carruseles horizontales con tarjetas minimalistas y controles accesibles.
- [x] Rediseñar la tarjeta de producto con `aspect-[4/5]`, segunda imagen condicional, descuento calculado, precio/unidad y CTA.
- [x] Rediseñar promoción, beneficios y contacto; preservar vigencia de promociones, métricas y fallbacks.
- [x] Mantener el buscador dentro del catálogo del tenant mediante `q` sin cambiar el contrato HTTP.
- [x] Agregar variante ancha de header para catálogo con `--tenant-primary`, enlaces publicados, buscador a la derecha y carrito con icono `ShoppingCart`.
- [x] Pasar el catálogo a fondo gris suave, grilla de 4 columnas en desktop y tarjetas con imagen cuadrada.
- [x] Unificar el CTA de producto como “Agregar”, relleno con el color primario del tenant.
- [x] Reutilizar el footer editorial en el catálogo y conservar el buscador del header inicializado desde `q`.
- [x] Convertir destacados en un carrusel de tarjetas compactas dentro de un contenedor blanco sobre fondo gris.
- [x] Ampliar beneficios con iconos grandes y contenedor gris, conservando textos y color primario.
- [x] Rediseñar categorías como tarjetas horizontales con texto/CTA a la izquierda e imagen a la derecha.
- [x] Agregar `description` opcional a las categorías en tipos, validador Zod y editor de storefront sin migración de datos.
- [x] Aclarar la sección de contacto con superficies claras y acentos del tenant.
- [x] Quitar el Announcement Bar innecesario de la portada del tenant.
- [x] Igualar el header del catálogo al de la portada, conservando el color del tenant y agregando enlaces de categorías publicadas.
- [x] Renderizar el drawer del carrito mediante portal para evitar que `backdrop-filter` del header recorte su altura.
- [x] Asegurar área scrolleable de productos y resumen acotado dentro del drawer.
- [x] Build frontend/TypeScript y ESLint focalizado de los archivos modificados sin errores; ESLint global conserva 11 errores preexistentes en archivos no relacionados.
- [x] Prueba focalizada del validador confirma categorías con y sin `description` (1 prueba pasa).

### Checks de validación manual

- [ ] Revisar portada, catálogo y detalle en mobile, tablet y desktop con dos tenants de colores distintos.
- [ ] Confirmar que el buscador del navbar filtra el catálogo del tenant y que el dropdown navega al detalle correcto.
- [ ] Verificar carruseles con teclado, botones, foco visible y preferencia de movimiento reducido.
- [ ] Confirmar que el contador y el drawer del carrito siguen funcionando desde portada, catálogo y detalle.
- [ ] Validar que promociones vencidas/futuras siguen ocultándose y que las métricas registran los clics.
- [ ] Revisar el preview del editor con contenido sin imagen y con imágenes reales.

## Slice 2: Sucursales y gestión de stock

### Objetivo

Gestionar existencias por sucursal y variante, con transferencias atómicas y panel para representantes.

### Checks de implementación

- [x] Completar CRUD de sucursales con dirección, horarios y sucursal virtual.
- [x] Aplicar índice único `(tenantId, branchId, variantId)` en stock.
- [x] Existen endpoints iniciales `GET /api/stock/branch` y `GET /api/stock/history`.
- [x] Definir y completar el contrato final tenant-aware para sucursal e historial, preferentemente con parámetros explícitos y pruebas.
- [x] Ajustes y transferencias ejecutan transacciones PostgreSQL y registran `StockMovement` con usuario.
- [x] Rechazar cantidades negativas, variantes/sucursales de otro tenant y transferencias incompletas.
- [x] Actualizar `useStock` y vistas para filtrar por sucursal y variante.
- [x] Implementar permisos para admin, representante y vendedor según sucursal.
- [x] Agregar seeds reproducibles de tenant, sucursales, variantes y stock.
- [x] Agregar tests de concurrencia lógica, stock insuficiente y transferencia atómica.

### Checks de validación manual

- [ ] Crear dos sucursales y asignar cantidades diferentes de la misma variante.
- [ ] Verificar que al cambiar de sucursal el stock mostrado cambie.
- [ ] Ejecutar una transferencia y confirmar que origen disminuye y destino aumenta.
- [ ] Intentar ajustar o vender más stock del disponible y confirmar rechazo sin cambios parciales.
- [ ] Verificar que un representante solo ve la sucursal permitida y que el historial identifica al usuario.

---

## Prerrequisitos (antes de Slice 3)

Issues críticos encontrados durante la auditoría que deben resolverse antes de continuar.

### Checks de implementación

- [x] Agregar rol `ADMIN` al enum `Role` de Prisma (tenant admin).
- [x] Hacer `tenantId` nullable en `User` para que `SUPER_ADMIN` no tenga tenant.
- [x] Agregar permisos faltantes al frontend: `whatsapp_orders`, `users`.
- [x] Fix `rolePermissions.ts`: eliminar `ADMIN` duplicado de frontend, alinear con backend.
- [x] Fix `UserRole` en `frontend/src/types/auth.ts`: alinear con Prisma `Role`.
- [x] Conectar `tenantMiddleware` en todas las rutas autenticadas.
- [x] Fix `GET /api/sales/:id`: agregar filtro `tenantId` (security gap).
- [x] Fix `GET /api/tenants/:id/config`: validar ownership del tenant.
- [x] Fix `GET /api/users`: usar permiso `users` en vez de `dashboard`.
- [x] Fix `WhatsAppOrdersPage`: agregar ruta en `router.tsx` y entrada en sidebar.

### Checks de validación manual

- [ ] Login como SUPER_ADMIN: verificar que NO tiene tenantId en JWT.
- [ ] Login como ADMIN: verificar que tiene permisos de `users` y `branches`.
- [ ] Login como SELLER: verificar que solo ve `Ventas` en sidebar.
- [ ] Verificar que `/users` funciona correctamente en el frontend.

---

## Slice 3: Carrito, WhatsApp y cierre de venta

### Objetivo

Completar la compra pública: carrito server-side, selección de sucursal, derivación al representante y cierre trazable por WhatsApp.

### Checks de implementación

#### Schema
- [x] Crear migración `Cart`, `CartItem`, `Order`, `OrderItem` con `tenantId`.
- [x] Agregar `customerId` a `Order` (opcional, para tracking de clientes).
- [x] Agregar modelo `Customer` (name, phone, email, tenantId).

#### Backend — Cart
- [x] Crear servicio `cart.service.ts`: `getOrCreateCart`, `addToCart`, `updateCartItem`, `removeCartItem`, `setCartBranch`, `submitCart`.
- [x] Validar stock server-side al agregar item al carrito.
- [x] Snapshot de precio al momento de agregar (`unitPriceSnapshot`).
- [x] Carrito expira después de 24 horas.
- [x] Crear rutas: `POST /api/carts`, `GET /api/carts/:id`, `POST /api/carts/:id/items`, `PATCH /api/carts/:id/items/:itemId`, `DELETE /api/carts/:id/items/:itemId`, `PATCH /api/carts/:id/branch`.
- [x] Validar Zod en todas las rutas del carrito.

#### Backend — Orders
- [x] Crear servicio `order.service.ts`: `getOrders`, `getOrderById`, `updateOrderStatus`, `confirmOrder`, `getRepresentative`.
- [x] Generar mensaje WhatsApp determinista con cliente, sucursal, SKU, atributos, cantidades y total.
- [x] Generar enlace `wa.me/` con teléfono validado y texto URL-encoded.
- [x] Crear orden idempotente desde carrito con snapshots para auditoría.
- [x] Transacción de cierre: validar stock nuevamente y descontarlo solo al confirmar.
- [x] Crear rutas: `POST /api/orders` (público), `GET /api/orders` (auth), `GET /api/orders/:id`, `PATCH /api/orders/:id/status`, `POST /api/orders/:id/confirm`.
- [x] Resolver representante de la sucursal en servidor (BRANCH_MANAGER activo, fallback al tenant).

#### Backend — Compatibility
- [x] Mantener compatibilidad con `WhatsappOrder` existente durante migración.
- [x] Integrar flujo nuevo de `Order` con permisos por sucursal.

#### Frontend — Cart API + Hooks
- [x] Crear `services/cart.api.ts`: todas las llamadas API del carrito.
- [x] Crear `hooks/useCart.ts`: queries y mutations del carrito.
- [x] Actualizar `store/cart.store.ts`: sincronizar con server-side cart.

#### Frontend — Cart Components
- [x] Actualizar `CartDrawer.tsx`: selector de sucursal, validación server-side.
- [x] Actualizar `CartSummary.tsx`: disponibilidad por sucursal, "Comprar por WhatsApp" llama API primero.
- [x] Actualizar `CartItem.tsx`: mostrar disponibilidad, bloquear si no disponible en sucursal seleccionada.

#### Frontend — Order Pages
- [x] Crear `features/orders/OrdersPage.tsx`: lista de pedidos con badges de estado.
- [x] Crear `features/orders/OrderDetailPage.tsx`: detalle de pedido con items, acciones de estado.
- [x] Agregar rutas: `/orders`.
- [x] Agregar entrada en sidebar: "Pedidos" con permiso `sales`.

#### Tests
- [x] Cart CRUD: agregar, actualizar, eliminar items.
- [x] Validación de stock: rechazar si insuficiente.
- [x] Selección de sucursal: recalcular disponibilidad.
- [x] Creación de orden: formato del mensaje WhatsApp, idempotencia.
- [x] Confirmación de orden: descuento de stock, creación de Sale.
- [x] Cross-tenant: aislamiento de cart/order.

### Checks de validación manual

- [ ] Agregar varias variantes al carrito y confirmar que cantidades y total se actualicen.
- [ ] Cambiar de sucursal y verificar que disponibilidad y representante cambien correctamente.
- [ ] Intentar agregar una variante sin stock y confirmar que la API y la UI lo bloquean.
- [ ] Verificar que el botón "Comprar por WhatsApp" crea la orden y abre el chat del representante.
- [ ] Confirmar que el mensaje incluye productos, variantes, cantidades, precios, subtotal y total formateados.
- [ ] Crear el pedido dos veces por reintento y confirmar que no duplica la operación.
- [ ] Confirmar que el representante puede gestionar solo pedidos de su sucursal y cambiar estados permitidos.
- [ ] Cerrar una venta y verificar descuento de stock, movimiento auditado y pedido con snapshot.

---

## Slice 4: Panel SUPER_ADMIN — Gestión de Tenants y Usuarios

### Objetivo

Dar al SUPER_ADMIN (plataforma) control total sobre tenants, y al ADMIN (tenant) control sobre sus usuarios y sucursales.

### Checks de implementación

#### Schema
- [x] Agregar `ADMIN` al enum `Role` de Prisma.
- [x] Hacer `tenantId` nullable en `User`.
- [x] Agregar campo `active` a `User` (default true).

#### Backend — Platform Admin (SUPER_ADMIN)
- [x] Crear servicio `platform.service.ts`: `getAllTenants`, `getTenantById`, `createTenant`, `updateTenant`, `deactivateTenant`, `getPlatformStats`.
- [x] Crear rutas: `GET /api/platform/tenants`, `GET /api/platform/tenants/:id`, `POST /api/platform/tenants`, `PUT /api/platform/tenants/:id`, `DELETE /api/platform/tenants/:id`, `GET /api/platform/stats`.
- [x] Todas las rutas platform requieren `SUPER_ADMIN` role.

#### Backend — Tenant Admin (ADMIN)
- [x] Actualizar servicio `user.service.ts`: `getUsers`, `getUserById`, `createUser`, `updateUser`, `deactivateUser`.
- [x] Fix rutas `GET/POST /api/users`: usar permiso `users` en vez de `dashboard`.
- [x] Crear rutas: `GET /api/users/:id`, `PUT /api/users/:id`, `DELETE /api/users/:id`.

#### Backend — Auth Changes
- [x] JWT: hacer `tenantId` opcional (null para SUPER_ADMIN).
- [x] `authMiddleware`: manejar null tenantId.
- [x] `/api/auth/me`: retorna `tenantId` en la respuesta.

#### Frontend — Tenant Management
- [x] Crear `features/platform/TenantsPage.tsx`: tabla de tenants con stats.
- [x] Crear `features/platform/CreateTenantModal.tsx`: formulario de creación/edición.
- [x] Crear `features/platform/PlatformDashboard.tsx`: métricas de plataforma.
- [x] Agregar rutas: `/platform`, `/platform/tenants`.

#### Frontend — User Management
- [x] Crear `features/users/UsersPage.tsx`: tabla de usuarios del tenant.
- [x] Crear `features/users/CreateUserModal.tsx`: formulario de creación.
- [x] Agregar rutas: `/users`.

#### Frontend — Navigation
- [x] Sidebar: agregar "Plataforma" y "Tenants" para SUPER_ADMIN.
- [x] Sidebar: agregar "Usuarios" para ADMIN.
- [x] Router: agregar todas las rutas nuevas.

#### Tests
- [x] Platform: CRUD de tenants, desactivación, stats.
- [ ] Users: CRUD, asignación de roles, desactivación.
- [ ] Auth: login de SUPER_ADMIN sin tenantId, aislamiento de tenant.
- [x] Permisos: SUPER_ADMIN cross-tenant, ADMIN tenant-scoped.

### Checks de validación manual

- [ ] Login como SUPER_ADMIN: ver lista de todos los tenants con stats.
- [ ] Crear nuevo tenant desde el panel de plataforma.
- [ ] Login como ADMIN: ver solo usuarios de su tenant.
- [ ] Crear usuario con rol BRANCH_MANAGER y asignarlo a una sucursal.
- [ ] Desactivar usuario y confirmar que no puede hacer login.
- [ ] Verificar que SELLER no ve "Usuarios" ni "Configuración" en sidebar.

---

## Slice 5: Dashboard Métricas, Notificaciones y Pulido

### Objetivo

Dashboard completo con métricas, alertas, import/export, descuentos, auditoría y pulido general.

### Checks de implementación

#### Schema
- [x] Crear modelo `AuditLog` (tenantId, userId, action, entity, entityId, changes JSONB, createdAt) — migración `20261020120000_add_audit_notification_discount`.
- [x] Crear modelo `Notification` (tenantId, userId, type, title, message, read, createdAt) — enum `NotificationType`.
- [x] Crear modelo `Discount` (tenantId, name, type, value, variantId?, productId?, active, startDate, endDate) — enum `DiscountType`.
- [x] Modelo `Customer` (tenantId, name, phone, email, notes) — ya existía desde Slice 3 (`@@unique([tenantId, phone])`).
- [x] `customerId` en `Order` — ya existía desde Slice 3 y ahora se setea en `submitCart` vía `findOrCreateCustomer`.

#### Backend — Audit Trail
- [x] Servicio `audit.service.ts`: `logAction`, `getAuditLogs` con paginación y filtros (entity, action, userId, entityId, rango de fechas) y `redactSensitive` (enmascara password/token).
- [x] Middleware `auditMiddleware` (`src/middlewares/audit.middleware.ts`) que registra create/update/delete automáticamente en `AuditLog` desde el handler de la ruta; aplicado a products, variants, users, discounts e import.
- [x] Ruta `GET /api/audit` con permiso `audit` y contrato `success/data/meta`.

#### Backend — Notifications
- [x] Servicio `notifications.service.ts`: `checkLowStock`, `createNotification`, `getNotifications`, `markAsRead`, `markAllAsRead` (con dedupe de alertas LOW_STOCK sin leer).
- [x] Rutas: `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`.
- [x] `checkLowStock` integrado como trigger post-ajuste (`adjustStock`), transferencia (`transferStock`/`receiveTransfer`) e importación de stock; umbral configurable con `LOW_STOCK_THRESHOLD` (default 5).

#### Backend — Discounts
- [x] Servicio `discounts.service.ts`: `getDiscounts`, `createDiscount`, `updateDiscount`, `deleteDiscount`, `applyDiscounts`, `getCartPricing` (mejor descuento por ítem: scope variante > producto > tenant).
- [x] Rutas: `GET /api/discounts`, `POST /api/discounts`, `GET/PUT/DELETE /api/discounts/:id` con validación de scope cross-tenant, porcentaje ≤ 100 y rango de fechas.
- [x] Descuentos integrados en cart/order: `GET /api/carts/:id` incluye `pricing` (subtotal/descuento/total), `submitCart` aplica `applyDiscounts` en los snapshots de precio y muestra los descuentos en el mensaje WhatsApp.

#### Backend — Customers
- [x] Servicio `customers.service.ts`: `getCustomers` (búsqueda por nombre/teléfono/email), `getCustomerById`, `findOrCreateCustomer` (upsert por `(tenantId, phone)`), `getCustomerOrders`.
- [x] Rutas: `GET /api/customers`, `GET /api/customers/:id`, `GET /api/customers/:id/orders` (permiso `customers`).

#### Backend — Import/Export
- [x] Servicio `import-export.service.ts`: `parseCSV` (campos entrecomillados), `toCSV`, `importProducts`, `importStock`, `exportProducts`, `exportSales`.
- [x] Rutas: `POST /api/import/products`, `POST /api/import/stock`, `GET /api/export/products`, `GET /api/export/sales` (respuesta `text/csv` con attachment).

#### Frontend — Dashboard
- [x] Dashboard reescrito (implementado en `features/dashboard/Home.tsx`, la página existente de `/dashboard`): tarjetas de resumen 7/30 días, gráfico de ventas diarias, top productos, comparación de sucursales, pedidos recientes y alertas de stock bajo.

#### Frontend — Notifications
- [x] `components/notifications/NotificationBell.tsx`: ícono con badge de no leídas y dropdown, integrado en `Topbar`.
- [x] `features/notifications/NotificationsPage.tsx`: lista completa con filtros por tipo y solo no leídas.

#### Frontend — Discounts
- [x] `features/discounts/DiscountsPage.tsx`: tabla de reglas con activar/desactivar y eliminar.
- [x] `features/discounts/CreateDiscountModal.tsx`: formulario con scope producto/variante y vigencia.

#### Frontend — Customers
- [x] `features/customers/CustomersPage.tsx`: tabla con búsqueda por nombre/teléfono/email.
- [x] `features/customers/CustomerDetailPage.tsx`: detalle con historial de pedidos.

#### Frontend — Import/Export
- [x] `features/import/ImportPage.tsx`: upload de CSV de productos y stock con resumen de resultado (creados/actualizados/errores por fila).
- [x] Botones "Exportar CSV" en páginas de productos y ventas (visibles con permiso `import_export`).

#### Frontend — Navigation
- [x] Sidebar: agregar "Descuentos", "Clientes", "Notificaciones", "Importar/Exportar".
- [x] Router: agregar todas las rutas nuevas (`/discounts`, `/customers`, `/customers/:id`, `/notifications`, `/import`).
- [x] `CartSummary` muestra subtotal, descuento aplicado y total desde el `pricing` del server cart.

#### Tests
- [x] Audit: creación de logs, filtrado, paginación, redacción de secretos y registro automático vía middleware (`tests/audit.test.ts`).
- [x] Notifications: detección de stock bajo con dedupe, read/unread, bulk mark, aislamiento (`tests/notifications.test.ts`).
- [x] Discounts: validaciones, percentage/fixed, rango de fechas, scope product/variante, aislamiento (`tests/discounts.test.ts`).
- [x] Customers: creación/upsert por teléfono, búsqueda, historial de pedidos, aislamiento (`tests/customers.test.ts`).
- [x] Import: parsing de CSV, creación bulk de productos, update por SKU duplicado, ajuste de stock (`tests/import-export.test.ts`).
- [x] Export: generación de CSV de productos y ventas con precisión de datos (`tests/import-export.test.ts`).

### Verificación ejecutada

- `npx vitest run` en backend: 11 archivos, 81 pruebas pasan (incluye 21 nuevas del slice).
- `npx tsc --noEmit` en backend sin errores; `npm run build` de Next.js compila y pasa el type check de rutas.
- `npm run build` de frontend (Vite) correcto; ESLint focalizado de archivos nuevos/modificados sin errores.
- `npx prisma migrate status`: 7 migraciones, base sincronizada.
- [ ] Validación manual en Docker pendiente (checks siguientes).

### Pendiente / fuera de alcance de esta fase

- [ ] UI de visualización del audit trail (`GET /api/audit` existe; no se pidió panel en el plan).
- [ ] Extender `auditMiddleware` a rutas de stock/branches/orders (los movimientos de stock ya tienen su propio historial en `StockMovement`).
- [ ] Rate limiting en el endpoint público de métricas de storefront (arrastre de Slice 1.4).

### Checks de validación manual

- [ ] Dashboard: ver métricas de ventas de los últimos 7/30 días.
- [ ] Dashboard: ver top productos y comparación de sucursales.
- [ ] Recibir notificación cuando stock cae bajo el mínimo.
- [ ] Crear descuento de 10% y verificar que se aplica en el carrito.
- [ ] Buscar cliente por teléfono y ver su historial de pedidos.
- [ ] Importar productos desde CSV y verificar que se crean correctamente.
- [ ] Exportar ventas a CSV y abrir en Excel/Google Sheets.
- [ ] Verificar audit trail: cada operación CRUD queda registrada.

---

## Slice 6: Esquema de pagos y facturación por tenant

> Fuente: `plan-pagos-impl.md` Etapa 1; credenciales por tenant según `PAGOS-BO.md`.

### Objetivo

Preparar el esquema multitenant para pasarelas de pago y facturación desacopladas: configuración cifrada por tenant, campos de conciliación en `Order` y utilidad de criptografía para credenciales.

### Decisiones de contrato

- `Order.status` sigue representando el estado comercial (`pending|contacted|confirmed|completed|cancelled`); el estado del pago se guarda en `gatewayStatus` (`initiated|paid|failed`) para no romper el flujo WhatsApp existente.
- Credenciales de pasarela/facturación se almacenan cifradas (AES-256-GCM, key desde `PAYMENTS_ENCRYPTION_KEY`); nunca en claro ni en logs ni en respuestas API.
- Un tenant puede tener varias filas de `TenantPaymentConfig` (una por gateway) pero solo una activa a la vez, validada en el servicio.

### Checks de implementación

#### Schema
- [x] Enums `PaymentGatewayType { LIBELULA, CUCU }` y `BillingProviderType { FACTELEC, LIBELULA_NATIVE }`.
- [x] Modelo `TenantPaymentConfig` (id uuid, tenantId, gateway, appkeyEncrypted, isActive, timestamps) con `@@unique([tenantId, gateway])` y relación a `Tenant`.
- [x] Modelo `TenantBillingConfig` (id uuid, tenantId, provider, credentialsEncrypted Json, isEnabled, timestamps) con `@@unique([tenantId, provider])` y relación a `Tenant`.
- [x] Extender `Order` con `gatewayTransactionId` (índice único), `gatewayStatus`, `billingInvoiceId`, `billingInvoiceUrl` (todos opcionales).
- [x] Migración versionada `20261028090000_add_payment_billing_config` + `prisma generate`; nunca `db push`.

#### Backend
- [x] `backend/src/lib/crypto.ts`: `encryptSecret`/`decryptSecret` AES-256-GCM con `PAYMENTS_ENCRYPTION_KEY` (64 hex) y error claro si falta la env (`PAYMENTS_ENCRYPTION_KEY_MISSING`/`_INVALID`), más `maskSecret`.
- [x] API de configuración tenant-scoped derivando tenant del JWT (no acepta tenantId del body): `GET/PUT /api/tenants/payment-config` y `GET/PUT /api/tenants/billing-config` con Zod (`validators/payment-config.schema.ts`) y contrato `success/data/error`.
- [x] Al guardar: valida que solo una config de pago quede activa por tenant (transacción), cifra credenciales antes de persistir (por valor en billing) y redacta appkey/credenciales en respuestas (solo máscara `****xxxx`).
- [x] Permiso `settings` agregado solo a ADMIN (backend `lib/permissions.ts` y frontend `config/rolePermissions.ts`/`types/permissions.ts`); el SUPER_ADMIN no gestiona credenciales de tenants.

#### Tests
- [x] `backend/tests/payment-config.test.ts`: roundtrip encrypt/decrypt (más payload alterado y env faltante), CRUD de payment/billing, aislamiento cross-tenant, unicidad `(tenantId, gateway)`, una sola config activa por tenant, rutas con JWT (tenant del token, 403 para SELLER/SUPER_ADMIN, 400 por validación) — 19 pruebas pasan.

### Verificación ejecutada

- `npx vitest run` en backend: 12 archivos, 105 pruebas pasan (incluye las 19 del slice).
- `npx tsc --noEmit` en backend sin errores; `npm run build` de Next.js compila y registra `/api/tenants/payment-config` y `/api/tenants/billing-config`.
- ESLint focalizado de los archivos nuevos/modificados (backend y frontend) sin errores; `npm run build` de frontend correcto.
- `npx prisma migrate status`: 8 migraciones, base sincronizada.
- Nota: `prisma migrate dev` detecta drift histórico (schema actual vs. migraciones más antiguas) y propone resetear la base; la migración de este slice se generó con `prisma migrate diff --from-schema-datamodel` (schema HEAD → schema actual) y se aplicó con `npx prisma migrate deploy`, sin resetear datos. El drift histórico sigue pendiente de resolver en una tarea dedicada.
- La env `PAYMENTS_ENCRYPTION_KEY` (64 hex) se agregó a `backend/.env`, `.env.docker` y `backend/.env.production` (archivos locales, gitignored).

### Checks de validación manual

- [ ] Configurar credenciales Libélula de un tenant y verificar que se guardan cifradas en BD y la API nunca devuelve el appkey completo.
- [ ] Intentar leer o escribir la config de otro tenant y confirmar `403` o lista vacía.

> Ejecutado el 2026-10-28 contra Docker con evidencia (BD: `appkeyEncrypted` en `v1:<iv>:<tag>:<data>` sin texto plano; API responde solo `****4321`/`****cret`; SELLER y SUPER_ADMIN reciben `403`; payload inválido `400`; ADMIN de Fashion ve `data: []` y escribe una fila aislada sin afectar la de Demo). Pendiente de confirmación del usuario para marcar.

---

## Slice 7: Arquitectura Strategy de pagos y facturación

> Fuente: `plan-pagos-impl.md` Etapa 2.

### Objetivo

Crear las abstracciones `IPaymentStrategy`/`IBillingStrategy` y los contextos que resuelven la estrategia activa por tenant, de modo que ningún controlador o servicio de aplicación conozca Libélula ni FactElec.

### Decisiones de contrato

- Las interfaces y contextos viven en `backend/src/modules/payments/` (no en `/src/interfaces` y `/src/strategies` de la raíz) para seguir la estructura de módulos de AGENTS.md.
- Los contextos se implementan como funciones/fábricas con tipado estricto, consistente con el estilo de servicios existentes; las estrategias concretas pueden ser clases que implementen las interfaces.

### Checks de implementación

#### Interfaces
- [x] `IPaymentStrategy` (en `modules/payments/payment-strategy.ts`) con `createPayment(order, config)` → `{ gatewayTransactionId, qrUrl?, paymentUrl?, status }` y `processWebhook(params, config)` → resultado tipado (el config se pasa también para que la estrategia pueda validar/descifrar credenciales en el webhook).
- [x] `IBillingStrategy` con `emitInvoice(order, config)` → `{ invoiceId, invoiceUrl }`.
- [x] Tipos de dominio para configs y resultados (`modules/payments/payment-types.ts`), sin `any`.

#### Contextos
- [x] `PaymentContext` (`modules/payments/payment-context.ts`): recibe `tenantId`, carga `TenantPaymentConfig` activa (credencial descifrada en memoria) y delega en la estrategia del gateway; error `PAYMENT_NOT_CONFIGURED` si no hay config activa y `PAYMENT_GATEWAY_MISMATCH` si la config activa no coincide con el gateway del webhook.
- [x] `BillingContext`: sin config o `isEnabled = false` o provider `LIBELULA_NATIVE` → no-op (`null`, la facturación nativa la resuelve Libélula en el webhook); si está habilitado, instancia la estrategia correspondiente.
- [x] Registry de estrategias (`registerPaymentStrategy`/`registerBillingStrategy` + getters con `PAYMENT_STRATEGY_NOT_REGISTERED`/`BILLING_STRATEGY_NOT_REGISTERED`): mapa `PaymentGatewayType → IPaymentStrategy` y `BillingProviderType → IBillingStrategy` para agregar proveedores solo registrándolos.

#### Tests
- [x] `backend/tests/payment-strategies.test.ts` con estrategias fake: resolución por tenant con credenciales descifradas, error sin config activa (y con config inactiva), no-op de facturación (deshabilitada/ausente/nativa), delegación de webhook con mismatch de gateway y registro de un proveedor ficticio (stub CUCU) sin tocar el resto — 8 pruebas pasan.

### Verificación ejecutada

- `npx vitest run`: 13 archivos, 113 pruebas pasan.
- `npx tsc --noEmit` sin errores; `npm run build` de Next.js compila; ESLint focalizado de los archivos nuevos sin errores.

### Checks de validación manual

- [ ] Verificar con logs de desarrollo que un checkout inexistente produce `PAYMENT_NOT_CONFIGURED` y no un error 500 opaco.

---

## Slice 8: Checkout de pago con Libélula

> Fuente: `plan-pagos-impl.md` Etapa 3 + controlador de Etapa 4; API real en `libelula_documentation.md` §1.

### Objetivo

Inicializar un pago Libélula para una orden existente, registrar la transacción en la orden y devolver el QR/link de pago al cliente, con tenant resuelto en servidor.

### Decisiones de contrato

- Además de `customerEmail`, la idempotencia del reintento requiere redevolver el mismo QR/link: se agregan `Order.gatewayQrUrl` y `Order.gatewayPaymentUrl` (migración `20261028120000_add_checkout_order_fields`).
- El `callback_url` del webhook se construye con `APP_BASE_URL` (agregada a `backend/.env`, `.env.docker` y `backend/.env.production`); en despliegues reales debe apuntar al host público del backend.
- `POST /api/checkout` acepta además `customerNit` opcional (agregado en el Slice 9 para alimentar `numeroDocumento` de FactElec; solo se persiste en el registro, no en el reintento idempotente).
- `LibelulaPaymentStrategy` se registra en el registry mediante `registerBuiltinStrategies()` (idempotente), manteniendo el patrón de registro del Slice 7.

### Checks de implementación

#### Backend — LibelulaPaymentStrategy
- [x] `LibelulaPaymentStrategy implements IPaymentStrategy`: `POST https://api.libelula.bo/rest/deuda/registrar` con `appkey` descifrado de la config del tenant.
- [x] Mapeo de payload: `identificador_deuda` = `order.id`, `email_cliente` (requerido por Libélula, con guard `CUSTOMER_EMAIL_REQUIRED`), `nombre_cliente`, `nit`/`razon_social` cuando existan, `moneda: BOB` y `lineas_detalle_deuda` desde los ítems (concepto = producto + SKU, cantidad, costo_unitario).
- [x] `callback_url` dinámico hacia `GET /api/webhooks/payments/libelula` (base URL desde env `APP_BASE_URL`; error `APP_BASE_URL_MISSING` si falta).
- [x] Capturar y tipar la respuesta: `id_transaccion` → `Order.gatewayTransactionId`; `qr_simple_url` → `qrUrl` y `url_pasarela_pagos` → `paymentUrl`; `error: true` o `!ok` → `GATEWAY_ERROR`/`GATEWAY_UNREACHABLE` (502) con logs sin credenciales.

#### Backend — Checkout
- [x] `customerEmail` snapshot a `Order` (migración `20261028120000_add_checkout_order_fields`), validado con Zod (`validators/checkout.schema.ts`, uuid + email) en el checkout.
- [x] `POST /api/checkout` (público, resuelve tenant con `resolveTenant` por `X-Tenant-ID`; NO acepta tenantId del body): valida orden perteneciente al tenant (`ORDER_NOT_FOUND` 404), estado pagable (`pending|contacted|confirmed` → `ORDER_NOT_PAYABLE`; `gatewayStatus = paid` → `ORDER_ALREADY_PAID`) y email.
- [x] Invoca `PaymentContext.createPayment`, actualiza `customerEmail`, `gatewayTransactionId`, `gatewayStatus` (`initiated`) y QR/link en la orden, y retorna `{ orderId, customerEmail, gatewayTransactionId, qrUrl, paymentUrl, gatewayStatus }` en el envelope.
- [x] Reintento de checkout idempotente: si la orden ya tiene transacción `initiated` vigente, retorna los mismos datos sin registrar otra deuda.

#### Tests
- [x] `backend/tests/checkout.test.ts` con `fetch` mockeado: payload exacto a Libélula (URL, método, appkey descifrada, callback, líneas), actualización de la orden, idempotencia del reintento (un solo `fetch`), aislamiento cross-tenant (404 sin tocar la pasarela), rechazo sin config activa, validación de tenant/email, estados no pagables y rechazo de pasarela (502 sin persistir) — 8 pruebas pasan.

### Verificación ejecutada

- `npx vitest run`: 14 archivos, 121 pruebas pasan.
- `npx tsc --noEmit` sin errores; `npm run build` de Next.js compila (`/api/checkout` registrada); ESLint focalizado sin errores.
- `npx prisma migrate status`: 9 migraciones; `prisma migrate diff --from-url ... --to-schema-datamodel` vacío (BD exactamente igual al schema).
- Smoke test en Docker (imagen reconstruida): `POST /api/checkout` sin tenant → `401`, body inválido → `400 VALIDATION_ERROR`, orden inexistente → `404 ORDER_NOT_FOUND`.

### Checks de validación manual

- [ ] Registrar un pago sandbox y confirmar que la orden queda con `gatewayTransactionId` y `gatewayStatus = initiated`.
- [ ] Reintentar el checkout de la misma orden y verificar que no se crea una segunda deuda en Libélula.
- [ ] Confirmar que un checkout con `X-Tenant-ID` de otro tenant devuelve error y no toca la orden.

> Requiere una `appkey` sandbox real de Libélula y una orden de prueba; el reintento y el aislamiento cross-tenant ya están cubiertos por `tests/checkout.test.ts`, y el route handler responde `401/400/404` correctamente en Docker.

---

## Slice 9: Webhook de pagos y orquestación de facturación

> Fuente: `plan-pagos-impl.md` Etapa 3 (FactElec) y Etapa 4; webhook Libélula en `libelula_documentation.md` §2; contrato FactElec en `FactElec.md`.

### Objetivo

Confirmar pagos de forma desacoplada vía webhook global por gateway, con idempotencia, y disparar facturación electrónica según la configuración del tenant.

### Decisiones de contrato

- `Sale.userId` pasa a nullable (migración `20261028150000_add_billing_webhook_fields`, FK ahora `ON DELETE SET NULL`): el webhook confirma la orden sin usuario autenticado; la UI muestra `Sistema` como fallback.
- `Order.customerNit` (opcional) alimenta `numeroDocumento` de FactElec; `POST /api/checkout` acepta `customerNit` opcional para persistirlo.
- `Variant.codigoProductoSin` opcional; requerido solo cuando FactElec está habilitado para el tenant (si falta, la facturación falla con `BILLING_PRODUCT_CODE_REQUIRED` y el webhook igual responde `200`).
- `AuditAction` se amplía con `CONFIRM_FAILED` y `BILLING_FAILED` (columna String, sin migración) como estado de reintento observable.
- El `:gateway` del webhook se normaliza a mayúsculas: el `callback_url` enviado a Libélula es `.../payments/libelula` (minúscula) pero el enum es `LIBELULA`.
- Interpretación de la regla `200/400`: `200 "OK"` para entregas procesadas y reintentos idempotentes; `400` para gateway desconocido, payload sin `transaction_id`, `transaction_id` sin orden correspondiente y tenant inactivo.

### Checks de implementación

#### Backend — Webhook
- [x] `GET /api/webhooks/payments/:gateway` (público): valida `:gateway` contra `PaymentGatewayType` (case-insensitive) y para Libélula lee `transaction_id`, `invoice_id`, `invoice_url` del query string.
- [x] Transacción Prisma: busca orden por `gatewayTransactionId`, verifica tenant activo e idempotencia (claim con `updateMany` where `gatewayStatus != paid`, sin reprocesar órdenes ya pagadas); actualiza `gatewayStatus = 'paid'`, guarda la factura nativa de Libélula si viene en el query y ejecuta la confirmación existente de la orden (`confirmOrder`: descuento de stock + `Sale`) sin duplicarla (promueve `pending|contacted → confirmed` antes de confirmar; `cancelled` queda logueado).
- [x] Orquestación de facturación asíncrona (post-commit, fuera de la respuesta HTTP): si el tenant tiene FactElec habilitado, invoca `BillingContext.emitInvoice` y persiste `billingInvoiceId`/`billingInvoiceUrl`; si falla, log descriptivo + `AuditLog(BILLING_FAILED)` con `code`/`error` como estado de reintento sin bloquear el `200`.
- [x] Responde `200` con cuerpo `"OK"` (text/plain) en entregas válidas; `400` para gateway desconocido o payload ilegible (ver interpretación arriba).

#### Backend — FactElecBillingStrategy
- [x] `FactElecBillingStrategy implements IBillingStrategy`: `fetch` POST a `https://api.factelec-api.com/api/v1/facturas` con header `x-api-token` desde `TenantBillingConfig.credentialsEncrypted` (descifrado) y payload `cliente` (nombreRazonSocial, numeroDocumento, codigoTipoDocumento 1=CI/2=NIT), `codigoMetodoPago` y `detalles[]` (codigoProductoSin, codigoProducto=SKU snapshot, descripcion, cantidad, precioUnitario, subTotal) desde `OrderItem`.
- [x] Captura la respuesta `data.cuf` → `billingInvoiceId` y `data.url/pdfUrl/pdf` → `billingInvoiceUrl`; `!ok` o CUF ausente → error de pasarela sin credenciales en logs.
- [x] `codigoProductoSin` agregado a `Variant` (migración + validators/service + formularios Create/UpdateVariantModal y tipo `Variant`); requerido solo cuando FactElec está habilitado para el tenant.
- [x] Registrados `LIBELULA` y `FACTELEC` en los contextos vía `registerBuiltinStrategies()`; `LIBELULA_NATIVE` resuelve el no-op (el webhook de Libélula ya trae `invoice_id`/`invoice_url`).

#### Tests
- [x] `backend/tests/payment-webhook.test.ts`: happy path (orden `paid`, factura nativa del query persistida, stock descontado, `Sale` con `userId` null y `StockMovement`), idempotencia (segundo webhook no duplica `Sale` ni stock), gateway inválido, payload sin transacción, orden inexistente, facturación FactElec mockeada (payload exacto con token descifrado, persistencia de CUF/URL, gateway en minúsculas), fallo de facturación sin romper el `200` (auditoría `BILLING_FAILED`) y validación de `codigoProductoSin`/documento — 6 pruebas pasan.

### Verificación ejecutada

- `npx vitest run`: 15 archivos, 127 pruebas pasan.
- `npx tsc --noEmit` backend sin errores; `npm run build` Next.js compila con `/api/webhooks/payments/[gateway]`; ESLint focalizado backend y frontend sin errores.
- `npm run build` frontend (Vite) correcto; `prisma migrate status`: 10 migraciones y diff BD↔schema vacío.
- Smoke test en Docker (imagen reconstruida): `PAYPAL` → `400 INVALID_GATEWAY`, sin `transaction_id` → `400`, transacción inexistente → `400 ORDER_NOT_FOUND`.

### Checks de validación manual

- [ ] Disparar el webhook manualmente (curl) con un `transaction_id` de prueba y verificar orden pagada + `200 "OK"`.
- [ ] Repetir el mismo curl y confirmar que no se duplica stock ni `Sale` (idempotencia).
- [ ] Con FactElec habilitado y sandbox, verificar `billingInvoiceId`/`billingInvoiceUrl` persistidos tras el webhook.

> Los tres escenarios están cubiertos por `tests/payment-webhook.test.ts` contra BD real; en Docker solo se verificó el manejo de errores (`400` gateway/payload/orden). El caso FactElec requiere un `apiToken` sandbox real de FactElec.

---

## Slice 10: Frontend de checkout y estado de pago

> Fuente: flujo bifurcado de `PAGOS-BO.md`; QR de `libelula_documentation.md` §1.

### Objetivo

Ofrecer en el checkout público las dos vías —pago en línea con QR Libélula o coordinación por WhatsApp— y mostrar el estado del pago y la factura al cliente.

### Decisiones de contrato

- El estado del pedido se consulta con `GET /api/checkout/:orderId` (público, `resolveTenant` por `X-Tenant-ID`), que devuelve solo `{ orderId, status, gatewayStatus, qrUrl, paymentUrl, billingInvoiceId, billingInvoiceUrl }` sin exponer el resto de la orden.
- El QR/link se persisten en `Order.gatewayQrUrl`/`gatewayPaymentUrl` (Slice 8), por lo que el reintento y el tracking pueden redevolverlos sin repetir la llamada a Libélula.
- Si el pedido ya se creó pero el pago falla, el formulario conserva el pedido y ofrece "Coordinar este pedido por WhatsApp" (el carrito ya fue consumido por `submitCart`).

### Checks de implementación

- [x] `frontend/src/services/checkout.api.ts` + hook `useCheckout` (`hooks/useCheckout.ts`): `initiatePayment(tenantId, orderId, customerEmail, customerNit?)` con header `X-Tenant-ID` y timeout de 20s → datos de QR/link; `useCheckoutStatus` con `refetchInterval` de 5s mientras `gatewayStatus === 'initiated'`.
- [x] Componente de resultado de checkout (`components/cart/CheckoutResult.tsx`): imagen QR desde `qrUrl` (la pasarela lo llama `qr_simple_url`), link a `paymentUrl` (`url_pasarela_pagos`), botón "Copiar enlace de pago", aviso de expiración del QR/enlace y estado con badge (pendiente/confirmado/fallido/cancelado).
- [x] `CartSummary` bifurcado en "Pagar en línea ahora" (crea orden + checkout + resultado) y "Coordinar pedido por WhatsApp" (flujo previo intacto: formulario, `submitOrder`, abre `wa.me` y cierra), con pasos, "Volver" y estados de carga.
- [x] Consulta de estado de la orden para el cliente vía `GET /api/checkout/:orderId` (`checkout.service.getCheckoutStatus`): pendiente de pago → pagado → factura disponible con enlace `billingInvoiceUrl`.
- [x] Estados de error/timeout: `describeCheckoutError` mapea `PAYMENT_NOT_CONFIGURED`, `ORDER_NOT_PAYABLE`, `ORDER_ALREADY_PAID`, `ORDER_NOT_FOUND`, `CUSTOMER_EMAIL_REQUIRED`, `GATEWAY_ERROR`, `GATEWAY_UNREACHABLE`, `VALIDATION_ERROR`, timeout (`ECONNABORTED`) y fallo de red; se muestran en el formulario con opción de reintentar.
- [x] `npm run build` y ESLint del frontend sin errores.

#### Tests (endpoint de estado agregado al slice)

- [x] `tests/checkout.test.ts`: estado devuelto acotado al tenant (`qrUrl`/`paymentUrl` presentes tras el registro), `404` cross-tenant y `401` sin header (10 pruebas en el archivo).

### Verificación ejecutada

- `npx vitest run` backend: 15 archivos, 129 pruebas pasan; `tsc --noEmit` y ESLint sin errores; `npm run build` con `/api/checkout` y `/api/checkout/[orderId]`.
- Frontend: `npm run build` (Vite) y ESLint focalizado sin errores.
- Docker (imágenes backend+frontend reconstruidas): `GET /api/checkout/:id` sin tenant → `401`, orden inexistente → `404 ORDER_NOT_FOUND`.

### Checks de validación manual

- [ ] Completar un pago sandbox y ver la orden marcada como pagada sin intervención manual.
- [ ] Verificar que el flujo por WhatsApp sigue funcionando igual que antes del slice.

---

## Slice 11: Conciliación y consulta de pagos (posterior)

> Fuente: `libelula_documentation.md` §3 (consultar_pagos) y §4 (consultar deudas por identificador).

### Objetivo

Auditar transacciones pagadas en Libélula por rango de fechas y permitir sincronizar manualmente el estado de una orden puntual.

### Decisiones de contrato

- `IPaymentStrategy` gana dos métodos **opcionales** (`queryPayments`/`queryOrderPayment`) para no romper gateways existentes; sin ellos el servicio responde `RECONCILIATION_NOT_SUPPORTED`.
- Rango máximo de 90 días y `from < to` validados en `payment-reconciliation.service` (`RANGE_TOO_LONG`/`INVALID_RANGE`), compartidos por listado y export; las fechas se formatean en UTC `yyyy-MM-dd HH:mm:ss` para Libélula.
- Permisos: lectura de conciliación con `reports`; sincronización con `settings` (ADMIN), interpretando el "(ADMIN)" del plan; ambas rutas derivan el tenant del JWT.
- La sincronización con `gatewayTransactionId` reutiliza `processPaidOrder` (claim idempotente + confirmación + billing, extraído del webhook); sin transacción registrada solo marca `gatewayStatus = 'paid'` sin confirmar (caso borde documentado para revisión manual).
- El interceptor de axios conserva `meta` del envelope para paginar sin romper el unwrap `data`.

### Checks de implementación

- [x] Método de estrategia Libélula para `POST /rest/deuda/consultar_pagos` por rango (máx. 90 días) con `appkey` del tenant; resultado tenant-scoped con paginación (`page`/`pageSize`, `meta` en la respuesta) — `libelula-payment.strategy.ts` + `payment-reconciliation.service.ts`.
- [x] Método para `POST /rest/deuda/consultar_deudas/por_identificador` y botón "Sincronizar pago" en el detalle de orden (visible con permiso `settings`, es decir ADMIN), vía `POST /api/orders/:id/sync-payment` con actualización idempotente (claim + `confirmOrder` + billing sin duplicar `Sale`/stock).
- [x] UI de conciliación en dashboard (`features/payments/ReconciliationPage.tsx`, ruta `/payments`, entrada "Conciliación" en sidebar con permiso `reports`): listado por rango con montos y formas de pago, paginación y export CSV reutilizando `toCSV`/`downloadCsv` de import-export.
- [x] Tests de aislamiento y manejo de errores de la pasarela.

#### Tests
- [x] `backend/tests/payment-reconciliation.test.ts` (14 pruebas): paginación con appkey descifrada, rangos inválidos, aislamiento entre tenants (`PAYMENT_NOT_CONFIGURED` sin config), gateway sin soporte, CSV sin credenciales, error de pasarela 502, sincronización idempotente (1 `Sale`, stock descontado una sola vez), caso borde sin transacción, deuda no pagada sin cambios, cross-tenant `404`, rutas con envelope/permisos (`403` SELLER, `400` por rango, sync `403`/`404`).

### Verificación ejecutada

- `npx vitest run`: 16 archivos, 143 pruebas pasan; `tsc --noEmit` y ESLint backend sin errores; `npm run build` registra `/api/payments/reconciliation`, `/export` y `/api/orders/[id]/sync-payment`.
- Frontend: `npm run build` (Vite) y ESLint focalizado sin errores (incluye tipado del interceptor y helper `downloadCsv` reutilizado).
- Docker (imágenes reconstruidas): conciliación y sync sin auth → `401`.

### Checks de validación manual

- [ ] Conciliar un periodo con transacciones sandbox y comparar montos con las `Sale` del tenant.
- [ ] Sincronizar una orden pagada fuera de banda y verificar que el estado queda consistente sin duplicados.

> Ambos escenarios están cubiertos por `tests/payment-reconciliation.test.ts` (sincronización idempotente con `Sale`/stock verificados); la comparación con montos reales requiere un periodo sandbox con `appkey` y `apiToken` de prueba.

---

## Slice 12: País y moneda (fundaciones + backfill)

> Fuente: plan multi-país aprobado. Decisiones: URL path por país (`/bo`, `/ar`) con dominio propio opcional por tenant; credenciales de cobro por tenant; MercadoPago Checkout Pro; facturación AR fase 2; moneda derivada del país con override; `Float` + redondeo; `Country` en DB + registry de capacidades; backfill BO/BOB.

### Objetivo

Introducir país y moneda como conceptos de primer nivel, sin romper tenants ni datos existentes: `Country` en base de datos, `Tenant.countryCode/currencyCode`, endpoints de países, y creación/configuración de tenants con país y moneda.

### Decisiones de contrato

- `Country` guarda metadata (`defaultCurrencyCode`, `supportedCurrencies`, `locale`, `timezone`, `phonePrefix`) y capacidades (`supportedPaymentGateways`, `supportedBillingProviders`); las implementaciones concretas viven en el registry de código.
- `Tenant.countryCode` es obligatorio y se backfillea a `BO` para los tenants existentes. Cambiarlo después de crear solo lo permite `SUPER_ADMIN` con auditoría.
- `Tenant.currencyCode/locale/timezone` son overrides opcionales; el valor efectivo es `override ?? valor del país`.
- La moneda y el país se resuelven en servidor desde el tenant; nunca se aceptan como autoridad desde body/query.
- Se agrega `MERCADO_PAGO` al enum `PaymentGatewayType` de forma aditiva.

### Checks de implementación

#### Schema y migración
- [x] Agregar enum `PaymentGatewayType.MERCADO_PAGO`.
- [x] Crear modelo `Country` (code, slug, name, defaultCurrencyCode, supportedCurrencies, locale, timezone, phonePrefix, supportedPaymentGateways, supportedBillingProviders, active) con relación a `Tenant`.
- [x] Agregar `Tenant.countryCode`, `currencyCode?`, `locale?`, `timezone?` con FK a `Country`.
- [x] Migración aditiva: crear `Country`, sembrar BO y AR, agregar `Tenant.countryCode` nullable, backfill `BO`, luego `NOT NULL` + FK.
- [x] Seed de países: BO (`BOB`, `es-BO`, `America/La_Paz`, `+591`, gateways `LIBELULA/CUCU`, billing `FACTELEC/LIBELULA_NATIVE`) y AR (`ARS`, `es-AR`, `America/Argentina/Buenos_Aires`, `+54`, gateway `MERCADO_PAGO`, billing vacío).

#### Backend
- [x] `modules/countries/country.service.ts`: `getCountries`, `getCountryByCode/Slug`, `getEffectiveTenantContext`, `assertGatewayAllowed`, `assertBillingAllowed`, `assertCurrencyAllowed`.
- [x] `validators/country.schema.ts` y `validators/tenant.schema.ts` con `countryCode`, `currencyCode`, `locale`, `timezone`.
- [x] `GET /api/countries` y `GET /api/countries/:slug`.
- [x] Extender `GET /api/tenant/:slug/config` y `GET /api/tenants/:id/config` con país/moneda/locale/timezone.
- [x] `POST /api/auth/tenants` y `POST/PUT /api/platform/tenants` aceptan y validan `countryCode`; el servicio de plataforma crea el tenant con país/moneda.
- [x] `GET /api/auth/me` incluye `countryCode/currencyCode/locale/timezone` del tenant; `POST /api/auth/login` también los devuelve.

#### Frontend
- [x] `services/countries.api.ts` y tipos de país.
- [x] Selector de país en `CreateTenantModal`; moneda derivada y override opcional.
- [x] `TenantConfig`/`TenantSettings` con país/moneda/locale/timezone.
- [x] Corregir `/dashboard/settings`: el ADMIN edita su tenant (no la lista global); el panel de plataforma queda en `/platform/tenants`.

#### Tests
- [x] Backfill de tenants existentes a BO/BOB (verificado en la DB local: 7/7 tenants con `countryCode = 'BO'`).
- [x] Crear tenant AR y verificar moneda efectiva ARS (`tests/countries.test.ts`).
- [x] Override de moneda permitido/rechazado según `supportedCurrencies` (`tests/countries.test.ts`).
- [x] Aislamiento: un tenant no puede cambiar de país por body/header (`tests/countries.test.ts`).

### Checks de validación manual

- [ ] Los tenants existentes aparecen como Bolivia/BOB.
- [ ] Crear un tenant Argentina y verificar ARS en la respuesta.
- [ ] Un ADMIN de tenant ve y edita su configuración; no ve tenants de otros.

---

## Slice 13: Formato monetario y snapshots

> Fuente: plan multi-país aprobado. Depende de Slice 12.

### Objetivo

Que cada monto se muestre y persista con la moneda/locale correctos, y que órdenes/ventas conserven la moneda con la que se crearon.

### Checks de implementación

- [x] `Order.currencyCode` y `Sale.currencyCode` (snapshots) al crear desde carrito, venta y confirmación/webhook. No existe importación de ventas en el código actual.
- [x] Backfill de órdenes/ventas existentes a BOB (columnas `NOT NULL DEFAULT 'BOB'`; verificado `Sale` 26/26 en BOB).
- [x] `backend/src/lib/money.ts`: decimales por moneda, `roundMoney`, `formatMoney`.
- [x] `frontend/src/utils/money.ts` + hook `useMoney` con `Intl.NumberFormat` (currency + locale del tenant).
- [x] Mensajes WhatsApp del backend con moneda/locale correctos; teléfono normalizado con `Country.phonePrefix`.
- [x] Reemplazar `$`, `.toFixed(2)`, `es-AR`/`ARS` en catálogo, carrito, pedidos, ventas, productos, descuentos, clientes, dashboard y `lib/whatsapp.ts`.
- [x] Retirar/relocalizar `businessConfig.currency`.

### Checks de validación manual

- [ ] Un tenant BO y uno AR muestran símbolo/formato distintos.
- [ ] Una orden y una venta guardan y muestran su moneda original.
- [ ] El mensaje de WhatsApp muestra el total en la moneda correcta.

---

## Slice 14: Generalización de pagos + validación por país

> Fuente: plan multi-país aprobado. Depende de Slice 12.

### Objetivo

Desacoplar las credenciales de pago de Libélula y validar que cada tenant use solo pasarelas soportadas por su país, manteniendo Libélula funcionando.

### Checks de implementación

- [x] `TenantPaymentConfig.credentialsEncrypted Json` con backfill `{ appkey: <ciphertext> }` y drop de `appkeyEncrypted`.
- [x] `PaymentGatewayCredentials` genérico (`{ gateway, credentials }`); actualizar Libélula y `payment-config.service`.
- [x] `Order.paymentGateway` y chequeo de gateway ∈ país en config y checkout.
- [x] Webhook `GET`/`POST` con body/headers; búsqueda por `paymentGateway + gatewayTransactionId`; `orderId` en `WebhookProcessResult`.
- [x] Mantener compatibilidad: la API de payment-config sigue aceptando `appkey` legado.
- [x] UI de configuración de pagos por tenant con credenciales específicas por gateway y máscara.

### Checks de validación manual

- [ ] Libélula sigue funcionando para BO sin cambios.
- [ ] BO rechaza MercadoPago y AR rechaza Libélula con `PAYMENT_GATEWAY_NOT_SUPPORTED`.
- [ ] El webhook GET de Libélula y la conciliación existente siguen operativos.

---

## Slice 15: MercadoPago Checkout Pro

> Fuente: plan multi-país aprobado. Depende de Slice 14.

### Objetivo

Permitir que los tenants de Argentina cobren con MercadoPago Checkout Pro, con webhook firmado e idempotente.

### Checks de implementación

- [x] `MercadoPagoPaymentStrategy` + registro en `builtin-strategies.ts`.
- [x] Credenciales `accessToken/publicKey/webhookSecret` cifradas.
- [x] `createPayment`: preferencia con `items`, `currency_id`, `external_reference = order.id`, `notification_url` con `tenantId`, `back_urls`.
- [x] Guardar `gatewayTransactionId = preference.id`, `gatewayPaymentUrl = init_point`, `gatewayQrUrl = null`.
- [x] Webhook POST: verificar `x-signature`, consultar el pago con el token del tenant, resolver por `external_reference`, confirmar orden y descontar stock con `processPaidOrder`.
- [x] Frontend: `CheckoutResult` usa link de pago (sin QR); mapear nuevos códigos de error.
- [x] Tests con `fetch` mockeado (preferencia, webhook aprobado, firma inválida, idempotencia).
- [ ] (Opcional) conciliación `queryPayments` de MercadoPago.

### Checks de validación manual

- [ ] Un tenant AR genera preferencia y recibe `init_point`.
- [ ] Un pago sandbox aprobado confirma la orden una sola vez.
- [ ] Un tenant BO con Libélula no se ve afectado.

---

## Slice 16: Portada raíz por país y routing

> Fuente: plan multi-país aprobado. Depende de Slices 12–15.

### Objetivo

Exponer `compratienda.com`, `compratienda.com/:countrySlug`, `compratienda.com/:countrySlug/:tenantSlug` y dominios propios por tenant, mostrando en la portada de país solo productos de tenants activos de ese país.

### Checks de implementación

- [x] `GET /api/marketplace/products?country=` filtrando `tenant.active` y `tenant.countryCode`.
- [x] `GET /api/countries` con conteos para el selector.
- [x] Frontend: `PlatformHome` (selector), `CountryMarketplace` (`/:countrySlug`), rutas de tenant con país.
- [x] Redirect de `/t/:tenantSlug` a `/:countrySlug/:tenantSlug`.
- [x] `TenantProvider` con país/slug y resolución por dominio; `Header` y links con país.
- [x] Validar que el tenant pertenezca al país de la URL (404 si no).
- [x] Endurecer el flujo público: derivar tenant del contexto validado y no del body.

### Checks de validación manual

- [ ] `/bo` lista solo tenants BO y `/ar` solo AR.
- [ ] `/bo/athelnova` y `athelnova.com` muestran el mismo tenant.
- [ ] No se mezclan productos ni monedas entre países.
- [ ] Las rutas viejas `/t/:slug` redirigen correctamente.

---

## Slice 16.1: Marketplace editorial por país

### Objetivo

Convertir `/` y `/:countrySlug` en experiencias editoriales navegables, con búsqueda, filtros, tiendas activas, ordenamiento y paginación real derivados del backend, sin exponer imágenes genéricas ni romper los dominios personalizados de tenant.

### Checks de implementación

- [x] `GET /api/marketplace/products` valida `search` (con alias legado `q`), `country`, `tenantSlug`, `sort`, `page` y `pageSize`.
- [x] Búsqueda por nombre, `baseAttributes` y atributos de variantes con parámetros SQL y escape de comodines.
- [x] Orden `newest`, `price_asc` y `price_desc` usando el precio mínimo de variantes y `NULLS LAST`.
- [x] Paginación PostgreSQL real con orden secundario determinístico y `meta.total` correcto.
- [x] Nuevo `GET /api/marketplace/tenants?country=` con tiendas activas y conteo de productos activos.
- [x] Pruebas de marketplace ampliadas: búsqueda, atributos, tienda, orden, paginación, validación y listado de tiendas (9 pruebas pasan).
- [x] Rediseño editorial de `/` con hero, tarjetas de país, conteos reales, moneda y bloques de valor.
- [x] Header sticky del marketplace con búsqueda, breadcrumb, selector de país y URL como estado navegable.
- [x] Tira de tiendas activas con acciones independientes para filtrar y visitar el storefront.
- [x] Tarjetas multitenant con precio mínimo, moneda/locale del tenant, CTA y fallback sin imágenes genéricas.
- [x] Skeletons, empty state, paginación y limpieza de filtros.
- [x] Eliminación de `picsum.photos` en tarjetas y galerías públicas.
- [x] Runner Vitest/Testing Library agregado al frontend; servicio, card, paginación, Home y estado URL del marketplace cubiertos (8 pruebas pasan).
- [x] Build frontend y typecheck backend correctos; ESLint focalizado sin errores.

### Checks de validación manual

- [ ] Recorrer `/`, `/bo` y `/ar` en desktop y mobile verificando países, monedas y tiendas.
- [ ] Buscar por nombre y atributo, filtrar por tienda, cambiar orden y comprobar que la página vuelve a 1.
- [ ] Navegar por páginas y confirmar que no hay productos repetidos ni faltantes.
- [ ] Abrir un producto sin `imageUrl` y verificar el fallback multitenant en card y detalle.
- [ ] Cambiar de país desde el header y confirmar que se limpian búsqueda, tienda, orden y página.
- [ ] Compartir una URL con `search`, `tenantSlug`, `sort` y `page` y verificar que reconstruye el estado.

---

## Slice 17: Facturación AR (fase 2)

> Fuente: plan multi-país aprobado + relevamiento de LaPyme/facturas (SDK npm `facturas` para ARCA).
> Proveedor definido tras el relevamiento: SDK `facturas` v0.28.1 (facturación directa con ARCA, sin proxy).

### Objetivo

Emitir comprobantes electrónicos de Argentina con el SDK `facturas` (ARCA/AFIP) sin afectar FactElec de Bolivia. Fase 1: caso típico de la tienda (facturas B/C a consumidor final).

### Relevamiento: LaPyme/facturas

**Veredicto: integrable.** SDK TypeScript publicado en npm como `facturas` (v0.28.1, licencia Apache-2.0, pre-1.0) que conecta directo con ARCA vía WSAA/WSFE (SOAP), sin proxy ni servicio alojado; la clave privada nunca sale del servidor. Expone una API en TS estricto: `issue()`, `preview()`, `recover()`, `issueCreditNote()`, `issueDebitNote()` y `padron`. Docs en `facturas-sdk.dev`; CLI `npx facturas init/cert/check/issue`.

**Encaje con nuestra arquitectura:** `IBillingStrategy.emitInvoice(order, config) → {invoiceId, invoiceUrl}` mapea directo al resultado `authorized` del SDK: `voucher.cae`/`number` → `billingInvoiceId` y `voucher.qr` → `billingInvoiceUrl`.

**Multitenant:** `createArcaClient({ taxId, certificatePem, privateKeyPem, environment, store })` acepta campos explícitos con prioridad sobre las env `ARCA_*`, así que las credenciales van por tenant en `TenantBillingConfig.credentialsEncrypted` (ya cifrada con AES-256-GCM) y no hacen falta variables de entorno globales.

**Requisitos por tenant de Argentina:**

| Requisito | Detalle |
|---|---|
| CUIT (11 dígitos) | `taxId` del emisor |
| Certificado PEM + clave privada PEM (RSA 2048) | Generados con `npx facturas init`; el certificado lo emite ARCA/WSASS **manualmente** (en homologación no hay descarga, se pega el PEM) |
| Autorización del certificado al servicio `wsfe` | En WSASS (homologación) o Administración de Relaciones (producción) |
| Punto de venta habilitado para Web Services | `RECE para aplicativo y Web Services` (RI), `Factura Electrónica – Monotributo – Web Services` o `Exento en IVA – Web Services` |
| Entorno | `test` (homologación) o `production` |
| Condición fiscal del emisor | `monotributo` \| `responsable_inscripto` \| `exento` (deriva la clase del comprobante A/B/C) |

**Riesgos y decisiones derivados:**

- El SDK es **solo ESM y requiere Node ≥ 22**: el despliegue correrá Node ≥ 22; subir `@types/node` de `^20` a `^22` en `backend/package.json`.
- **Pre-1.0** (0.28.1): fijar versión exacta de `facturas` y leer el changelog antes de cada actualización.
- Importes del SDK en **centavos**: convertir desde las utilidades `money` (decimales ARS).
- **ARCA no tiene webhook**: la orquestación es post-confirmación de pago, igual que FactElec (llamada + reintentos + `AuditLog(BILLING_FAILED)`), no un webhook entrante.
- `createPostgresStore` aporta idempotencia (`idempotencyKey = order.id`) y caché de tickets WSAA en Postgres; obliga a tratar los 4 resultados del SDK: `authorized`, `rejected`, `indeterminate` y `conflict`.

**Fuera de alcance de esta fase (pendiente):** factura A con consulta al Padrón (`padron` para condición IVA del receptor), notas de crédito/débito y Factura E.

### Decisiones de contrato

- Credenciales AR por tenant cifradas en `TenantBillingConfig.credentialsEncrypted`: `taxId`, `certificatePem`, `privateKeyPem`, `environment`, `salesPoint`, `issuer`.
- Emisión con `idempotencyKey = order.id` + `createPostgresStore`; los 4 resultados del SDK se tratan (no solo `authorized`).
- Importes convertidos a centavos antes de llamar al SDK.
- `Country.supportedBillingProviders` de AR agrega `ARCA`; BO sigue con `FACTELEC`/`LIBELULA_NATIVE` sin cambios.

### Checks de implementación

#### Schema
- [x] Agregar `ARCA` al enum `BillingProviderType` y a `Country.supportedBillingProviders` de AR (migraciones `20261110000400_add_arca_billing_provider` + `20261110000401_add_arca_billing_data`; nunca `db push`). El enum se separó en su propia migración porque PostgreSQL exige commitear el valor antes de usarlo en un `UPDATE`.
- [x] Generalizar `Variant.codigoProductoSin` a `taxMetadata`/código fiscal por proveedor manteniendo compatibilidad con FactElec: nueva columna `Variant.taxMetadata Json` con backfill `{ factelec: { codigoProductoSin } }`, columna legada conservada y FactElec con fallback.

#### Backend
- [x] Dependencia `facturas` fijada a versión exacta (`0.28.1`) + `@types/node ^22`; runtime local Node `v22.15.1` (el despliegue correrá Node ≥ 22).
- [x] `ArcaBillingStrategy implements IBillingStrategy` con `createArcaClient` por tenant (credenciales descifradas), `createPostgresStore` sobre `arca_store` (`src/lib/arca-store.ts`, adaptador Prisma) e idempotencia por `order.id`.
- [x] Mapeo de resultados: `authorized` → `billingInvoiceId` (CAE) / `billingInvoiceUrl` (QR); `rejected`/`indeterminate`/`conflict` → `BILLING_GATEWAY_ERROR`/`BILLING_INDETERMINATE`/`BILLING_CONFLICT` sin credenciales en logs + `AuditLog(BILLING_FAILED)`.
- [x] Registro en `builtin-strategies.ts`; `FACTELEC`/`LIBELULA_NATIVE` de BO sin cambios.
- [x] Validación de config de facturación AR en `assertBillingAllowed` (guardado por país) y en la UI de configuración (`taxId`, `certificatePem`, `privateKeyPem`, `environment`, `salesPoint`, `issuer`), con fusión de credenciales para que un campo en blanco conserve el valor guardado.
- [x] Conversión de importes a centavos (utilidad `money.toMinorUnits`).
- [x] Orquestación de facturación AR post-confirmación con reintentos auditados: `POST /api/orders/:id/billing/retry` (`retryOrderBilling`, tenant del JWT, permiso `sales`, idempotente por `order.id`) + botón "Emitir factura" en el detalle de pedido.

#### Tests
- [x] Tests con SDK mockeado (`tests/arca-billing.test.ts`, 21 pruebas): input fiscal validado con `preview()` real del SDK (clase C/B y totales en centavos), credenciales inválidas, vatRate obligatorio para RI, moneda distinta de ARS, emisión autorizada, idempotencia, los 4 resultados, store en Postgres real, aislamiento BO/AR de proveedores, emisión vía `BillingContext` y retry (servicio + ruta autenticada).

### Verificación ejecutada

- `npx vitest run` en backend: 22 archivos, 199 pruebas pasan (incluye las 21 del slice).
- `npx tsc --noEmit` backend y frontend sin errores; `npm run build` de Next.js compila con el SDK ESM `facturas` y `npm run build` de frontend (Vite) correcto.
- ESLint focalizado de los archivos nuevos/modificados (backend y frontend) sin errores.
- `npx prisma migrate status`: 16 migraciones, base sincronizada; `npx prisma migrate diff --from-url ... --to-schema-datamodel` sin diferencias (el store `arca_store` se declaró como modelo `ArcaStore` para que el diff quede limpio).

### Checks de validación manual

- [ ] Emitir una factura AR en homologación (`npx facturas init/check` + punto de venta) sin romper FactElec BO.
- [ ] La orden guarda `billingInvoiceId` (CAE) y `billingInvoiceUrl` (QR) de AR.
- [ ] Reintentar la emisión y confirmar que no se duplica el comprobante.

### Fuera de alcance pendiente

- [ ] Factura A con consulta al Padrón (condición IVA del receptor).
- [ ] Notas de crédito/débito y Factura E.

---

## Backoffice Fase 0: hardening de seguridad y contratos

### Objetivo

Cerrar los bloqueantes detectados en `BACKOFFICE_AUDIT.md` antes de ampliar las pantallas del Backoffice.

### Checks de implementación

- [x] Pedidos administrativos (`GET /orders`, `GET /orders/:id`, `PATCH /status`, `POST /confirm`) exigen JWT y permiso `sales`.
- [x] Alcance por sucursal aplicado a listado, detalle, cambio de estado y confirmación; el `userId` del cuerpo ya no determina el actor.
- [x] `X-Tenant-ID` deja de sobrescribir el tenant de un JWT autenticado.
- [x] `SUPER_ADMIN` queda reservado a operadores sin tenant para rutas de plataforma; onboarding crea `ADMIN` y los usuarios tenant no pueden crear/promocionar `SUPER_ADMIN`.
- [x] Sucursales asignadas a usuarios se validan contra el tenant.
- [x] Ventas dejan de exponer el hash de contraseña del usuario y respetan alcance de sucursal en detalle.
- [x] Catálogo y marketplace público seleccionan solo campos públicos de variantes.
- [x] Webhooks Libélula verifican el pago contra el gateway antes de confirmar; CUCU sin estrategia queda rechazado al no poder verificar.
- [x] `PATCH` agregado a CORS.
- [x] Login/refresh rechazan usuarios o tenants inactivos; refresh valida expiración y no emite `tenantId` vacío.
- [x] Frontend corrige lectura del refresh, revoca refresh token al cerrar sesión y elimina logging de tokens.
- [x] `GET /products/:id/variants` agregado para recuperar variantes por producto.
- [x] Enlace de Configuración usa permiso `settings`; invalidación de detalle de pedido actualizada.
- [x] Pruebas nuevas de acceso/roles, pedidos por sucursal, precedencia JWT y webhook no confirmado; suite backend completa (24 archivos, 213 pruebas), typecheck, build frontend y ESLint focalizado correctos.

### Checks manuales pendientes

- [ ] Probar con dos tenants que un JWT del tenant A no puede operar pedidos del tenant B aun enviando `X-Tenant-ID`.
- [ ] Verificar en UI que un vendedor solo consulta pedidos de su sucursal y un admin de tenant ve todas.
- [ ] Recargar una sesión vencida y confirmar refresh automático; cerrar sesión y confirmar que el refresh token queda revocado.
- [ ] Revisar que el refresh/logout no expone tokens en consola.
- [ ] Probar con sandbox Libélula que un webhook con pago no confirmado no marca el pedido como pagado.

---

## Backoffice Fase A: fundaciones y sistema de diseño

### Objetivo

Eliminar inconsistencias del Backoffice y dejar primitivas reutilizables, navegación responsive, route guards y tablas accesibles antes de rehacer los flujos operativos.

### Checks de implementación

- [x] `App` usa el `QueryClient` configurado de `app/queryClient.ts` mediante `AppProviders`, que también monta `ToastProvider`.
- [x] Primitivas compartidas en `components/dashboard/ui`: `PageHeader`, `Button`, `Badge`, `Card`, `Alert`, `EmptyState`, `Skeleton`, `Field`/`Input`/`Select`/`Textarea`.
- [x] `ToastProvider` con live region, cierre manual, autodismiss y variantes; usado en la exportación de conciliación.
- [x] `Dialog` con portal, `role="dialog"`, `aria-modal`, foco inicial, trampa de Tab, Escape, scroll lock, restauración de foco y variantes laterales/inferiores para drawer.
- [x] `ConfirmDialog` reemplaza todos los `confirm()` nativos de productos, usuarios, tenants, stock y descuentos.
- [x] Los 11 modales existentes del Backoffice migrados al `Dialog` compartido y formularios con labels asociados.
- [x] `DataTable` con TanStack Table: loading con skeleton, error con retry, empty state, ordenamiento cliente, paginación cliente/servidor, header sticky, overflow horizontal, alineación numérica tabular y prioridad responsive por columna.
- [x] Conciliación migrada a `DataTable` con paginación manual y exportación con feedback por toast.
- [x] Clientes migrado como tabla piloto a `DataTable`, ahora con paginación real usando `meta.total/page/pageSize` del backend.
- [x] Shell normalizado a tokens `zinc`, alturas consistentes, tipografía compacta, iconos Lucide `1.75` y layout `h-dvh` con gutters responsive.
- [x] Navegación desktop filtrada por permisos/rol desde la utilidad compartida; navegación mobile con 4 destinos principales + botón “Más” que abre un drawer con las secciones restantes, preservando `excludeRoles`.
- [x] `ProtectedRoute` valida autenticación y permiso real según la ruta; muestra pantalla 403 para roles sin acceso y oculta `/platform` a `SUPER_ADMIN` con tenant.
- [x] Pruebas frontend nuevas para Dialog, DataTable, Toast, ProtectedRoute y MobileSidebar; suite frontend completa 10 archivos / 19 pruebas, `tsc -b`, build y ESLint focalizado (0 errores, advertencia informativa de React Compiler sobre TanStack Table).

### Checks manuales pendientes

- [ ] Recorrido con teclado y lector de pantalla por los 11 modales y `ConfirmDialog`: Tab, Shift+Tab, Escape, foco inicial, restauración de foco y bloqueo de scroll.
- [ ] Revisar en viewport mobile (≈390px) la barra inferior con 4 destinos + “Más”, el drawer de secciones restantes y estados activos en rutas anidadas.
- [ ] Probar acceso directo por URL con SELLER, ADMIN y SUPER_ADMIN, incluyendo `/platform` con un SUPER_ADMIN asociado a tenant.
- [ ] Validar búsqueda y paginación real de Clientes en navegador, y paginación/exportación de Conciliación con feedback de toast.
- [ ] Confirmar que modales de productos, stock, usuarios, tenants y descuentos mantienen su comportamiento funcional en navegador.

---

## Backoffice Fase B: flujo Pedidos → Ventas → Pagos

### Objetivo

Cerrar el flujo operativo completo con efectos comerciales atómicos, filtros, acciones con feedback y conversión real de pedidos a ventas.

### Checks de implementación

- [x] `GET /api/orders` valida y aplica filtros por `status`, `branchId`, rango de fechas y cliente/teléfono; un usuario con sucursal queda forzado a su sucursal aunque envíe otra.
- [x] `OrdersPage` usa filtros, `DataTable` y `ActionMenu` accesible con portal; cada acción muestra pending por fila, éxito/error por toast y confirmación para cancelar o completar la venta.
- [x] Las mutaciones de pedidos invalidan listas y detalle; `OrderDetailPage` muestra errores, estados de pago/venta, acciones con loading y enlace al comprobante de la venta creada.
- [x] `POST /api/orders/:id/confirm` es atómico e idempotente: reclama el pedido de forma condicional, valida stock con decremento condicional y garantiza una sola venta y un solo movimiento de stock; reintentos responden `ORDER_ALREADY_PROCESSED`.
- [x] `POST /api/sales` valida sucursal obligatoria para usuarios sin sucursal, rechaza sucursales ajenas, variantes duplicadas/inactivas y stock insuficiente con errores consistentes; el descuento de stock es atómico.
- [x] La venta manual exige selector de sucursal, muestra solo productos activos con stock visible, permite buscar por nombre/SKU, escanear código por Enter, editar cantidades y bloquea cantidades inválidas; el backend aporta la validación final.
- [x] Contrato `Sale`/`SaleItem` corregido según la respuesta real del backend; PDF usa nombre de producto y SKU reales y se agrega `/sales/:id` con comprobante, estado final y acción de impresión.
- [x] `SalesListPage` migrada a `DataTable`, con exportación/impresión y feedback de pending/error; se eliminó la actualización optimista de stock rota.
- [x] Conciliación enlaza cada orden identificada a `/orders/:id`; reintento de factura y sincronización de pago conservan sus acciones y muestran éxito/error.
- [x] Estados parciales visibles: pago confirmado con venta pendiente, pago y venta completados, factura emitida y errores de emisión/sincronización.
- [x] Conversión WhatsApp → venta real y transaccional mediante `convert-to-sale`, con validación Zod, reglas de sucursal, stock atómico e idempotencia (`ORDER_ALREADY_CONVERTED`); el endpoint de estado ya no permite marcar `completed` cosméticamente.
- [x] `WhatsAppOrdersPage` usa acciones reales: Procesar y Convertir a venta mediante modal con sucursal, catálogo con stock y carrito validado. Se mantiene `POST /api/whatsapp/orders` protegido por permiso para integraciones, pero no se ofrece creación manual en la UI.
- [x] Pruebas backend nuevas de filtros de pedidos, idempotencia de cierre, venta manual por sucursal, stock atómico, variantes inválidas y conversión WhatsApp con rollback; suite backend completa 25 archivos / 218 pruebas. Frontend con pruebas de filtros de pedidos, validación de carrito y `ActionMenu`; suite completa 13 archivos / 24 pruebas.
- [x] `tsc` backend/frontend, builds de ambos proyectos y ESLint focalizado sin errores.

### Checks manuales pendientes

- [ ] Probar venta manual en navegador con ADMIN sin sucursal (selección obligatoria) y SELLER con sucursal bloqueada; verificar descuento de stock y comprobante impreso con nombres/SKU correctos.
- [ ] Probar escaneo real de código/SKU, búsqueda por nombre, edición de cantidades, cantidades inválidas y error de stock insuficiente desde API.
- [ ] Ejercitar filtros de pedidos por estado, sucursal, rango de fechas y cliente; verificar `ActionMenu` con teclado y en viewport mobile.
- [ ] Cancelar y completar pedidos desde listado y detalle; confirmar una sola venta y un solo movimiento de stock, incluido doble clic/reintento.
- [ ] Procesar y convertir pedidos de WhatsApp; verificar que un pedido convertido no pueda convertirse ni completarse dos veces y que un fallo de stock deje el pedido pendiente.
- [ ] Revisar con sandbox los estados parciales de pago/facturación: pago confirmado con venta pendiente, error de factura y reintento exitoso.
- [ ] Validar el enlace de conciliación hacia `/orders/:id` con datos reales de la pasarela.

---

## Backoffice Fase C: catálogo, sucursales e inventario

### Objetivo

Permitir que un administrador opere productos, atributos de storefront, variantes, sucursales y transferencias sin depender de CSV ni de un `branchId` personal.

### Checks de implementación

- [x] `ProductsPage` migrada a `DataTable` con búsqueda por nombre/SKU, filtro activo/inactivo, ordenamiento por columnas y expansión de variantes por fila.
- [x] `DataTable` soporta filas expandibles con `renderExpanded` y `getRowCanExpand`, manteniendo paginación, orden y estados existentes.
- [x] Editor único `ProductEditorModal` para crear/editar producto y gestionar variantes en el mismo diálogo, con guardado de producto y variante, errores visibles, pending y confirmación de borrado.
- [x] `AttributesEditor` administra `baseAttributes` con claves tipadas (texto, número, booleano o JSON), validación de claves duplicadas/valores inválidos y soporte para categorías/facetas del storefront. Se reutiliza para atributos de variante.
- [x] Validaciones de producto normalizadas: fechas de vencimiento aceptan strings JSON, errores de validación usan envelope consistente y `GET /products/:id` devuelve 404 si no existe.
- [x] Reglas de borrado con errores útiles: producto con variantes/descuentos devuelve `PRODUCT_HAS_VARIANTS`/`PRODUCT_HAS_DISCOUNTS`; variante con stock, ventas, pedidos, carrito, movimientos o descuentos devuelve `VARIANT_IN_USE`. La UI explica que se puede desactivar el producto.
- [x] Nuevo permiso `branches` para ADMIN/SUPER_ADMIN; mutaciones de sucursales lo exigen y las rutas de lectura conservan acceso operativo. Nueva página `/branches` con búsqueda, tabla, alta, edición y desactivación con confirmación y errores.
- [x] Desactivación de sucursal bloqueada ante stock positivo, transferencias pendientes, pedidos abiertos o usuarios activos asignados (`BRANCH_HAS_*`), con mensajes específicos en UI.
- [x] `StockPage` reorganizada en vistas “Stock por sucursal”, “Stock por producto” y “Transferencias”, con búsqueda por producto/SKU, selector de sucursal/producto, acciones en menú y estados vacíos/error.
- [x] Backend de stock aplica sucursal efectiva del JWT a stock por sucursal, stock por producto, historial, transferencias pendientes, ajustes, transferencias, recepción y cancelación.
- [x] Recepción y cancelación de transferencias son idempotentes mediante reclamo condicional de estado; transferencias descuentan stock con actualización condicional para evitar negativos concurrentes. La UI valida cantidades recibidas y permite operar a ADMIN sin sucursal o a usuarios con sucursal efectiva.
- [x] Pruebas backend nuevas de reglas de borrado, permiso de sucursales, alcance de stock, desactivación de sucursales y recepción concurrente; pruebas frontend de expansión de `DataTable` y `AttributesEditor`.

### Checks manuales pendientes

- [ ] Crear producto con atributos tipados (texto, número, booleano y JSON) y verificar que las categorías/facetas del storefront lo reflejen.
- [ ] Editar producto, agregar/editar/eliminar variantes desde el editor único y confirmar errores de SKU duplicado, stock/historial y producto con variantes.
- [ ] Buscar y ordenar productos, expandir variantes y probar el menú de acciones con teclado y en mobile.
- [ ] Crear/editar sucursales como ADMIN y verificar que SELLER/BRANCH_MANAGER no puedan acceder a `/branches` ni mutar sucursales por API.
- [ ] Intentar desactivar sucursales con stock, transferencias pendientes, pedidos abiertos y usuarios activos; verificar mensajes y luego desactivar una sucursal vacía.
- [ ] Revisar stock por sucursal y por producto con ADMIN y BRANCH_MANAGER; verificar que el usuario con sucursal solo vea su sucursal.
- [ ] Crear, recibir parcialmente y cancelar transferencias como ADMIN y como BRANCH_MANAGER; validar cantidades inválidas y que no se procese dos veces.
- [ ] Recorrer en navegador los modales de ajuste, transferencia, recepción e historial con foco, Escape y scroll lock.

---

## Backoffice Fase D: usuarios, clientes, descuentos y notificaciones

### Objetivo

Completar los ABMs existentes y reemplazar datos/filtros ficticios por contratos reales, con foco en edición completa, validaciones y paginación.

### Checks de implementación

- [x] `GET /api/users` dejó de filtrar por el rol del solicitante: un ADMIN ve todos los usuarios del tenant. Soporta filtros por `search`, `role`, `branchId` y `active`, con `userQuerySchema`.
- [x] Usuarios: alta y edición completa de nombre, email, rol, sucursal, estado activo y cambio opcional de contraseña (hash en backend). `updateUserSchema` compartido y respuestas con `branch` incluida.
- [x] Regla de venta aplicada en backend: SELLER y BRANCH_MANAGER requieren sucursal activa; se rechaza `BRANCH_REQUIRED_FOR_ROLE` y sucursales inactivas/ajenas (`BRANCH_NOT_FOUND`). La UI exige sucursal para esos roles y muestra errores claros.
- [x] `UsersPage` migrada a `DataTable` con búsqueda, filtros de rol/sucursal/estado, acciones Editar, Desactivar acceso y Reactivar; `UserEditorModal` único para alta/edición conectado a mutaciones con pending, errores y toasts.
- [x] Clientes: paginación real con `meta.total` ya operativa en `CustomersPage` con búsqueda y paginación del backend.
- [x] Descuentos: `DiscountEditorModal` completo para crear/editar nombre, tipo, valor, producto, variante, vigencia y estado activo; valida porcentaje máximo, valor positivo y rango de fechas, y muestra errores de API.
- [x] `DiscountsPage` migrada a `DataTable` con búsqueda, filtro activo/inactivo servidor, toggle de estado con pending, edición y eliminación confirmada; selector de variantes usa `GET /products/:id/variants`.
- [x] Notificaciones: servicio devuelve `notifications + meta {page,pageSize,total,unread}` preservando envelope, soporta filtro `type` y paginación real en backend; `NotificationsPage` pagina, filtra por tipo/estado y muestra contadores reales con pending/error.
- [x] `NotificationBell` toma el badge desde `meta.unread` total (no desde la página cargada) y muestra `99+`; el dashboard usa la nueva forma paginada.
- [x] Productores reales de notificaciones: `submitCart` genera `ORDER_CREATED`; cambios de estado y cierre de pedido generan `ORDER_UPDATED`. Los filtros de pedidos en la UI ya corresponden a notificaciones producidas.
- [x] Pruebas backend nuevas de reglas de usuario, filtros, actualización con contraseña y notificaciones reales/paginadas; pruebas frontend de filtros de usuarios, metadatos de notificaciones, badge por contador total y validación de descuentos.

### Checks manuales pendientes

- [ ] Crear/editar usuarios con cada rol, sucursal y estado; validar errores de sucursal obligatoria, email duplicado, cambio de contraseña y reactivación.
- [ ] Filtrar usuarios por texto, rol, sucursal y estado; verificar que ADMIN vea todos los roles y que un acceso directo/API con rol no autorizado sea rechazado.
- [ ] Crear/editar/desactivar/eliminar descuentos con alcance global, producto y variante; validar fechas, porcentaje >100 y filtros activo/inactivo.
- [ ] Recorrer notificaciones paginadas con filtros de tipo y no leídas; marcar una/todas y verificar el badge `meta.unread` de la campana y el dashboard.
- [ ] Generar un pedido desde el checkout y cambios de estado hasta completar; verificar notificaciones `ORDER_CREATED`/`ORDER_UPDATED` reales y no duplicadas.
- [ ] Verificar en navegador mobile/desktop la paginación real de Clientes y Notificaciones y los estados vacíos/error.

---

## Backoffice Fase E: configuración, onboarding y auditoría

### Objetivo

Permitir que un tenant nuevo quede operativo sin intervención manual en base de datos, sincronizar el editor de portada y exponer la auditoría real del tenant.

### Checks de implementación

- [x] Enlace de Configuración del sidebar usa permiso `settings` (corregido en Fase 0 y verificado en navegación por rol).
- [x] Alta transaccional de tenant + primer administrador en `createTenantWithAdmin`: valida país/moneda, nombre/slug único y email de administrador único global; crea tenant y usuario ADMIN con contraseña hasheada en una transacción.
- [x] `POST /api/platform/tenants` exige datos del primer administrador, usa el onboarding transaccional y registra auditoría de creación del tenant; `POST /api/auth/tenants` reutiliza el mismo servicio.
- [x] `CreateTenantModal` en modo creación incluye nombre, email y contraseña del primer administrador, valida el formulario, muestra errores (`ADMIN_EMAIL_EXISTS`, `TENANT_EXISTS`, etc.) y confirma con toast. El modo edición conserva los campos de configuración del tenant.
- [x] Migración versionada `20261218120000_add_tenant_created_at` agregada y aplicada con `prisma migrate deploy` (el `migrate dev` falla por drift histórico del shadow DB y no se modificaron migraciones viejas). `prisma generate`, `migrate status` y `migrate diff` sin diferencias.
- [x] `getPlatformStats` ordena “Tenants recientes” por `createdAt desc`; `PlatformDashboard` y `TenantsPage` muestran la fecha real de alta.
- [x] Storefront: al restaurar una publicación se sincroniza inmediatamente el contenido local con el borrador restaurado y el baseline de guardado; se actualizan baseline al guardar/publicar/restaurar.
- [x] Dirty state real en `StorefrontEditorPage`: badge “Cambios sin guardar”, botón Guardar deshabilitado sin cambios, advertencia `beforeunload` al cerrar/recargar y bloqueo de navegación interna con `ConfirmDialog` (“Salir sin guardar” / “Seguir editando”).
- [x] Visor de auditoría `/audit` con permiso `audit` y entrada en sidebar: `audit.api`/`useAuditLogs`, filtros por entidad (búsqueda parcial), acción, ID de entidad, usuario y rango de fechas, paginación manual desde backend y detalle expandible de `changes` en JSON.
- [x] Backend de auditoría admite filtrar también por `CONFIRM_FAILED`/`BILLING_FAILED` y búsqueda parcial de entidad.
- [x] Pruebas backend de onboarding tenant+admin y email duplicado; pruebas frontend de filtros/metadatos de auditoría y de dirty state + sincronización local tras restore del storefront.

### Checks manuales pendientes

- [ ] Crear un tenant desde Plataforma con primer administrador, iniciar sesión con ese admin y verificar que pueda crear sucursal/productos sin tocar la base.
- [ ] Verificar error al reutilizar un email de administrador y validar que no quede un tenant huérfano ante fallos.
- [ ] Confirmar que “Tenants recientes” y la columna Alta muestran fechas reales y se ordenan por creación.
- [ ] En Storefront: editar y ver badge dirty, intentar navegar a otra sección (ConfirmDialog), intentar cerrar/recargar (beforeunload), guardar/publicar y confirmar que el baseline se limpia.
- [ ] Restaurar una publicación anterior y verificar que el editor refleja inmediatamente el contenido restaurado y desaparece el estado dirty.
- [ ] Recorrer `/audit` con filtros combinados, paginación y detalle JSON; verificar acceso permitido a ADMIN/BRANCH_MANAGER y denegado según permisos.
- [ ] Aplicar la migración en un entorno limpio con `npx prisma migrate deploy` y verificar `migrate status`.

---

## Backoffice Fase F: importación y reportes confiables

### Objetivo

Evitar efectos invisibles al importar y lograr reportes consistentes en el mismo rango temporal, con gráficos claros y exportación PDF robusta.

### Checks de implementación

- [x] Importación en dos fases: `POST /api/import/products/preview` y `/api/import/stock/preview` validan sin mutar; los endpoints de commit revalidan el plan antes de aplicar.
- [x] Preview de productos con acción Crear/Actualizar, valores anteriores de precio/costo en actualizaciones, detección de SKU duplicado y errores por fila; el commit aplica cada fila en transacción preservando atributos/imagen/lote/vencimiento.
- [x] Preview de stock con plan explícito por fila: SKU, sucursal, stock actual, delta, stock resultante, detección de duplicados y errores de stock negativo; el commit revalida y ajusta atómicamente.
- [x] Plantillas CSV descargables desde `GET /api/import/template?type=products|stock` y desde la UI.
- [x] `ImportPage` convertida en asistente Archivo → Preview/validación → Confirmación → Resultado: descarga de errores CSV, revisión explícita de deltas de stock, confirmación con resumen, errores/pending y botón para importar otro archivo.
- [x] Invalidación completa tras importar: productos, variantes, stock, transferencias pendientes, historial, notificaciones, reportes, descuentos, auditoría y storefront.
- [x] Todos los reportes usan el mismo rango `from/to`: ventas, productos, sucursales e inventario validan el rango y el backend incluye el día final completo cuando recibe fechas `YYYY-MM-DD`.
- [x] Ingresos históricos calculados con `SaleItem.price` en lugar del precio actual de la variante.
- [x] Inventario valuado a la fecha de cierre del rango: stock actual ajustado revirtiendo movimientos posteriores en la misma transacción (ADJUST/SALE/TRANSFER).
- [x] `ReportsPage` rediseñada solo con KPIs y gráficos (sin tablas), rango aplicado a todas las consultas, estados de carga/error/vacío y reintento.
- [x] Gráficos mejorados: ejes Y separados para cantidad vs ingresos en ventas/productos/sucursales, moneda compacta en ejes, tooltips con moneda formateada, límite de 10 etiquetas y truncado de nombres.
- [x] Exportación PDF a prueba de errores: `exportElementToPdf` valida contenido, soporta múltiples páginas A4, libera el estado con `finally` y notifica errores mediante toast.
- [x] Pruebas backend de preview/commit de importación, plantillas, ingresos históricos, rango compartido, inventario a fecha de cierre y día final inclusivo; pruebas frontend de endpoints de importación/reportes, exportación PDF sin contenido y pantalla de reportes sin tablas.

### Checks manuales pendientes

- [ ] Descargar plantillas, importar productos (crear y actualizar) y verificar preview, confirmación, resultados, errores descargables e invalidación visible en productos/stock/reportes.
- [ ] Importar stock con deltas positivos, negativos y errores; revisar explícitamente stock actual/resultante/delta neto y confirmar que un archivo con errores solo aplica filas válidas.
- [ ] Confirmar que cancelar el preview o el diálogo de confirmación no modifica datos.
- [ ] Revisar reportes en navegador: sin tablas, mismo rango en los cuatro gráficos, día final incluido, etiquetas limitadas y tooltips/ejes con moneda correcta.
- [ ] Editar el precio de una variante y verificar que los ingresos históricos del reporte de productos no cambian.
- [ ] Validar la valorización de inventario a una fecha anterior con ajustes, ventas y transferencias; revisar el criterio de cierre de transferencias cuando no hay timestamp de procesamiento histórico.
- [ ] Exportar PDF de un reporte largo y verificar paginación, descarga, desbloqueo del botón tras error y mensaje de error si el contenido no está disponible.

---

## Transversal: pruebas y compatibilidad multi-país

- [x] Tests de país/moneda, aislamiento por país, snapshots, credenciales genéricas, MercadoPago, routing y facturación AR (199 pruebas backend).
- [x] `npx tsc --noEmit`, `npm run build` backend/frontend y ESLint focalizado.
- [x] `npx prisma migrate status` y `prisma migrate diff` vacío.
- [ ] Actualizar `AGENTS.md` con reglas de país/moneda.
- [ ] Smoke en Docker con un tenant BO y uno AR.

---

## Refactor Omnicanal Unificado — validación

### Checks automatizados y E2E API

- [x] Backend: `npm test` → 19 archivos / 149 pruebas OK (incluye 6 pruebas nuevas en `payments-flow.test.ts` y 3 en `cash-report.test.ts`); `npx tsc --noEmit` OK; build de Next.js OK dentro de Docker.
- [x] Frontend: `npm test` → 25 archivos / 38 pruebas OK; `npx tsc -b` OK; `npm run build` (Vite) OK; imagen Docker del frontend reconstruida y verificada por HTTP (bundle nuevo con `byCurrency`/`Pendiente`, `/` 200, proxy `/api` 200).
- [x] Legacy: sin rutas `/api/sales` ni `/api/whatsapp/orders` (404 en Docker) ni referencias a `Sale`/`SaleItem`/`WhatsappOrder` en backend/frontend; se eliminó `backend/prisma/migrations_old/` y se renombró el fixture de test con literal `Sale`.
- [x] E2E API contra Docker + seed validado (`admin@demo.com`): POS con pagos mixtos exactos, mismatch sin mover stock y doble submit idempotente.
- [x] E2E web prepago: carrito público, orden única al reintentar, reserva de stock, pago parcial/total, finalización de stock una sola vez, polling pending/paid, 404 cross-tenant, errores controlados sin configuración de pago/facturación y webhook inválido rechazado.
- [x] E2E web contra entrega: reserva al crear, pago anticipado sin salida de stock, `SALE_OUT` en `PREPARING`, cancelación posterior con `RETURN` y cancelación previa liberando solo reserva.
- [x] E2E WhatsApp: ítems/precios editables con re-reserva atómica, seña `PARTIAL`, `PREPARING` parcial, `DELIVERED` bloqueado sin pago, autorización/revocación/reautorización de crédito, salida de stock en entrega con crédito, pago posterior sin doble movimiento, aislamiento de sucursal para SELLER y revocación solo para managers.
- [x] E2E devoluciones/reembolsos: devolución parcial acumulada con tope, reembolsos parciales y totales, `paymentStatus` recalculado, stock intacto por reembolsos y orden `REFUNDED` sin nuevos pagos.
- [x] E2E caja: filtros por fecha/método/sucursal/moneda, resumen separado por moneda con capturado/reembolsado/neto/pendiente, exportación CSV y alcance forzado a sucursal para managers; consultas inválidas devuelven `400 VALIDATION_ERROR`.
- [x] E2E checkout público: carrito, creación única de orden, reintento, link de WhatsApp, validación de email, polling pending/partial/paid y reintento de facturación bloqueado si no está pagado.
- [x] Aislamiento: JWT prevalece sobre `X-Tenant-ID`; SELLER solo lista/consulta órdenes de su sucursal.
- [x] Base local reseedeada con `seed-docker.sql` al finalizar la validación.

### Correcciones aplicadas en esta validación

- [x] Alcance por sucursal aplicado a mutaciones de órdenes, pagos, reembolsos, devoluciones, edición WhatsApp, reintento de facturación y sincronización de pago.
- [x] `createWhatsappOrder` valida sucursal activa del tenant y respeta idempotencia; `aggregateItems` conserva precio personalizado en variantes duplicadas.
- [x] Pagos manuales rechazan órdenes pagadas/canceladas/reembolsadas/POS y sobrepago; el stock COD solo se finaliza en `PREPARING` y no al cobrar antes.
- [x] Devoluciones parciales acumuladas validadas contra movimientos `RETURN`; cancelar después de salida repone solo lo pendiente.
- [x] Crédito de entrega: autorización bloqueada en órdenes cerradas, revocación bloqueada tras entrega, limpieza de metadatos y permiso de manager.
- [x] Checkout polling expone `gatewayStatus: 'partial'` en pagos parciales y UI muestra badge “Pago parcial”.
- [x] UI WhatsApp permite editar precios unitarios; se ocultan pagos adicionales en POS/pagadas y controles de crédito/devolución según rol/estado.
- [x] Validación Zod de filtros de caja y exportación (`cash.schema.ts`) con `400 VALIDATION_ERROR`, moneda ISO 4217 y KPI de pendientes.
- [x] Crédito de entrega: autorización y revocación auditadas en `AuditLog` con actor, tenant y orden (`CREDIT_DELIVERY_AUTHORIZE`/`CREDIT_DELIVERY_REVOKE`).
- [x] Limpieza legacy: eliminado `backend/prisma/migrations_old/` y renombrado el fixture `title: 'Promo'`.

### Pendientes

- [ ] Validación visual en navegador del frontend actualizado (Drawer de órdenes, POS, edición de precios WhatsApp, Caja/CSV, badge parcial de checkout). El build local, `tsc`, pruebas, imagen Docker reconstruida y smoke HTTP/proxy/bundle pasan; falta revisión visual manual.
- [ ] Sandbox real de Libélula/Mercado Pago: QR/link, webhook pagado, factura nativa; y FactElec/ARCA con credenciales reales (los caminos felices están cubiertos por pruebas con mock/fetch).
- [ ] Confirmación manual del usuario de los checks `[ ]` de slices/fases previas.

---

## Progreso

Actualizar esta sección después de cada sesión de trabajo. `[x]` requiere evidencia en código, prueba automatizada o validación manual informada por el usuario; `[ ]` significa pendiente. El agente debe leer el estado actual antes de cambiar marcas y preguntar por los checks manuales que no estén demostrados.

- [ ] Slice 0 completo
- [ ] Slice 1 completo (implementación completa, validación manual pendiente)
- [ ] Slice 1.1 completo (implementación completa, validación manual pendiente)
- [ ] Slice 1.2 completo (portada y navegación implementadas; pruebas automatizadas y validación manual pendientes)
- [x] Slice 2 completo (implementación completa, validación manual pendiente)
- [x] Prerrequisitos completos (implementación completa, validación manual pendiente)
- [ ] Slice 3 completo (implementación completa, validación manual pendiente)
- [ ] Slice 4 completo (implementación ~90%, validación manual pendiente)
- [ ] Slice 5 completo (implementación completa: schema, backend, frontend y 21 pruebas nuevas; validación manual pendiente)
- [ ] Slice 1.3 completo (gestor ampliado implementado; validación manual actualizada y pruebas frontend E2E pendientes)
- [ ] Slice 1.4 completo (métricas básicas implementadas; pruebas manuales en Docker pendientes)
- [x] Slice 6 completo (esquema de pagos/facturación por tenant, crypto y config API; evidencia de validación manual ejecutada, pendiente de confirmación)
- [x] Slice 7 completo (arquitectura Strategy de pagos y facturación: interfaces, contexts, registry y 8 tests con estrategias fake; validación manual pendiente)
- [x] Slice 8 completo (checkout con Libélula: estrategia, `POST /api/checkout`, idempotencia y 8 tests con fetch mockeado; validación sandbox manual pendiente)
- [x] Slice 9 completo (webhook idempotente + `FactElecBillingStrategy` + `codigoProductoSin`/`customerNit`/`Sale.userId` nullable y 6 tests; validación con sandbox pendiente)
- [x] Slice 10 completo (frontend de checkout y estado de pago: bifurcación del CTA, resultado con QR/link/copia, tracking público y mapeo de errores; validación manual sandbox pendiente)
- [x] Slice 11 completo (conciliación y consulta de pagos: estrategia Libélula, UI `/payments`, sync idempotente y 14 tests; validación con sandbox pendiente)
- [x] Slice 12 completo (país/moneda: `Country`, tenant `countryCode/currencyCode`, endpoints, admin y 7 tests; validación manual de UI pendiente)
- [x] Slice 13 completo (formato monetario y snapshots de moneda; backend 156 tests, `money`/`phone` tests y build frontend OK; validación manual BO/AR pendiente)
- [x] Slice 14 completo (generalización de credenciales de pago + validación por país; credenciales genéricas cifradas, `Order.paymentGateway`, webhook GET/POST, UI de configuración y backend 161 tests; validación manual pendiente)
- [x] Slice 15 completo (MercadoPago Checkout Pro: preferencia, link de pago sin QR, webhook firmado, confirmación idempotente y 6 tests; conciliación MercadoPago opcional pendiente y validación manual pendiente)
- [x] Slice 16 completo (portada raíz por país y routing: marketplace filtrado por país, `PlatformHome`, rutas `/:countrySlug/:tenantSlug`, redirect de `/t/:slug`, validación de país 404, tenant del contexto validado y 10 tests; validación manual pendiente)
- [x] Slice 17 completo (facturación AR fase 2 con el SDK `facturas`/ARCA: enum `ARCA`, `Variant.taxMetadata`, `ArcaBillingStrategy`, store Postgres con idempotencia por orden, config por país en API + UI, retry de facturación y 21 tests; validación manual en homologación pendiente). Alcance fase 1: facturas B/C a consumidor final; factura A con Padrón, notas de crédito/débito y Factura E quedan pendientes.
- [x] Backoffice Fase 0 completo (hardening de auth/RBAC/tenant, pedidos por sucursal, redacción de ventas y variantes públicas, verificación de webhooks, CORS PATCH, refresh/logout y variantes GET; backend 213 pruebas, builds y ESLint focalizado OK; validación manual pendiente).
- [x] Backoffice Fase A completo (QueryClient compartido, primitivas UI, Toast, Dialog/Drawer accesible, ConfirmDialog, DataTable TanStack, shell y navegación mobile responsive, route guards por permiso, conciliación y clientes migrados, 11 modales migrados; frontend 19 pruebas, `tsc -b`, build y ESLint focalizado 0 errores; validación manual pendiente).
- [x] Backoffice Fase B completo (pedidos con filtros/acciones/confirmaciones, cierre atómico e idempotente, venta manual con sucursal obligatoria y stock validado, contrato/PDF de venta, `/sales/:id`, conciliación enlazada a pedidos, estados parciales de pago/factura y conversión real WhatsApp → venta; backend 218 pruebas y frontend 24 pruebas, builds, `tsc` y ESLint focalizado OK; validación manual pendiente).
- [x] Backoffice Fase C completo (catálogo con búsqueda/filtro/orden y variantes expandibles, editor único producto-variantes con atributos tipados, reglas de borrado con errores útiles, página y permisos de sucursales, desactivación con validaciones, stock por sucursal/producto, transferencias idempotentes y alcance efectivo por sucursal; backend 26 archivos / 224 pruebas y frontend 14 archivos / 27 pruebas, builds, `tsc` y ESLint focalizado OK; validación manual pendiente).
- [x] Backoffice Fase D completo (usuarios con edición completa/filtros/regla de sucursal/contraseña, clientes con paginación real, editor y filtros de descuentos, notificaciones paginadas por tipo con badge desde `meta.unread` real y productores `ORDER_CREATED`/`ORDER_UPDATED`; backend 27 archivos / 229 pruebas y frontend 18 archivos / 31 pruebas, builds, `tsc` y ESLint focalizado OK; validación manual pendiente).
- [x] Backoffice Fase E completo (configuración verificada, alta transaccional tenant + primer administrador desde plataforma/auth, migración `Tenant.createdAt` aplicada, tenants recientes por fecha real, storefront con restore sincronizado y dirty state con beforeunload/useBlocker, visor de auditoría con filtros/paginación/detalle y acciones fallidas filtrables; backend 27 archivos / 230 pruebas y frontend 20 archivos / 33 pruebas, builds, `tsc`, ESLint y `migrate diff` OK; validación manual pendiente).
- [x] Backoffice Fase F completo (asistente de importación con preview/confirmación/resultados, plantillas, revisión de deltas de stock y errores descargables; invalidación completa; reportes con rango unificado, ingresos históricos con `SaleItem.price`, inventario a fecha de cierre; pantalla solo de KPIs/gráficos con ejes separados, moneda y etiquetas limitadas; PDF multipágina robusto; backend 28 archivos / 237 pruebas y frontend 24 archivos / 37 pruebas, builds, `tsc` y ESLint focalizado OK; validación manual pendiente).
- [ ] Próximo trabajo activo: roadmap de Backoffice completo — quedan el smoke en Docker con tenant BO y uno AR, la actualización de `AGENTS.md` con reglas de país/moneda, la validación manual de todos los slices/fases y resolver el drift histórico de `prisma migrate dev`. Pendientes previos: validación manual de sandbox Libélula/FactElec/MercadoPago y homologación ARCA (Slices 8–11, 15 y 17), confirmación de los checks manuales de Slices 0–6 y del flujo WhatsApp (Slice 10), y validar BO/AR en UI (Slices 13–17).
- [x] Última actualización: Backoffice Fase F completado — importación con preview/confirmación/resultado, plantillas, revisión de deltas de stock, errores descargables e invalidación completa; reportes con rango unificado, día final inclusivo, ingresos históricos con `SaleItem.price`, inventario a fecha de cierre y pantalla solo de KPIs/gráficos con ejes separados y moneda; PDF multipágina robusto. Backend 28 archivos / 237 pruebas; frontend 24 archivos / 37 pruebas; `tsc`, builds y ESLint focalizado OK; validación manual pendiente.
- [x] Última actualización anterior: Backoffice Fase E completado — alta transaccional tenant + primer admin con email único, migración `Tenant.createdAt` aplicada y tenants recientes por fecha real, storefront con restore local sincronizado y dirty state con `beforeunload`/`useBlocker`, visor `/audit` con filtros/paginación/detalle JSON y backend de auditoría ampliado. Backend 27 archivos / 230 pruebas; frontend 20 archivos / 33 pruebas; `tsc`, builds, ESLint focalizado y `migrate diff` OK; validación manual pendiente.
- [x] Última actualización anterior: Backoffice Fase D completado — usuarios con edición completa, filtros servidor y sucursal obligatoria para vender; descuentos con editor completo, filtro activo y CRUD en DataTable; notificaciones con paginación/filtro por tipo, badge desde `meta.unread` y productores reales `ORDER_CREATED`/`ORDER_UPDATED`; clientes con paginación real confirmada. Backend 27 archivos / 229 pruebas; frontend 18 archivos / 31 pruebas; `tsc`, builds y ESLint focalizado OK; validación manual pendiente.
- [x] Última actualización anterior: Backoffice Fase C completado — productos con búsqueda, filtro, orden y variantes expandibles; editor único producto-variantes con `AttributesEditor` tipado; borrado seguro con `PRODUCT_HAS_VARIANTS`/`VARIANT_IN_USE`; permiso y página `/branches` con reglas de desactivación; stock por sucursal/producto; rutas de stock con sucursal efectiva; transferencias con reclamo condicional e idempotencia. Backend 26 archivos / 224 pruebas; frontend 14 archivos / 27 pruebas; `tsc`, builds y ESLint focalizado OK; validación manual pendiente.
- [x] Última actualización anterior: Backoffice Fase B completado — filtros y acciones de pedidos con `ActionMenu` accesible, cierre atómico/idempotente, venta manual con sucursal obligatoria y stock validado, contrato de venta/PDF corregidos, página `/sales/:id`, conciliación enlazada a pedidos, estados parciales de pago/facturación y conversión WhatsApp → venta transaccional. Backend 25 archivos / 218 pruebas; frontend 13 archivos / 24 pruebas; `tsc`, builds y ESLint focalizado OK; validación manual pendiente.
- [x] Última actualización anterior: Backoffice Fase A completado — primitivas compartidas, Toast, Dialog/Drawer accesible, ConfirmDialog, DataTable TanStack, shell y navegación mobile responsive, route guards por permiso, conciliación y clientes migrados, 11 modales migrados y 11 pruebas frontend nuevas (19 totales). `tsc -b`, build y ESLint focalizado OK; validación manual pendiente.
- [x] Última actualización anterior: Slice 17 completado — SDK `facturas` 0.28.1 (ESM, Node ≥ 22) integrado como `ArcaBillingStrategy` con credenciales AR cifradas por tenant, input fiscal validado con `preview()` real, importes en centavos, store `arca_store` en Postgres para idempotencia/tickets WSAA, mapeo de los 4 resultados de ARCA, `assertBillingAllowed` por país, UI de facturación en configuración, `taxMetadata` de variante con `vatRate` para RI, retry `POST /api/orders/:id/billing/retry` + botón en el detalle de pedido. Backend 199 tests, builds backend/frontend, `tsc`, ESLint focalizado y `migrate diff` OK.
- [x] Última actualización anterior: relevamiento de LaPyme/facturas — proveedor, integración multitenant, requisitos por tenant AR y riesgos registrados en el plan.
- [x] Última actualización de código (Slice 16): marketplace filtrado por `country` solo con tenants activos, `GET /api/countries` con conteos, `PlatformHome` y `Marketplace` por país, rutas `/:countrySlug`, `/:countrySlug/:tenantSlug`, `.../catalogo` y `.../product/:id`, redirect legacy `/t/:tenantSlug`, `TenantProvider` validando país en `/tenant/[slug]/config`, links de Header/tarjetas/secciones con país y flujo público resolviendo el tenant desde el contexto validado (JWT o `X-Tenant-ID`) en vez del body. Backend 177 tests, builds backend/frontend, `tsc` y ESLint focalizado OK.

- [x] Refactor Omnicanal Unificado implementado y validado por API/E2E — schema `Order`/`Payment`/stock con reservas y baseline limpia aplicada; backend core, endpoints nuevos, POS modal, Órdenes con filtro por canal y Drawer reutilizando el detalle, pagos/logística/crédito/revocación, devoluciones parciales en UI, edición de ítems/precios WhatsApp con reserva transaccional, comprobante PDF desde la orden, Caja con exportación CSV y seed actualizado. Backend 19 archivos / 149 pruebas y frontend 25 archivos / 38 pruebas OK; `tsc --noEmit` backend, `tsc -b` frontend y builds OK; E2E API completo contra Docker (POS, web prepago/COD, WhatsApp, devoluciones/reembolsos, caja/CSV multimoneda con pendientes, checkout público, aislamiento y rutas legacy) OK; auditoría de crédito validada; imagen Docker frontend reconstruida y smoke HTTP/proxy/bundle OK; DB local reseedeada. Pendiente: validación visual manual en navegador, sandbox real de pagos/facturación y confirmación manual de checks.

Cuando el usuario solicite **"Actualizar progreso"**, comparar este checklist con el código actual y con la evidencia proporcionada. Cuando solicite **"Continuar con el Slice #"**, trabajar únicamente en ese slice, mantener los contratos anteriores y actualizar esta sección al terminar.
