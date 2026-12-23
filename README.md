# Sopa Boba

**[Jugar](https://eudysgarcia.github.io/SopaBoba/)**

Sopa de letras en español para jugar en solitario o en salas privadas de 2 a 8 personas, en tiempo real y sin registro. En cada sala todos buscan las mismas palabras, pero cada quien recibe un tablero distinto y de dificultad equivalente.

## Empezar

Necesitas Node 22.22 o superior y pnpm 12.

```bash
pnpm install
pnpm dev        # web en http://localhost:5173 y backend en http://localhost:8787
```

No hace falta cuenta de Cloudflare: el backend y su base de datos corren en local.

## Comandos

| Comando | Qué hace |
|---|---|
| `pnpm dev` | Migra la base local y levanta web y backend |
| `pnpm lint` · `pnpm typecheck` · `pnpm build` | Calidad y compilación |
| `pnpm test` | Motor, reglas, componentes y multijugador (backend real con WebSockets) |
| `pnpm test:e2e` | Navegador: escritorio, móvil y tableta |
| `pnpm browser` | Navegador en Docker, si a tu sistema le faltan las bibliotecas de Chromium. Luego: `PW_BROWSER_WS=ws://127.0.0.1:3177/ pnpm test:e2e` |

## Estructura

| Ruta | Contenido |
|---|---|
| `packages/engine` | Motor: diccionario, generación, dificultad y equidad. Sin dependencias |
| `packages/shared` | Contrato entre web y backend: esquemas, eventos y constantes |
| `apps/web` | React, Vite y Tailwind. Se publica en GitHub Pages |
| `apps/backend` | Cloudflare Workers, Durable Objects y D1 |
| `tests` | `unit`, `web`, `integration`, `multiplayer` y `e2e` |

## Documentación

[Especificación](docs/SPECIFICATION.md) · [Arquitectura](docs/ARCHITECTURE.md) · [Reglas del juego](docs/GAME-RULES.md) · [Protocolo](docs/PROTOCOL.md) · [Despliegue](docs/DEPLOYMENT.md) · [Estado y próximos pasos](docs/ROADMAP.md)
