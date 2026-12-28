# El narrador · mapa de situaciones

Qué evento real de cada juego dispara cada una de las 31 situaciones de `frases.json`. Los textos salen solo de ese fichero; el código (`src/core/relato.ts`) pone los identificadores, elige la frase y lleva la cuenta de lo ya dicho. Los eventos se toman del estado de la partida, nunca del texto de la pantalla.

## Cuándo habla

- El ajuste **Voz** tiene tres valores: «Relata con móviles» (de serie), «Solo lo importante» y «Callada».
- El narrador solo relata cuando la partida se juega **con móviles** y el ajuste está en «Relata con móviles». Con el mando, o con «Solo lo importante», la voz dice lo mismo que decía antes de este cambio.
- «Voces claras» sigue igual: voz más alta y ambiente más bajo.

## Cómo elige la frase

- **Jugadas y turnos (lo frecuente):** solo frases cortas. Dos de cada tres, de tono neutro; una de cada tres, pícara o emocionante. En los turnos, una de cada cuatro.
- **Momentos señalados** (final de palabra, acusación resuelta, pronóstico, cambio de líder, victoria…): frases largas o favoritas.
- **Sin repetir:** cada situación lleva su montón. Una frase no vuelve hasta que se han gastado las demás, y nunca dos veces seguidas. Los montones duran mientras la app esté abierta.
- **Primero el dato:** si la frase no lo lleva, se añade uno corto y público («Salen 2», «Con el siete de oros», «12 puntos»).
- **Broma recurrente:** una por sesión, elegida al empezar la primera partida. Sus tres pasos salen en orden y solo en su situación; si la situación del medio no llega, el remate no se fuerza.
- **Prioridades:** un resultado se dice al momento. Una jugada o un aviso de turno espera a que acabe la frase en curso; solo espera una, y si lleva más de 8 segundos esperando se descarta. Al silenciar, salir o cambiar de mesa se calla y el ambiente recupera su volumen.

## Situaciones generales

| Id | Situación | Evento real | Dónde |
|---|---|---|---|
| `empieza` | Empieza la partida | Primer turno de una partida recién creada (no al retomar una guardada) | Todos los juegos con aviso de turno |
| `turno` | Turno | El turno pasa a una persona. No se repite al volver de una pausa ni al reconectar un móvil; a la máquina no se la llama | Ahorcado, Escoba, Cinquillo, Chinchón, Tute, Pocha, Siete y media, Hundir la flota, Dominó, Parchís, Oca, Damas, Cuatro en raya, Damas chinas, Póker de dados. En El Mentiroso sigue el aviso propio, que además dice lo anunciado |
| `acierto` | Acierto | Disparo que toca un barco (una de cada tres veces, tras el dato) | Hundir la flota |
| `fallo` | Fallo | Disparo al agua (una de cada tres veces, tras el dato) | Hundir la flota |
| `rachaAciertos` | Racha de aciertos | Tercer acierto seguido del mismo jugador, y luego cada tres | Ahorcado, Hundir la flota |
| `rachaFallos` | Racha de fallos | Tercer fallo seguido del mismo jugador, y luego cada tres | Ahorcado, Hundir la flota |
| `lider` | Cambio de líder | Al acabar una ronda, el primero en solitario es otro | Ahorcado por turnos, Pocha |
| `empate` | Empate | Al acabar una ronda, la cabeza pasa a estar empatada | Ahorcado por turnos, Pocha |
| `casi` | Victoria cercana | A un jugador le queda una carta | Cinquillo |
| `remontada` | Remontada desde el último puesto | Al acabar una ronda, quien iba último en solitario deja de serlo | Ahorcado por turnos, Pocha |
| `turnoLargo` | Turno largo | 30 segundos sin jugar. Una vez por turno, nunca en pausa, y con 90 segundos al menos entre dos recordatorios | Los mismos juegos que `turno` |
| `victoria` | Victoria | Diploma, cuando gana una sola persona | Todos los juegos con móviles |
| `ultimo` | Último puesto | Diploma, si el juego dice quién cierra la tabla en solitario y hay más de dos jugadores | Ahorcado por turnos |
| `final` | Final y revancha | Diploma, después de la victoria | Todos los juegos con móviles |

