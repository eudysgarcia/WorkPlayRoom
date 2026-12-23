# Estado y próximos pasos

| Fase | Estado |
|---|---|
| 1. Inicialización | Hecha |
| 2. Diseño | Hecha |
| 3. Motor | Hecha |
| 4–5. En solitario | Hecha |
| 6. Backend | Hecha en local |
| 7. Multijugador | Hecha en local |
| 8. Persistencia | Hecha en local |
| 9. Pruebas | Hecha: Chromium en escritorio, móvil y tableta |
| 10. Despliegue | Workflows listos; falta publicar ([pasos](DEPLOYMENT.md)) |

## Pendiente

1. Publicar y probar en producción con teléfonos reales, Safari incluido.
2. Calibrar los pesos de dificultad con los tiempos que se acumulen en `game_results`.
3. Clasificación diaria en línea sobre `daily_challenges` y `daily_results`.
4. Caducidad para invitados sin actividad.
