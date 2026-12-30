# Reglas de los juegos

# Sopa Boba

## Tablero

Las palabras se leen en línea recta, en las direcciones activas. Pueden cruzarse. Cada una aparece una sola vez y ninguna está contenida en otra. Se puede trazar desde cualquiera de los dos extremos.

En el tablero no hay tildes ni diéresis (ÁRBOL → ARBOL). La Ñ es una letra propia y se conserva.

| Dificultad | Tablero | Palabras | Direcciones |
|---|---|---:|---|
| Fácil | 8×8 | 5 | → ↓ |
| Media | 10×10 | 10 | → ↓ ↘ ↗ |
| Difícil | 12×12 | 12 | Las anteriores, ← ↑ |
| Experto | 15×15 | 20 | Las ocho |

A tu gusto: de 8×8 a 15×15, al menos dos direcciones y hasta una palabra por cada 6,6 casillas (15 en 10×10), con un máximo de 25.

## Puntos

| Letras | Puntos |
|---|---:|
| 3–4 | 10 |
| 5–6 | 20 |
| 7–8 | 30 |
| 9 o más | 40 |

## En solitario

- **Clásica:** encontrar todas, con o sin límite de tiempo.
- **Contrarreloj:** 3, 5 o 10 minutos. Al completar un tablero aparece otro.
- **Desafío diario:** el mismo tablero para todos según la fecha del dispositivo, con un solo intento por navegador.

## En sala (todos los juegos)

- **Carrera:** gana quien complete primero. Los demás siguen hasta que solo falte una persona o hasta los 20 minutos.
- **Puntuación:** gana quien sume más al acabar el tiempo. A igualdad, quien los alcanzó antes. Si persiste, comparten posición.

En ambas modalidades, cuando solo falta una persona por completar su tablero y las demás ya terminaron, la partida se acaba y esa persona queda detrás de quienes terminaron. Entre dos, acaba en cuanto una completa. Quienes abandonaron no cuentan para la espera; si nadie ha terminado, quien queda puede seguir jugando.

Quien sale o pasa 60 segundos sin conexión queda como abandonado, detrás de los demás. Quien ya completó su tablero conserva su resultado.

El anfitrión configura, expulsa e inicia. Si se va, pasa el mando a otra persona. La revancha la pide cualquiera y la acepta el anfitrión; usa tableros y palabras nuevos.

# Suquika

Sudoku clásico de 9×9. Todos los tableros tienen una sola solución y se resuelven razonando, sin probar suerte.

| Nivel | Pistas | Técnica más avanzada que exige |
|---|---:|---|
| Fácil | 42 | Casilla o sitio único |
| Media | 33 | Casilla o sitio único |
| Difícil | hasta 30 | Candidatos alineados, línea y bloque, parejas |
| Experto | hasta 28 | Tríos, X-Wing |
| Extremo | hasta 28 | XY-Wing, pez espada |

## Con vidas o sin ellas

Se elige antes de empezar, en solitario y en salas. **Con tres vidas**, que es lo normal:

- Cada número que no coincide con la solución gasta una vida. Al tercer error se acaba.
- Borrar o deshacer no la devuelve; repetir el mismo número en la misma casilla no gasta otra.
- Las notas y las pistas no gastan vidas.
- En solitario se puede elegir ver los errores al verificar: se cobran entonces, o al llenar el tablero.

**Sin vidas** los errores se cuentan, pero nadie queda fuera. En solitario siguen restando puntos y los récords van aparte. En sala solo son informativos.

## En solitario

**Individual** se puede dejar y retomar; su reloj solo corre con la partida a la vista. **Contrarreloj** (3, 5 o 10 minutos) empieza tras la cuenta atrás y no se detiene.

Hay tres pistas por partida: anotar candidatos (−5 % de la base), explicar el siguiente paso (−10 %) o revelar la casilla (−20 %).

La puntuación (versión 1) parte de 500, 900, 1500, 2400 o 3500 según el nivel. Suma hasta un 50 % por tiempo, 5 puntos por cada acierto de la mejor racha, un 20 % sin errores y un 10 % sin pistas; cada error resta un 15 %. Sin completar solo cuenta el avance, hasta un 30 %.

## En sala

Todos reciben el mismo tablero y ven el avance de los demás, nunca sus números. En sala los errores se muestran siempre al momento y no hay pistas.

- **Carrera:** gana quien complete primero. Quien se queda sin vidas va detrás de quien sigue en pie; si solo queda una persona en pie, gana. Límite de 60 minutos.
- **Puntuación** (5, 10 o 15 minutos): 10 puntos por casilla. Quien se queda sin vidas conserva sus puntos.

# Cruzao

Crucigrama en español. Las tildes no se escriben; la Ñ es una letra propia.

| Nivel | Tablero máximo | Palabras |
|---|---|---:|
| Fácil | 9×9 | 7–8 |
| Media | 11×11 | 11–13 |
| Difícil | 13×13 | 15–18 |

