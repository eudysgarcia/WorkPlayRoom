# Protocolo (versión 1)

Los contratos están en `packages/shared/src/events`; esta página los resume.

## HTTP

Requieren un `Origin` autorizado. La credencial va en `Authorization: Bearer <token>`. Los errores son `{ "error": { "code", "message" } }`.

| Petición | Uso |
|---|---|
| `POST /api/session` | Crea el invitado y entrega la credencial |
| `PUT /api/session` | Actualiza nombre y avatar |
| `POST /api/rooms` | Crea la sala (el evento `room:create`) |
| `GET /api/rooms/:code` | Vista previa; no exige credencial |
| `GET /api/rooms/:code/ws` | WebSocket, con los subprotocolos `sopaboba.v1` y `auth.<token>` |
| `GET /api/me/stats` | Resultados en salas |
| `GET /api/health` | Estado del servicio |

## WebSocket

Mensajes `{ "v": 1, "type", "payload" }` de hasta 2 KB. El texto `ping` recibe `pong`.

**Del cliente:** `room:join`, `session:resume` (equivalentes: entran o recuperan el sitio), `room:leave`, `room:update`, `room:kick`, `room:rematch`, `player:ready`, `player:unready`, `game:start`, `game:select`, `reaction:send`.

**Del servidor**

| Evento | Destino | Contenido |
|---|---|---|
| `session:resume` | Uno | Instantánea completa: sala, tablero propio y hora del servidor |
| `room:update` | Todos | Estado público de la sala |
| `player:connected`, `player:disconnected` | Todos | Conexión de un jugador |
| `game:countdown` | Todos | Hora oficial de inicio |
| `game:start` | Uno | Su tablero y la lista de palabras, sin posiciones |
| `game:word-found` | Uno | Palabra confirmada y puntuación |
| `game:select` | Uno | Rechazo de una selección, con motivo |
| `game:progress` | Todos | Palabras y puntos por jugador |
| `game:player-finished`, `game:finish`, `game:results` | Todos | Cierre y clasificación |
| `room:rematch`, `reaction` | Todos | Revancha y emojis |
| `room:closed` | Todos o uno | Caducidad o expulsión |
| `error` | Uno | `code` y mensaje |

**Cierres:** 4000 sin latidos · 4001 abierto en otra pestaña · 4002 salida voluntaria · 4003 sala cerrada · 4004 rechazado · 4008 abuso.

## Estados

`WAITING ⇄ READY → COUNTDOWN → PLAYING → FINISHED → WAITING` (revancha). Desde `COUNTDOWN` se vuelve a `WAITING` si quedan menos de dos. Cualquiera puede acabar en `CANCELLED`.
