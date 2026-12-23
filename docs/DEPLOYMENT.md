# Despliegue

La web y el backend se publican por separado. La web funciona sin backend, pero solo para jugar en solitario.

## 1. Backend en Cloudflare (una vez)

```bash
cd apps/backend
pnpm exec wrangler login
pnpm exec wrangler d1 create sopa-boba     # copia el database_id en wrangler.toml
pnpm db:remote                             # crea las tablas
pnpm run deploy                            # muestra la URL https://sopa-boba.sopa-backend.workers.dev
```

En cada actualización repite `pnpm db:remote` si hay migraciones nuevas, y **antes** que `pnpm run deploy`.

La versión con Suquika, Cruzao y Termine necesita `0002_games_by_type.sql` y `0003_daily_attempts.sql`. El orden es migraciones, backend y web: la web nueva usa mensajes que el backend anterior no conoce.

Si tu acceso tiene varias cuentas de Cloudflare, exporta antes `CLOUDFLARE_ACCOUNT_ID`.

El `database_id` no es un secreto y se versiona. `ALLOWED_ORIGINS`, en `wrangler.toml`, debe contener el origen de la web (`https://eudysgarcia.github.io`, sin ruta). Los orígenes `localhost` incluidos permiten probar la web local contra producción; quítalos si no lo necesitas.

## 2. Web en GitHub Pages (una vez)

1. En **Settings → Pages**, elige **GitHub Actions** como origen.
2. En **Settings → Secrets and variables → Actions → Variables**, crea:
   - `VITE_API_URL` = `https://sopa-boba.sopa-backend.workers.dev`
   - `VITE_WS_URL` = `wss://sopa-boba.sopa-backend.workers.dev`
3. Haz push a `main`. La web queda en `https://eudysgarcia.github.io/WorkPlayRoom/`.

La ruta sale del nombre del repositorio; si lo renombras, no hay que tocar código.

## 3. Despliegue automático del backend (opcional)

Añade los secretos `CLOUDFLARE_API_TOKEN` (plantilla «Edit Cloudflare Workers» con permiso de edición de D1) y `CLOUDFLARE_ACCOUNT_ID`, y la variable `DEPLOY_BACKEND` = `true`.

## Comprobación

- `https://sopa-boba.sopa-backend.workers.dev/api/health` responde `{"ok":true}`.
- Recorridos automáticos contra producción: `E2E_BASE_URL=https://eudysgarcia.github.io/WorkPlayRoom/ pnpm test:e2e multiplayer`.
- Crea una sala, abre el enlace en un teléfono con datos móviles y termina una partida.
- La partida aparece en **Estadísticas → En salas**.

## Entornos

| Entorno | Configuración |
|---|---|
| Desarrollo | `apps/web/.env.development` |
| Preview y pruebas E2E | `apps/web/.env.e2e` |
| Producción | Variables del repositorio, vía `deploy-web.yml` |