## Pistas

Casi 30.000: unas 350 escritas a mano, y el resto, definiciones de Wikcionario y datos de Wikidata filtrados (`packages/crossword-engine/tools`). Cada crucigrama sale al azar.

- **En solitario** no vuelve una pista ya vista en ese navegador, tampoco en salas o en el reto diario, mientras queden nuevas que encajen. Con todos los temas son cientos de partidas; con un solo tema, entre unas 15 y unas 40, porque hay menos palabras. Después regresan primero las más antiguas.
- **En sala** no se repiten las de las últimas partidas de esa sala. El servidor no sabe qué vio cada persona fuera de ella.

## En solitario

**Individual** se puede dejar y retomar. **Contrarreloj** dura 3, 5 o 10 minutos.

Las ayudas restan puntos: comprobar la palabra (−10), revelar una letra (−20) o resolver la palabra (−50, y esa palabra no puntúa).

La puntuación (versión 1) da 10 puntos por letra de cada palabra resuelta, multiplicados por 1, 1,5 o 2 según el nivel. Al completar el tablero suma 200 por ese mismo factor, hasta un 50 % por rapidez y un 20 % si no hubo ayudas.

## En sala

Mismo crucigrama para todos, cada quien en su tablero y sin ayudas. La palabra se comprueba al llenarla y, si es correcta, vale 10 puntos por letra.

- **Carrera:** gana quien lo complete primero. Límite de 40 minutos.
- **Puntuación:** 3, 5 o 10 minutos.

## Reto diario

Dificultad media, sin ayudas y un intento. Cambia a medianoche UTC. El reloj no se detiene. Ordena por puntos y, a igualdad, por tiempo.

# Termine

Sale una letra y hay que escribir una respuesta por categoría que empiece por ella. Las tildes y las mayúsculas dan igual.

El juego no juzga si una respuesta existe ni si encaja en su categoría: eso lo decide la gente. Cada respuesta vale 0, 25, 50 o 100 puntos.

## En solitario

De 3 a 10 categorías, sin tiempo o en 60, 90 o 120 segundos. Al cerrar la hoja, cada quien se pone los puntos. De entrada, lo que empieza por la letra trae 100.

## En sala

De 3, 5 o 8 rondas. El anfitrión elige categorías (también inventadas), letras y ritmo.

1. Todos escriben a la vez. Nadie ve las respuestas ajenas.
2. Quien llena su hoja puede pulsar «¡Terminé!».
   - **Sin tiempo:** empieza un conteo del 1 al 10 y, al llegar a 10, se cierra la ronda.
   - **Con tiempo** (60, 90 o 120 s): a los demás les quedan 0, 5 o 10 segundos.
3. «No se me ocurre más» cierra la hoja propia con huecos y no inicia el conteo. Si todos cierran la suya, acaba la ronda. Una ronda sin tiempo en la que nadie termina se cierra a los 10 minutos.
4. La sala puntúa. Cualquiera pone o cambia los puntos de cualquier respuesta, y se ve quién los puso. La pantalla avisa si una respuesta se repite o no empieza por la letra, pero no le quita puntos.
5. La ronda se cierra cuando todo está puntuado y todos pulsan «De acuerdo». Cambiar un punto anula los acuerdos ya dados. A los 5 minutos se cierra sola, y lo que quede sin puntuar vale 0.

Las letras no se repiten. Gana quien sume más; los empates comparten posición.

## Reto diario

Una letra y seis categorías iguales para todos, 90 segundos y un intento. Como no hay nadie que puntúe, cada respuesta distinta que empieza por la letra vale 100. A igualdad, gana quien acabe antes.

# Bingo

Bingo de 75 bolas. Solo se juega en sala, de 2 a 8 personas: sin rivales no hay a quién ganarle.

Cada cartón tiene cinco números por columna (B 1–15, I 16–30, N 31–45, G 46–60, O 61–75) y la casilla del centro libre. Las bolas son las mismas para todos; los cartones, distintos.

| Para ganar | Casillas |
|---|---:|
| Línea: fila, columna o diagonal | 5 |
| Cuatro esquinas | 4 |
| Equis: las dos diagonales | 9 |
| Cartón lleno | 25 |

El anfitrión elige la figura y el ritmo: una bola cada 4, 6 o 9 segundos.

1. Cada quien marca a mano los números que van saliendo. Uno que no ha salido no se puede marcar.
2. Gana la primera persona que pulsa «¡Bingo!» con la figura marcada. Tenerla y no cantarla no sirve.
3. Quien canta sin tener bingo espera dos bolas para volver a cantar.
4. El primer bingo acaba la partida. Los demás se ordenan por lo cerca que quedaron y, a igualdad, por quién llegó antes.
5. Si salen las 75 y nadie canta en 30 segundos, termina sin bingo.

# Quince

