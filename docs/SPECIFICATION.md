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

Fuera del alcance actual: cuentas, chat libre, otros idiomas y clasificación diaria en línea (las tablas ya existen).
