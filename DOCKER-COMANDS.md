# Comandos Docker — whatsapp-catalog

Compose siempre con `--env-file .env.docker` para cargar JWT y Postgres.

Contenedores: `catalog_postgres` · `catalog_backend` · `catalog_frontend`

---

## Reset completo

```bash
./reset-docker.sh
```
Baja servicios, opcionalmente borra el volumen de Postgres, rebuild, migraciones y seed. Login: `admin@demo.com` / `123456`.

---

## Levantar / bajar

```bash
docker-compose --env-file .env.docker up -d
```
Arranca los 3 servicios en background (sin rebuild).

```bash
docker-compose --env-file .env.docker up --build -d
```
Rebuild de imágenes y arranque.

```bash
docker-compose --env-file .env.docker down
```
Para y elimina contenedores. **No** borra el volumen de Postgres.

```bash
docker-compose --env-file .env.docker ps
```
Estado de los servicios.

---

## Logs

```bash
docker logs catalog_backend
```
Logs del API (Next.js / Prisma / errores 500).

```bash
docker logs -f catalog_backend
```
Logs en vivo (Ctrl+C para salir).

```bash
docker logs --tail 100 catalog_backend
```
Últimas 100 líneas.

```bash
docker logs catalog_frontend
```
Logs de nginx (SPA).

```bash
docker logs catalog_postgres
```
Logs de PostgreSQL.

```bash
docker-compose --env-file .env.docker logs -f
```
Logs de todos los servicios a la vez.

---

## Recrear un contenedor

```bash
docker-compose --env-file .env.docker up -d --force-recreate backend
```
Recrea solo el backend (útil si cambiaste env / JWT, sin rebuild).

```bash
docker-compose --env-file .env.docker up -d --force-recreate --build backend
```
Rebuild + recreate del backend.

```bash
docker-compose --env-file .env.docker up -d --force-recreate --build frontend
```
Rebuild + recreate del frontend (necesario si cambió `VITE_API_URL` o código Vite).

```bash
docker restart catalog_backend
```
Reinicia el proceso sin recrear el contenedor.

---

## Entrar a un contenedor

```bash
docker exec -it catalog_backend sh
```
Shell en el backend.

```bash
docker exec -it catalog_postgres psql -U devuser -d catalogdb
```
Cliente SQL de Postgres.

```bash
docker exec catalog_postgres psql -U devuser -d catalogdb -c 'SELECT id, email, role FROM "User";'
```
Consulta puntual (usuarios seed).

---

## Seed / migraciones

```bash
docker exec -i catalog_postgres psql -U devuser -d catalogdb -v ON_ERROR_STOP=1 < seed-docker.sql
```
Vuelve a sembrar datos (TRUNCATE + inserts). No borra el volumen.

```bash
docker exec -i catalog_postgres psql -U devuser -d catalogdb < backend/prisma/migrations/20260908120000_init/migration.sql
```
Aplica a mano la migración init (solo si la tabla aún no existe).

---

## Volúmenes

```bash
docker volume ls
```
Lista volúmenes.

```bash
docker-compose --env-file .env.docker down
docker volume rm whatsapp-catalog_postgres_data
```
Borra la base. El próximo `up` arranca Postgres vacío.

---

## Diagnóstico rápido

```bash
curl -i http://localhost:3000/api/auth/login
```
Debe responder el backend (método GET → 405 de Next es normal; POST es el login).

```bash
curl -i -X POST http://localhost:80/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@demo.com","password":"123456"}'
```
Login vía nginx (mismo path que el browser).

```bash
docker inspect catalog_backend --format '{{range .Config.Env}}{{println .}}{{end}}' | grep JWT
```
Verifica que el backend tenga `JWT_ACCESS_SECRET` (no vacío).

---

## Multi-dominio, Nginx y Dokploy

Nginx dentro del contenedor `frontend` sirve la SPA y proxya por la red interna de Docker:

- `^~ /api/` → `http://backend:3000`
- `^~ /uploads/` → `http://backend:3000`
- `client_max_body_size 6m` para uploads de imágenes.

### Variables relevantes en Dokploy

Backend:

- `MAIN_DOMAIN=tuplataforma.com` (resolución de subdominios `tenant.tuplataforma.com` por `slug`)
- `UPLOAD_DIR=/app/uploads`
- `STORAGE_DRIVER=local|cdn`
- `APP_PUBLIC_URL=` (vacío devuelve `/uploads/...` relativo; si se define, URLs absolutas)
- `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_PUBLIC_URL`, opcionales `S3_REGION`, `S3_FORCE_PATH_STYLE`

Frontend (build args):

- `VITE_API_URL=/api`
- `VITE_MAIN_DOMAIN=tuplataforma.com`

### Volumen persistente

Montar un volumen persistente de Dokploy en el servicio backend en:

```text
/app/uploads
```

En Docker local el volumen se declara como `uploads_data` en `docker-compose.yml`.

### DNS y TLS en Dokploy

1. Apuntar `tuplataforma.com`, `www.tuplataforma.com` y el wildcard `*.tuplataforma.com` (registro A o CNAME según el proveedor DNS) al VPS/Dokploy.
2. Configurar en el servicio frontend los dominios `tuplataforma.com`, `www.tuplataforma.com` y `*.tuplataforma.com`; emitir certificado wildcard o certificados por host según soporte de Dokploy/Traefik.
3. Para un dominio propio (`mitienda.com`), el tenant lo configura en `Configuración → Dominio`, apunta su DNS al VPS y se agrega el dominio al servicio frontend en Dokploy para emitir TLS.
4. Nginx usa `server_name _;` y no necesita cambios por tenant: recibe el `Host` reenviado por Dokploy y el backend resuelve el tenant por `GET /api/public/tenants/resolve?host=...`.

### Verificación rápida local

```bash
docker-compose --env-file .env.docker up -d --build backend frontend
curl -i http://localhost/
curl -i http://localhost/api/countries
curl -i http://localhost/uploads/archivo.webp
```

El frontend debe exponer el storefront en la raíz solo cuando el host sea un dominio propio o subdominio de `MAIN_DOMAIN`; en `localhost` o `tuplataforma.com` se mantiene el marketplace y el backoffice.
