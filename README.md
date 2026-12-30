# WorkPlayRoom

**[Jugar](https://eudysgarcia.github.io/WorkPlayRoom/)**

Juegos rápidos para la pausa, casi todos también en solitario, y en salas privadas de 2 a 8 personas, en tiempo real y sin registro.

- **Sopa Boba:** sopa de letras. Todos buscan las mismas palabras, cada quien en un tablero distinto y de dificultad equivalente.
- **Suquika:** sudoku con tres vidas o sin ellas, cinco niveles, notas, pistas y contrarreloj. En sala todos juegan el mismo tablero.
- **Cruzao:** crucigrama con pistas revisadas a mano, tres niveles, seis temas, ayudas, contrarreloj y reto diario con ranking.
- **Termine:** una letra, varias categorías y poco tiempo. Quien acaba grita «¡Terminé!» y la sala decide entre todos cuánto vale cada respuesta. También con reto diario.
- **Bingo:** las mismas 75 bolas para todos y un cartón para cada quien. Solo en sala: gana quien canta primero.
- **Quince:** el juego del 15. Desliza las fichas hasta ordenarlas, desde 3×3 hasta 10×10. En sala todos parten de la misma mezcla.
- **Dominó:** cinco modos (parejas dominicano, Pintintín, todos contra todos, mano a mano y americano) sobre una mesa en perspectiva. Contra la máquina, a tu ritmo, o en sala, donde ocupa las sillas vacías.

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
| `packages/engine` | Motor de Sopa Boba: diccionario, generación, dificultad y equidad. Sin dependencias |
| `packages/sudoku-engine` | Motor de Suquika: generador, técnicas, dificultad, notas y puntuación. Solo toma del anterior el generador de números al azar |
| `packages/crossword-engine` | Motor de Cruzao: banco de palabras y pistas, colocación, validación y puntuación |
| `packages/stop-game-engine` | Motor de Termine: categorías, letras, ejemplos y recuento |
| `packages/bingo-engine` | Motor de Bingo: cartones, sorteo y figuras |
| `packages/fifteen-engine` | Motor de Quince: mezclas con solución y deslizamientos |
| `packages/domino-engine` | Motor de Dominó: reparto, jugadas, tranque, premios y jugador automático |
| `packages/shared` | Contrato entre web y backend: esquemas, eventos y constantes |
| `apps/web` | React, Vite y Tailwind. Se publica en GitHub Pages |
| `apps/backend` | Cloudflare Workers, Durable Objects y D1 |
| `tests` | `unit`, `web`, `integration`, `multiplayer` y `e2e` |

## Documentación

[Especificación](docs/SPECIFICATION.md) · [Arquitectura](docs/ARCHITECTURE.md) · [Reglas del juego](docs/GAME-RULES.md) · [Protocolo](docs/PROTOCOL.md) · [Despliegue](docs/DEPLOYMENT.md) · [Estado y próximos pasos](docs/ROADMAP.md)
