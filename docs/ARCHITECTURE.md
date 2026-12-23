# Arquitectura

```
Navegador (GitHub Pages) ──HTTPS──▶ Worker ──RPC──▶ Durable Object (una por sala)
          └───────────────WSS─────▶ Worker ──fetch─▶        │
                                      └──────▶ D1 ◀─────────┘ resultados
```

- **Worker** (`src/index.ts`): CORS, límites por IP, autenticación y validación. No guarda estado.
- **Sala** (`src/rooms`): `room.ts` contiene las reglas y no conoce Cloudflare: recibe la hora y devuelve efectos. `room-object.ts` traduce sockets, alarmas y almacenamiento a esas reglas.
- **Motor** (`packages/engine`): lo usan el backend (salas) y la web (solitario).

## Decisiones

**Motor en su propio paquete.** La especificación lo situaba en `backend/src/word-engine`, pero el juego en solitario corre en un sitio estático y necesita el mismo código.

**Estado y reinicios.** Cada cambio se escribe en el almacenamiento de la sala antes de que el runtime libere los mensajes. Los temporizadores son una única alarma que se recalcula con `nextDeadline()`; ninguna regla depende de `setTimeout`. Al despertar, la sala compara los jugadores «conectados» con los sockets reales.

**Hibernación.** Se usa `acceptWebSocket`; los latidos (`ping`/`pong`) los responde el runtime sin despertar la sala. Una alarma cada 90 s cierra conexiones muertas. El margen supera 60 s porque los navegadores ralentizan las pestañas ocultas.

**Inicio simultáneo.** Los tableros se generan y validan antes de la cuenta atrás, pero se envían al empezar: nadie puede leer el suyo antes. `startedAt` es el instante real del cambio de estado, igual para todos.

**Equidad.** Todos los tableros de una partida usan las mismas palabras y el mismo reparto de orientaciones. Se generan candidatos por rondas y se elige el grupo de dificultad más próxima; si no entra en `FAIRNESS_TOLERANCE` (6 %) tras seis rondas, se admite hasta el doble y se marca. Más allá, la partida no empieza y se pide cambiar la configuración. Los pesos de dificultad son heurísticos: no están calibrados con tiempos de personas reales.

**Sesión.** `POST /api/session` entrega una credencial aleatoria de 256 bits; en D1 solo queda su SHA-256. En el WebSocket viaja como subprotocolo, porque el navegador no permite cabeceras y en la URL acabaría en registros.

**Códigos.** Seis caracteres sin símbolos confundibles (≈594 millones), no cinco como en el ejemplo inicial, con 60 consultas por minuto e IP. Ese límite es aproximado y por centro de datos de Cloudflare.

**Pruebas del backend.** Corren contra `wrangler dev` con WebSockets reales, no contra simulaciones, e incluyen matar el proceso a mitad de partida. Los límites de peticiones se amplían en pruebas, salvo en la que los comprueba.

**TypeScript 6.0.** `typescript-eslint` todavía no admite la versión 7.

## Límites conocidos

- El diccionario viaja en la web, como en cualquier sopa de letras con la lista a la vista. Un programa que lea el tablero propio puede resolverlo; el servidor impide falsear puntos o ver tableros ajenos, no jugar con ayuda automática.
- El modo solitario se valida en el navegador: sus récords son locales.
- Las filas de `players` no caducan.