El juego del 15: fichas numeradas y un hueco. Hay que dejarlas en orden, fila a fila, con el hueco al final. Tableros desde 3×3 hasta 10×10; el clásico es 4×4.

- Se toca una ficha de la fila o la columna del hueco y se desliza junto con las que haya en medio. También valen las flechas del teclado.
- Cada ficha desplazada cuenta como un movimiento.
- Las fichas que están en su sitio se ven moradas.
- Todas las mezclas tienen solución y ninguna viene casi hecha.

**En solitario** se juega contra el mejor tiempo propio en cada tamaño. El reloj se detiene al dejar la partida. No hay puntos.

**En sala** todos parten de la misma mezcla y gana quien la ordena primero. Cuando solo falta una persona, la partida acaba y queda última. Si se agota el tiempo (40 minutos hasta 5×5, 80 en 6×6 y 7×7, dos horas desde 8×8), gana quien tenga más fichas en su sitio.

# Dominó

Fichas de doble seis. Se juega hacia la derecha. En todos los modos:

1. La primera mano la abre, con esa ficha, quien tenga el doble más alto que se repartió. Las demás las abre, con la que quiera, quien ganó la anterior.
2. Quien lleva una ficha que encaje tiene que jugar. Quien no lleva, roba si hay pozo y, si no, pasa. El juego lo hace solo.
3. La mano acaba cuando alguien se queda sin fichas (**dominó**) o cuando nadie puede jugar (**tranque**).
4. Quien gana la mano se anota todo lo que quedó en las manos.

| Modo | Sillas | Fichas | Pozo | Meta habitual | Premios |
|---|---|---|---|---|---|
| En parejas | 4, dos contra dos | 7 | No | 200 | Capicúa, paso corrido, pase de salida |
| Pintintín | 3, por libre | 7 (sobran 7, tapadas) | No | 150 | Capicúa, paso corrido, pase de salida |
| Todos contra todos | 4, por libre | 7 | No | 200 | Capicúa, paso corrido |
| Mano a mano | 2 | 7 | 14 | 100 | Capicúa |
| Americano | 4, por libre | 5 | 8 | 150 | No tiene |

La meta se puede poner en 100, 150 o 200.

**Tranque.** En parejas se comparan solo quien trancó y quien tiene a su derecha. Por libre gana quien menos puntos tenga en toda la mesa. El empate es de quien trancó o, si no está en él, de quien le siga.

**Premios**, de 30 puntos cada uno y opcionales:

- **Capicúa:** la última ficha no es doble y servía para las dos puntas, que tenían números distintos.
- **Paso corrido:** los demás pasan y vuelve a jugar quien puso la ficha. Un tranque no cuenta.
- **Pase de salida:** en parejas, la ficha de salida hace pasar a quien sigue y el compañero sí lleva. En Pintintín se cobra por cada rival que pasa, y entonces no se suma además el paso corrido.

Un premio no puede ganar la partida: si llevaría a la meta, sale tachado en la hoja y no suma.

**Americano.** Si tras jugar las puntas suman un múltiplo de cinco, se anota esa suma; un doble en la punta cuenta por sus dos caras. El primer doble abre en cruz: con ficha a los dos lados, también se juega por arriba y por abajo. Quien cierra la mano se anota lo que quedó en las demás, menos lo suyo si fue tranque, redondeado a cincos. La mano se juega entera: si varias personas pasan la meta, gana la que más tenga y, si empatan, se juega otra.

Las reglas cambian de una mesa a otra. Se siguieron las guías de RDomino ([reglas](https://rdomino.com/reglas), [modos](https://rdomino.com/modos-de-juego)) y [FichaFlow](https://fichaflow.com/learn/guide), y para el americano, [All Fives](https://www.dominoesrules.com/all-fives-dominoes-rules/). Son decisiones del proyecto: el reparto de cinco fichas y la partida de cuatro en el americano, el tranque del Pintintín y que sus premios de salida no se junten con el paso corrido.

**En solitario** la máquina ocupa las demás sillas y se elige su ritmo. El récord de cada modo y meta es la victoria más rápida.

**En sala** caben tantas personas como sillas tenga el modo, y la máquina ocupa las vacías. En parejas, el anfitrión elige quién va con quién. Hay 15, 30 o 60 segundos por turno; al agotarse, juega la máquina por esa persona. Si alguien se va, la máquina sigue en su silla y cuenta como abandono. El puesto final se cuenta con toda la mesa, también con la máquina.

La máquina no hace trampa: decide solo con sus fichas, las de la mesa y los números que cada quien demostró no llevar.

**Música.** Hay una lista de clásicos que suena desde el reproductor oficial de YouTube. En solitario la pone cada quien; en sala la elige el anfitrión y suena la misma, por el mismo segundo, para todos. Quien no la quiera la silencia en su equipo, y su navegador lo recuerda. También se pueden poner canciones propias, que suenan solo para esa persona y no se suben a ningún sitio. En el proyecto no hay archivos de audio.
