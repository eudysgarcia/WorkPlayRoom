# Estado y próximos pasos

| Fase | Estado |
|---|---|
| 1. Inicialización | Hecha |
| 2. Diseño | Hecha |
| 3. Motor | Hecha |
| 4–5. En solitario | Hecha |
| 6. Backend | Hecha |
| 7. Multijugador | Hecha |
| 8. Persistencia | Hecha |
| 9. Pruebas | Hecha: Chromium en escritorio, móvil y tableta |
| 10. Despliegue | Publicado el 2026-12-23 en [eudysgarcia.github.io/WorkPlayRoom](https://eudysgarcia.github.io/WorkPlayRoom/), con las E2E en verde contra producción |

## Pendiente

1. Probar con teléfonos reales, Safari incluido.
2. Calibrar los pesos de dificultad con los tiempos que se acumulen en `game_results`.
3. Clasificación diaria en línea sobre `daily_challenges` y `daily_results`.
4. Caducidad para invitados sin actividad.

## Suquika

| Fase | Estado |
|---|---|
| 1. Motor | Hecha |
| 2. Individual | Hecha |
| 3. Notas, pistas, deshacer, persistencia y tres vidas | Hecha |
| 4. Dificultades, puntuación y contrarreloj | Hecha |
| 5. Desafío diario (UTC) y clasificación | Pendiente |
| 6. Duelo | Hecha, para 2 a 8 personas |
| 7. Cooperativo | Pendiente |
| 8. Eventos arcade y logros | Pendiente |
| 9. XP, temporadas, grupos y rankings | Pendiente: esos sistemas aún no existen en WorkPlayRoom |

También falta: estadísticas ampliadas (promedios, partidas sin errores), repetir número y música opcional.

## Cruzao y Termine

| Fase | Estado |
|---|---|
| 1. Catálogo | Hecha |
| 2–3. Cruzao: motor e individual | Hecha |
| 4. Cruzao: reto diario y contrarreloj | Hecha |
| 5–6. Termine: motor e individual | Hecha |
| 7. Termine: duelo y salas | Hecha, para 2 a 8 personas. Cruzao también tiene salas |
| 8. Reto diario y cooperativo | Diario hecho en los dos. Cooperativo pendiente |
| 9. Integración arcade | Hecho: estadísticas, historial, avatares y ranking del día. Pendiente: XP, logros, recompensas y rankings globales, que no existen en la plataforma |
| 10. Calidad y producción | Pruebas hechas. Publicada el 2026-12-23 |

También falta: puntuar por velocidad de respuesta en Termine, moderar los apodos del ranking y ampliar el banco de pistas.

## Bingo

Hecho para salas de 2 a 8 personas. Posibles ampliaciones: varios cartones por persona y premios encadenados (línea y después cartón lleno).

## Quince

Hecho en solitario y en salas. Sin reto diario por decisión del proyecto; si se añade, el servidor debe validar las jugadas del intento.

## Dominó

Hecho contra la máquina y en salas, en cinco modos. Posibles ampliaciones: «el 24», cuando se confirmen sus reglas; americano en parejas o de dos; elegir el valor de cada premio, y contar la lisa como partida doble.
