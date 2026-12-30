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

**Varios juegos.** `config.game` identifica el juego de cada sala y no cambia mientras exista. Salas, reconexión, clasificación y registro son comunes; cada juego aporta su motor, su reparto (`rooms/deal.ts`), su mensaje de jugada y su pantalla. Para añadir otro: `GAME_IDS` y su configuración en `packages/shared`, `dealBoards` y una jugada en `Room`, y su entrada en `apps/web/src/features/games.ts`. Las salas y pestañas anteriores a WorkPlayRoom no llevan `game` y se tratan como Sopa Boba.

**Rutas.** Cada juego vive en `/<juego>` (`/cruzao`, `/termine`), como los anteriores, y no en `/games/<juego>`: así siguen valiendo los enlaces ya compartidos.

**Crucigramas.** Palabras y pistas salen de un banco escrito a mano (`bank.ts`) y otro generado de fuentes abiertas (`open-bank.ts`, 1,7 MB; el navegador lo descarga aparte, unos 600 kB comprimidos, al ir a jugar). No se llegó a un millón de pistas porque no existen tantas buenas: habría que rellenar con palabras sin uso o conjugaciones. `clueKey` recuerda las ya vistas. La partida individual guarda su tablero entero, y `generateCrosswordV1` conserva los de la versión anterior; solo se calcula la colocación, y `crosswordProblems` comprueba cada tablero antes de usarlo: numeración, cruces y que no se forme ninguna palabra sin pista. El servidor envía pistas y casillas; las respuestas, solo cuando cada persona las acierta.

**Rondas de Termine.** `stop-match.ts` lleva las fases (letra, escritura, cierre, revisión y puntos) dentro de `Room`, con la misma alarma que el resto. Los borradores llegan al servidor mientras se escribe, así que perder la conexión no pierde la hoja. Las respuestas ajenas solo se envían con la ronda cerrada.

**Puntos de Termine.** Los ponen los jugadores. Una lista nunca está completa e invalidaba respuestas buenas, como Bolt en películas; ahora solo sirve para descartar letras casi imposibles y dar ejemplos. Hay un único valor por respuesta, compartido por la sala, y cada cambio borra los «De acuerdo», para que nadie altere los puntos en el último momento.

**Sorteo del Bingo.** El orden de las 75 bolas se fija al empezar y se queda en el servidor, que envía cada una al salir (`bingo-match.ts`). Las marcas también se validan allí, así que un «¡Bingo!» solo vale con números que ya salieron. Si dos personas cantan casi a la vez, gana el mensaje que llega primero.

**Jugadas de Quince.** Las fichas se mueven al instante en el navegador y las casillas tocadas viajan en lotes cada 300 ms, para no chocar con el límite de 10 mensajes por segundo. El servidor las repite sobre su tablero (`slide-match.ts`), así que el resultado es suyo. Cada lote dice cuántos toques iban antes: si no cuadra, no se aplica y se devuelve el tablero bueno. Al reconectar, `stores/slides.ts` reenvía solo lo que faltaba. Un número de fichas en su sitio puede bajar: es el único juego en que el avance retrocede.

**Mesa de Dominó.** El servidor guarda las cuatro manos y envía a cada quien solo la suya; las demás se enseñan al acabar cada ronda (`domino-match.ts`). Una alarma marca el paso: juega la máquina, pasa quien no lleva, se reparte la siguiente mano o se juega por quien no llegó a tiempo. El motor es el mismo en el servidor y en la partida individual, y `viewFrom` decide qué ve cada silla. `RULES` describe cada modo (sillas, reparto, pozo, premios) y el resto del motor lo consulta. El puesto final cuenta también a la máquina (`rankTable`). La mesa se dibuja con transformaciones 3D de CSS, sin motor gráfico ni imágenes: las fichas se pintan al triple de su tamaño y se reducen, porque en perspectiva el navegador no afina las capas. La música (`Radio.tsx`) es lo único de la web que carga contenido de terceros, YouTube, y solo cuando alguien pone música. En sala, el servidor guarda solo el número de canción y la hora a la que empezó; cada navegador calcula por dónde va (`positionAt`) y corrige su reproductor si se desfasa (`RoomPlayer.tsx`).

**Retos diarios con ranking.** El reto sale del día UTC, sin guardarlo. `daily_attempts` admite un intento por invitado, juego y día; la hora de inicio, la corrección y los puntos son del servidor.

**Datos guardados en el navegador.** Cada almacén de `stores` lleva versión. Si cambia su forma, hay que subirla y escribir `migrate`: una partida antigua sin convertir rompe la pantalla en cada recarga.

**Sudokus de nivel alto.** Encontrar un tablero que exija X-Wing o XY-Wing puede llevar más de un segundo. `bank.ts` guarda 130 de cada nivel, y cada partida toma uno y cambia cifras, filas, columnas y orientación, lo que no altera su lógica.

**Clasificación de dificultad.** Un tablero pertenece a un nivel solo si necesita justo sus técnicas: si sale con las del nivel anterior, se descarta. Los tiempos estimados no están calibrados con personas reales.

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
- El repositorio es público, y con él el banco de Cruzao y las listas de Termine. En el reto diario alguien con conocimientos técnicos podría calcular la solución: el servidor impide falsear tiempo y puntos, no eso. En el de Termine, además, cuenta cualquier texto que empiece por la letra.
- El intento diario es por identidad de invitado: quien borra los datos del navegador recibe otra.
- Las filas de `players` y `daily_attempts` no caducan.