## Ahorcado

| Id | Situación | Evento real |
|---|---|---|
| `ahorcado.esta` | Letra presente | La letra sale una vez |
| `ahorcado.varias` | Letra repetida | La letra sale más de una vez (se añade cuántas) |
| `ahorcado.noEsta` | Letra ausente | La letra no está |
| `ahorcado.ultimoFallo` | Último fallo disponible | Tras un fallo, queda uno de margen |
| `ahorcado.pocas` | Pocas letras pendientes | Tras un acierto quedan dos letras distintas o menos; una vez por palabra |
| `ahorcado.adivinada` | Palabra adivinada | La palabra se completa (por turnos se dice antes quién la descubre) |
| `ahorcado.sinResolver` | Palabra sin resolver | Se acaba la figura |

## El Mentiroso

| Id | Situación | Evento real |
|---|---|---|
| `mentiroso.pillado` | Acusación acertada | Cubilete levantado tras una acusación y lo anunciado era mentira |
| `mentiroso.verdad` | Acusación equivocada | Cubilete levantado tras una acusación y lo anunciado era verdad |

Las dos se dicen después del resultado («Hay… Era mentira. La letra es para…»), con los dados ya a la vista. Además se relata, con el aviso de siempre, que alguien tira dentro o a la vista, mira o saca dados. Lo que hay dentro del cubilete no se dice nunca antes de levantarlo.

## Juegos de cartas

| Id | Situación | Evento real | Dónde |
|---|---|---|---|
| `cartas.recoge` | Recogida de cartas | Un jugador se lleva cartas de la mesa (se añade con qué carta) o gana la baza (en el Tute, con sus puntos) | Escoba, Tute, Pocha |
| `cartas.clavado` | Pronóstico exacto | Al acabar la ronda, solo un jugador ha hecho las bazas que pidió | Pocha |
| `cartas.desviado` | Pronóstico muy desviado | Al acabar la ronda nadie acierta y uno solo se desvía más que nadie, por dos bazas o más | Pocha |
| `cartas.sePasa` | Se pasa de siete y media | Un jugador se pasa | Siete y media |
| `cartas.burro` | Derrota en la ronda del Burro | El último en pulsar se lleva una letra (si con ella completa la palabra, vale el «¡Burro!» de siempre) | El Burro |

Lo demás de las cartas no tiene situación en el repertorio y se relata con el aviso de siempre, sin gracia: la carta que se echa o se deja en la mesa, lo que pide cada uno en la Pocha, robar del mazo o del descarte y tirar en el Chinchón, poner garbanzos, pedir y plantarse en Siete y media, pasar en el Cinquillo. Solo se nombran cartas que están boca arriba en la mesa.

## Juegos de rapidez (Todos a una y Sopa de letras, todos a la vez)

| Id | Situación | Evento real |
|---|---|---|
| `rapidez.primero` | Primer hallazgo | Primer hallazgo de la ronda |
| `rapidez.precipitado` | Fallo por precipitación | Un intento que no es acierto (se comenta uno de cada tres, no cada pulsación) |
| `rapidez.ultimo` | Último elemento | Tras un hallazgo queda uno solo por encontrar |

## La tarta del saber

No tiene situaciones propias. La voz lee cada pregunta con sus respuestas (ahí empieza a correr el tiempo), dice la buena y su curiosidad, quién acierta y quién gana porción, y acaba como mucho con un comentario del repertorio general.

