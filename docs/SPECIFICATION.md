# Especificación

Qué debe cumplir el producto y dónde se comprueba.

| # | Criterio | Prueba |
|---|---|---|
| 1–2 | Abrir el enlace y entrar sin registro | `e2e/multiplayer` |
| 3 | Jugar solo: clásica, contrarreloj, récords | `e2e/solo` |
| 4–6 | Crear sala, invitar y unirse | `e2e/multiplayer` |
| 7 | De 2 a 8 jugadores; el noveno se rechaza | `multiplayer/game` |
| 8–9 | Tableros distintos, mismas palabras, dificultad equilibrada | `unit/engine`, `multiplayer/game` |
| 10 | Carrera y puntuación | `multiplayer/game` |
| 11 | Puntuación decidida por el servidor | `multiplayer/game`, `integration/security` |
| 12 | Reconexión, incluso tras reiniciar el servidor | `multiplayer/*`, `e2e/multiplayer` |
| 13 | Revancha con tableros nuevos | `multiplayer/game`, `e2e/multiplayer` |
| 14 | Resultados y desempates | `unit/room` |
| 15 | Web bajo un subdirectorio, como en GitHub Pages | Todas las E2E |
| 16 | Backend en Cloudflare | E2E contra el sitio publicado (`E2E_BASE_URL`) |

## Suquika

| Criterio | Prueba |
|---|---|
| Tableros válidos, con una sola solución, en cinco niveles verificables | `unit/sudoku` |
| Cada técnica declarada aparece y nunca descarta la respuesta | `unit/sudoku` |
| Notas, deshacer, borrar, pistas y recuperación | `unit/sudoku`, `e2e/suquika` |
| Tres vidas o ninguna, sin cobrar dos veces el mismo error | `unit/room`, `e2e/suquika` |
| Contrarreloj | `e2e/suquika` |
| Duelo y sala: mismo tablero, reconexión, resultados en el servidor | `unit/room`, `multiplayer/suquika`, `e2e/suquika` |
| Cabe en móvil, tableta y escritorio; teclado | `e2e/layout`, `e2e/suquika` |

## Cruzao y Termine

| Criterio | Prueba |
|---|---|
| Crucigramas válidos en cada nivel y tema | `unit/crossword` |
| Escribir, deshacer, ayudas, recarga y contrarreloj | `e2e/cruzao-termine` |
| Letras, y ninguna respuesta invalidada por una lista | `unit/stop-game` |
| Fases, conteo a diez, puntos puestos por la sala, mensajes tardíos o repetidos y desconexión | `unit/rounds`, `multiplayer/rounds` |
| Ni soluciones ni respuestas ajenas antes de tiempo | `unit/rounds`, `multiplayer/rounds` |
| Reto diario con un intento y ranking | `multiplayer/rounds`, `e2e/cruzao-termine` |
| Cabe en móvil, tableta y escritorio | `e2e/layout` |

## Bingo

| Criterio | Prueba |
|---|---|
| Cartones, sorteo y figuras correctos | `unit/bingo` |
| Mismas bolas, y las que faltan nunca salen del servidor | `unit/bingo`, `multiplayer/bingo` |
| Gana quien canta primero; cantar en falso hace esperar | `unit/bingo`, `e2e/bingo` |
| Reconexión y registro | `unit/bingo`, `multiplayer/bingo` |
| Cabe en móvil, tableta y escritorio | `e2e/layout` |

## Quince

| Criterio | Prueba |
|---|---|
| Mezclas con solución en los ocho tamaños y deslizamientos | `unit/quince` |
| Misma mezcla para todos, orden de llegada y tiempo agotado | `unit/quince`, `e2e/quince` |
| Lotes repetidos o imposibles, cortes de red y registro | `unit/quince`, `web/slides`, `multiplayer/quince` |
| Teclado, recarga, continuar y récord | `e2e/quince` |
| Cabe en móvil, tableta y escritorio | `e2e/layout` |

## Dominó

| Criterio | Prueba |
|---|---|
| Los cinco modos: reparto, salida, turnos, pozo, cruz, tranque, premios y cuentas | `unit/domino` |
| La máquina no mira fichas ajenas y supera a quien juega al azar | `unit/domino` |
| Parejas, manos ocultas, tiempo por turno, abandono y victoria | `unit/domino-room`, `e2e/domino` |
| Reconexión y registro | `multiplayer/domino` |
| Partida individual, récord por modo, partidas guardadas de antes y fichas sin pisarse en la mesa | `web/domino`, `e2e/domino` |
| Cabe en móvil, tableta y escritorio | `e2e/layout` |

Fuera del alcance actual: cuentas, chat libre, otros idiomas y clasificación diaria en línea de Sopa Boba y Suquika.
