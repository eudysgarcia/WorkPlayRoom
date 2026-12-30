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
| `GET /api/me/stats?game=` | Resultados en salas de un juego (`sopa-boba` por defecto, `suquika`, `cruzao`, `termine`, `bingo`, `quince` o `domino`) |
| `GET /api/daily/:game` | Ranking de hoy (`cruzao` o `termine`) e intento propio. La credencial es opcional |
| `POST /api/daily/:game/start` | Empieza el intento, o devuelve el que ya estaba abierto, con el reto |
| `POST /api/daily/:game/submit` | `{ day, answers }`. `accepted: false` si el crucigrama tiene errores: el intento sigue abierto |
| `GET /api/health` | Estado del servicio |

## WebSocket

Mensajes `{ "v": 1, "type", "payload" }` de hasta 2 KB. El texto `ping` recibe `pong`.

**Del cliente:** `room:join`, `session:resume` (equivalentes: entran o recuperan el sitio), `room:leave`, `room:update`, `room:kick`, `room:rematch`, `player:ready`, `player:unready`, `game:start`, `game:select` (Sopa Boba), `game:place` (Suquika), `game:word` (Cruzao), `stop:answers`, `stop:done`, `stop:mark` y `stop:next` (Termine), `bingo:mark` y `bingo:claim` (Bingo), `quince:move` (Quince: hasta 40 casillas tocadas), `domino:play` (Dominó: ficha y punta), `room:music` (Dominó, solo el anfitrión: canción de la lista, o `null` para quitarla), `reaction:send`.

**Del servidor**

| Evento | Destino | Contenido |
|---|---|---|
| `session:resume` | Uno | Instantánea completa: sala, tablero propio y hora del servidor |
| `room:update` | Todos | Estado público de la sala. En Dominó, `music` lleva la canción y la hora del servidor a la que empezó |
| `player:connected`, `player:disconnected` | Todos | Conexión de un jugador |
| `game:countdown` | Todos | Hora oficial de inicio |
| `game:start` | Uno | Su tablero y la lista de palabras, sin posiciones |
| `game:word-found` | Uno | Palabra confirmada y puntuación |
| `game:select` | Uno | Rechazo de una selección, con motivo |
| `game:placed` | Uno | Suquika: `correct`, `wrong` o `ignored`, con puntuación y errores. Repetir un error ya contado es `ignored` |
| `game:word-checked` | Uno | Cruzao: `correct`, `wrong` o `ignored`, con puntuación |
| `game:view` | Uno | Termine: fase, letra, hora de cierre y, con la ronda cerrada, las hojas de todos |
| `game:view` | Uno | Bingo: cartón propio, bolas que ya salieron, marcas y hora de la siguiente |
| `game:view` | Uno | Quince: el tablero del servidor, solo si un lote de toques no cuadra |
| `game:view` | Uno | Dominó: la mesa, las fichas propias y cuántas tienen los demás; todas las manos, solo al acabar la ronda |
| `game:progress` | Todos | Palabras y puntos por jugador |
| `game:player-finished`, `game:finish`, `game:results` | Todos | Cierre y clasificación |
| `room:rematch`, `reaction` | Todos | Revancha y emojis |
| `room:closed` | Todos o uno | Caducidad o expulsión |
| `error` | Uno | `code` y mensaje |

**Cierres:** 4000 sin latidos · 4001 abierto en otra pestaña · 4002 salida voluntaria · 4003 sala cerrada · 4004 rechazado · 4008 abuso.

## Estados

`WAITING ⇄ READY → COUNTDOWN → PLAYING → FINISHED → WAITING` (revancha). Desde `COUNTDOWN` se vuelve a `WAITING` si quedan menos de dos. Cualquiera puede acabar en `CANCELLED`.

Las rondas de Termine transcurren dentro de `PLAYING`: `letter → writing → closing → review → scores`, y vuelta a `letter`. Los mensajes `stop:*` llevan el número de ronda; los de otra ronda o fase se ignoran. `stop:done` admite `pass` para cerrar la hoja con huecos, y `stop:mark` pone 0, 25, 50 o 100 a una respuesta.