| Id | Evento real |
|---|---|
| `empieza` | Primera vuelta de la ruleta |
| `lider`, `empate`, `remontada` | Cambia la cabeza por porciones y, a igualdad, por aciertos |
| `rachaAciertos`, `rachaFallos` | Tercer acierto o fallo seguido del mismo jugador, y luego cada tres |
| `acierto` | Acierta uno solo, sin ganar porción (una de cada tres veces) |
| `casi` | Un jugador consigue su quinta porción |
| `victoria`, `ultimo`, `final` | Diploma |

## A ciegas

No tiene situaciones propias. La voz dice de quién es cada dibujo, quién lo acierta y qué era, y a quién le toca «El lápiz loco». Nunca dice el objeto antes de tiempo. Tras la respuesta hay como mucho un comentario del repertorio general.

| Id | Evento real |
|---|---|
| `empieza` | Antes de la primera ronda |
| `acierto` | Un dibujo lo acierta uno solo (una de cada tres veces) |
| `lider`, `empate`, `remontada` | Cambia la cabeza por puntos al acabar una ronda |
| `victoria`, `ultimo`, `final` | Diploma |

## Última llamada

Sus frases están en `src/games/aeropuerto/frases.ts` y salen escritas abajo, en la tele. La voz solo dice lo gordo (un aviso perdido, un apuro, el lío de cada turno, lo de todos a la vez) y calla unos nueve segundos entre una frase y otra, porque las voces que cuentan son las de la mesa. Del repertorio general solo usa dos situaciones.

| Id | Evento real |
|---|---|
| `empieza` | Antes del primer turno |
| `final` | Diploma |

## Bromas recurrentes

| Tema | Paso 1 | Paso 2 | Paso 3 |
|---|---|---|---|
| El café | `empieza` | `turnoLargo` | `final` |
| La silla que cruje | `empieza` | `empate` | `victoria` |
| La última croqueta | `empieza` | `empate` | `final` |
| El vecino de abajo | `empieza` | `casi` | `victoria` |
| La foto de familia | `empieza` | `empate` | `final` |

## Lo que no tiene equivalente o queda a medias

- **`acierto` y `fallo` generales** solo se usan en Hundir la flota (y `acierto`, en La tarta del saber y A ciegas). En los demás juegos el acierto y el fallo ya tienen su frase propia.
- **`casi` (victoria cercana)** solo en el Cinquillo y en La tarta del saber, donde es un hecho público y exacto. En los juegos por puntos no hay un umbral que no sea inventado.
- **`lider`, `empate` y `remontada`** solo donde la clasificación es por jugador y a la vista (Ahorcado por turnos, Pocha, La tarta del saber y A ciegas). Con parejas, banca o fichas de tablero no se usan.
- **`ultimo`** solo en el Ahorcado por turnos, La tarta del saber y A ciegas; los demás diplomas no dicen quién queda último.
- **Bingo, Impostor** no cambian: ya tenían voz en cada fase y no hay jugadas que relatar una a una.
- **Dominó** no tiene situaciones propias: se relata con sus avisos (ficha puesta, pasa, roba) y el aviso de turno.
- Tres de las cinco bromas necesitan un empate en cabeza para su segundo paso. En las sesiones sin Ahorcado por turnos ni Pocha no llegarán a completarse; no se fuerzan.

## Para añadir o cambiar frases

Basta con editar `frases.json` (y `frases.md` para la revisión). Si cambia el número de frases, hay que actualizar la prueba de catálogo de `tests/narrador.test.ts`. Una situación nueva necesita su identificador en `SITUACIONES` y el punto del juego que la dispare.

## Cómo se prueba sin la tele

- `npm test`: catálogo, sustituciones, prioridades de la voz, repeticiones, broma, pausa y reconexión, y que el turno del Ahorcado llega siempre al móvil.
- `scripts/moviles-de-prueba.mjs`: partidas enteras en el navegador con móviles de mentira y la transcripción de lo que diría la voz. Las instrucciones están al principio del fichero.
