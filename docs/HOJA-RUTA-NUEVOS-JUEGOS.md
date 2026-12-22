# La Mesa Camilla — plan por fases de los juegos nuevos

Estado: plan aprobado por Javi el 17-12-2026, a partir de la propuesta de la PR #19 y de su valoración ([comentario en #19](https://github.com/JavierRB35/mesa-camilla/pull/19#issuecomment-7803941663)).
Actualizado el 22-12-2026: las fases 0 a 4 están hechas (1.14.1), Codex añadió «Todos a una» en la 1.19.0 y Javi aprobó la segunda tanda (sección 9).
Base: rama `main`. Manda [ENCARGO.md](ENCARGO.md); este plan solo ordena qué se añade y cuándo.

## 1. Reglas que valen para todos los juegos nuevos

1. **El juego se ve en la tele y el móvil hace de mando.** El móvil solo muestra algo propio cuando el juego tiene información privada (una mano de cartas, una palabra secreta). Si todo es público, el móvil es cubilete o botonera y nada más.
2. **Siempre se puede jugar con el mando** cuando el juego no tiene información privada. Los juegos con mano oculta van con un móvil por persona, igual que El Mentiroso.
3. **Sin IA.** Los rivales de la máquina (Doña Remedios, Don Anselmo, la prima Lola) juegan con algoritmos clásicos y en tres niveles cuando tenga sentido. Los juegos sociales se juegan solo entre personas.
4. **Catálogo organizado por grupos.** Desde el 17-12 el menú admite scroll (decisión de Javi), así que ya no hay tope fijo de juegos. Cada juego nuevo va en su grupo y con portada propia.
5. **Sin marcas ni formatos ajenos.** Nombres genéricos («Póker de dados», no Yahtzee ni Generala), baraja española dibujada por nosotros (no la de Fournier), contenidos escritos por nosotros. Nada de formatos de concursos de televisión.
6. **Límites de la caja** de ENCARGO §2: 16 ms por fotograma, ningún filtro en vivo, texturas horneadas, animaciones de 250 a 900 ms, nada en bucle en reposo. Se mide en la Xiaomi con cada juego.
7. **Instalar solo cuando Javi diga «instala»** y nunca con una partida en curso. Las partidas guardadas se conservan entre versiones.

## 2. Resumen

| Fase | Qué entra | Puerta para pasar a la siguiente |
|---|---|---|
| 0 · Consolidar | Los 8 juegos actuales, con mando y con móvil | Javi da por buenos en la Xiaomi los 8 juegos |
| 1 · Primera tanda | Póker de dados, Escoba, Cinquillo, Chinchón, El Impostor | Cada juego, probado con Javi en la Xiaomi |
| 2 · Completar el catálogo | Hundir la flota, Tute (con Brisca como variante) y Damas chinas | Catálogo de 16 juegos cerrado |
| 3 · Reserva | ¿De qué año es?, Palabras prohibidas | Solo si Javi quiere cambiar algún juego del catálogo |
| 4 · La tarde de juegos | Sesión con varios juegos y clasificación común | Opcional, al final |

Descartados: La Ruleta de las Letras, El Rosco y Cifras y Letras (copian formatos de televisión), Dibuja y adivina (Pictionary, y trazos en directo a la caja), La Gran Pregunta (miles de preguntas a mano), Mus y Siete y media (necesitan señas o apuestas).

## 3. Fase 0 · Consolidar lo que ya hay

Nada nuevo entra en el menú hasta cerrar esta fase. Sigue el orden del issue #10.

- Terminar el modo «Cada uno con su móvil» en los juegos que faltan del #10 (Cuatro en raya, Parchís, Damas) y cerrar los pasos pendientes del dominó y la Oca.
- Revisión UX de los juegos que aún no tienen: Cuatro en raya, Parchís, Damas, El Mentiroso y Sopa de letras.
- Prueba en la Xiaomi con Javi: los 8 juegos con mando y, donde aplique, con móvil (Android e iPhone), sin salida a Internet, con reconexión y con el guardado de seis mesas.
- Medir en la caja la memoria con el juego más pesado abierto. Ese dato marca cuánto margen queda para la baraja de la fase 1.
- Maqueta del inicio con 16 portadas (8 de relleno) en la Xiaomi: sin scroll y legible a 3 m. Si no cabe bien, Damas chinas pasa a la reserva y el tope queda en 15.

**Hecho cuando:** Javi confirma por escrito, en el #10, que los 8 juegos funcionan en su tele.

## 4. Fase 1 · Primera tanda

El orden va de menos a más trabajo nuevo. Cada juego es una PR propia contra `claude/desarrollo-completo`, con su versión y sus notas, y se prueba con Javi antes de empezar el siguiente.

### 1.1 Póker de dados

- **Por qué primero:** reutiliza los dados de El Mentiroso, toda la información es pública y no hace falta arte nuevo.
- **Tele:** cinco dados grandes, tiradas que quedan (de 3), dados apartados y la hoja de puntos de todos.
- **Móvil (opcional):** cubilete. Botón «Tirar», tocar los dados para apartarlos y elegir la casilla de puntos. Con mando se hace lo mismo en la tele.
- **Máquina:** sí, con una tabla de decisiones sencilla en tres niveles.
- **Grupo del menú:** «Fichas y dados». 1 a 6 jugadores.
- **Riesgo:** ninguno de marca con este nombre. El motor de dados se extrae de El Mentiroso sin cambiar sus reglas.

### 1.2 Baraja española + Escoba del 15

- **Trabajo común:** baraja de 40 cartas dibujada por nosotros, en un atlas horneado. Hay que comprobar su memoria en la caja antes de cerrar el arte. Motor de cartas compartido: barajar con semilla, repartir, mano privada por asiento, mesa y bazas.
- **Tele:** cartas de la mesa, montón de cada jugador, escobas y marcador. Nunca la mano de nadie.
- **Móvil:** la mano propia (3 cartas). Tocar una carta resalta en la tele qué combinaciones suman 15 con ella. Se confirma o se tira la carta a la mesa.
- **Máquina:** sí, mirando la mejor captura de la jugada.
- **Grupo del menú:** nuevo grupo «Cartas». 2 a 4 jugadores, con parejas en 4.
- **Variantes:** contar la primera o no, puntos a 15 o a 21.

### 1.3 Cinquillo

- **Reutiliza** la baraja y el motor de la 1.2. Las reglas son las más sencillas de la tanda.
- **Tele:** las cuatro filas de palos crecen desde el cinco y se ve cuántas cartas le quedan a cada uno.
- **Móvil:** la mano, con las cartas que se pueden jugar marcadas. Solo se pasa si no hay jugada (lo controla la tele).
- **Máquina:** sí. 3 a 5 jugadores; 4 por defecto.

### 1.4 Chinchón

- **Reabierto:** se descartó por la información oculta, y los móviles por QR ya lo resuelven.
- **Tele:** mazo, descarte, turno, puntos de la ronda y quién está a punto de quedar eliminado.
- **Móvil:** la mano de 7 cartas. Ordenarla con toques (sin arrastrar), robar del mazo o del descarte, descartar y cerrar. Al cerrar, la tele enseña las combinaciones de todos.
- **Máquina:** sí, con una heurística de tríos y escaleras.
- **Variantes:** con o sin comodines, límite de 100 puntos, reenganche.
- **Riesgo:** es el juego de cartas más largo. Hay que probar a fondo una partida completa con reconexión a mitad.

### 1.5 El Impostor

- **Solo personas:** 3 a 6 (4 o más recomendado), cada una con su móvil, como El Mentiroso (`humansOnly`).
- **Móvil:** la palabra secreta, o «Eres el impostor» con la categoría. Después, una votación secreta.
- **Tele:** categoría, turno de pistas (se dicen en voz alta), recuento de votos al final y revelación. La tele nunca muestra la palabra antes del final.
- **Contenido:** unas 300 palabras por categorías, escritas por nosotros, sin nada ofensivo y que entiendan abuelos y nietos.
- **Privacidad:** la palabra no llega al móvil del impostor, ni a la tele, ni a los registros.
- **Grupo del menú:** «Bingo y palabras» (o un grupo «De reunión» si Javi lo prefiere).

**Hecho cuando:** los cinco juegos han pasado `npm test` y `npm run build` y Javi los ha probado en la Xiaomi.

## 5. Fase 2 · Completar el catálogo (13 → 16)

### 2.1 Hundir la flota (petición de Javi)

- **Va primero en la fase** porque no necesita la baraja ni motores nuevos: es una rejilla y reglas sencillas.
- **Jugadores:** 2, o dos equipos que comparten flota. Contra la máquina se puede jugar solo.
- **Móvil (privado):** tu flota. Colocar los barcos tocando una casilla y el botón «Girar», con «Colocar al azar» para quien no quiera pensarlo. Durante la partida, tu flota con los disparos recibidos y una rejilla para elegir dónde disparar.
- **Tele:** las dos rejillas de disparos, con agua, tocado y hundido, el turno y los barcos que le quedan a cada uno. Nunca muestra dónde están los barcos hasta el final. Al acabar, enseña las dos flotas.
- **Con mando:** solo contra la máquina, porque la máquina no mira la pantalla. Entre personas, un móvil por jugador o por equipo.
- **Máquina:** sí, con el algoritmo clásico de buscar y rematar en tres niveles (al azar, rematar los tocados, y rematar más cuadrícula alterna).
- **Variantes:** si los barcos se pueden tocar o no, y si se repite turno al acertar.
- **Grupo del menú:** «De tablero».
- **Riesgo:** el nombre es genérico. No usar «Battleship» ni copiar el aspecto de ninguna edición comercial.

### 2.2 Tute y 2.3 Damas chinas

- **Tute, con la Brisca como variante:** un solo juego con dos modalidades, sobre el mismo motor de bazas. 2 o 4 jugadores, por parejas en 4. Máquina: sí.
- **Damas chinas:** tablero en estrella, todo público, móvil de mando opcional. 2, 3, 4 o 6 jugadores. Máquina: sí, con búsqueda limitada en tiempo para no bloquear la caja.

## 6. Fase 3 · Reserva (descartada por Javi el 17-12)

| Juego | Por qué en reserva |
|---|---|
| ¿De qué año es? | Le encanta a este público, pero pide cientos de tarjetas con fechas comprobadas a mano |
| Palabras prohibidas | Es el mecanismo de Tabú: necesita nombre y tarjetas propios |

## 7. Fase 4 · La tarde de juegos (opcional)

Elegir 2 o 3 juegos del catálogo, jugarlos seguidos con los mismos jugadores y móviles conectados, y dar un diploma final con la clasificación común. La regla de puntos de la propuesta #19 sirve como punto de partida. Solo se diseña cuando el catálogo esté cerrado.

## 8. Criterios de hecho para cada juego nuevo

- Reglas puras en `src/games/<juego>/rules.ts` con pruebas de jugadas válidas e inválidas, puntos, empates, final y azar con semilla.
- Registro en `registry.ts` y `meta.ts` con su `family`, y guardado con migración.
- Con móvil: aislamiento entre asientos, órdenes repetidas, fuera de turno, reconexión y sin Internet (como en #10).
- Medido en la Xiaomi: reposo sin redibujar y animaciones a 55 fps o más, sin huecos de más de 100 ms.
- Revisión UX en tele y móvil antes de dar el juego por terminado.
- Probado por Javi en su tele. Si no se pudo probar, se anota como pendiente y no se da por hecho.

## 9. Segunda tanda (aprobada por Javi el 22-12-2026)

Orden de entrega decidido por Javi el 22-12: Todos a una va antes que el resto de cartas. Uno por versión, y cada uno se prueba con Javi en la Xiaomi antes de empezar el siguiente:

1. Siete y media con garbanzos (9.1)
2. La cuenta de la vieja (9.5)
3. Cada oveja con su pareja (9.5)
4. A buen entendedor (9.5)
5. Veo, veo (9.5)
6. Al pie de la letra (9.5)
7. El intruso (9.5)
8. ¿Qué ha cambiado? (9.5)
9. El Burro (9.2)
10. La Pocha (9.3)
11. Ahorcado (9.4)

La sobremesa (9.5) se monta en cuanto estén los tres primeros de Todos a una. Siguen valiendo las reglas de la sección 1 y los criterios de la sección 8.

### 9.1 Siete y media con garbanzos

- **Por qué primero:** es el juego de cartas de la Navidad y reutiliza la baraja de `src/cards/baraja.ts`.
- **Reglas:** baraja de 40. Las cartas del 1 al 7 valen lo que marcan y las figuras medio punto. Gana quien se acerca más a 7 y media sin pasarse. Cada jugador recibe una carta tapada, pide más (descubiertas) o se planta. Si se pasa, enseña la tapada y pierde. La banca juega la última y gana los empates.
- **Garbanzos:** cada uno empieza con 20 garbanzos de mentira y apuesta de 1 a 3 por mano. Siete y media con dos cartas cobra doble. Nada de dinero, compras ni la palabra «apuesta» en pantalla: «¿Cuántos garbanzos pones?».
- **Tele:** la banca, las cartas descubiertas de todos, los garbanzos de cada uno y el turno. Nunca la carta tapada.
- **Móvil:** tu carta tapada y tres botones grandes: «Otra», «Me planto» y los garbanzos.
- **Máquina:** puede llevar la banca y jugar, con una regla de plantarse según el riesgo en tres niveles.
- **Variantes:** banca fija de la máquina o banca que pasa a quien saca siete y media; 20 o 40 garbanzos.
- **Grupo:** «Cartas». 2 a 6 jugadores.

### 9.2 El Burro

- **Reglas:** con N jugadores se usan N grupos de cuatro cartas iguales (cuatro reyes, cuatro sotas…). Cada uno recibe cuatro. A la vez, todos eligen una carta y la pasan al de la derecha. Quien reúne cuatro iguales pulsa «¡Burro!», y los demás tienen que pulsarlo lo antes posible. El último gana una letra de B-U-R-R-O. Quien completa la palabra es el burro.
- **Humor:** pulsar «¡Burro!» sin tener cuatro iguales también cuesta una letra, con rebuzno y mensaje en la tele, como el pato del bingo. La celebración dura 1,5 s como mucho.
- **Tele:** las letras de cada jugador, un contador de «ya han pasado» y el aviso del primer «¡Burro!». Nunca las manos.
- **Móvil (necesario):** tus cuatro cartas grandes; tocar una la pasa. El botón «¡Burro!» queda separado de las cartas para que no se pulse sin querer.
- **Máquina:** puede rellenar asientos, con un tiempo de reacción según el nivel.
- **Orden de los toques:** el orden lo decide la cola de la tele, no el reloj del móvil (igual que los cantos del bingo).
- **Grupo:** «Cartas». 3 a 6 jugadores; las personas con móvil.

### 9.3 La Pocha

- **Reutiliza** el motor de bazas del Tute (`src/games/tute/rules.ts`): extraer lo común sin cambiar las reglas del Tute.
- **Reglas:** baraja de 40. Las rondas suben de una carta hasta el máximo y vuelven a bajar. Se descubre una carta para el triunfo. Antes de jugar, cada uno dice cuántas bazas hará. Acertar da 10 puntos más 5 por baza, y fallar resta 5 por cada baza de diferencia. Es obligatorio asistir al palo, y montar es una variante.
- **Tele:** triunfo, bazas pedidas y hechas de cada uno, la baza en curso y el marcador.
- **Móvil:** tu mano, con las cartas que se pueden jugar marcadas, y un selector grande para pedir las bazas.
- **Máquina:** sí, con una heurística para pedir y jugar.
- **Variantes:** que la suma de lo pedido no cuadre con las cartas de la ronda (el último no puede «cuadrar»), obligación de montar, y una ronda solo de subida o de subida y bajada.
- **Grupo:** «Cartas». 3 a 6 jugadores.

### 9.4 Ahorcado

- **Contenido:** sale de los temas de `src/games/sopa/words.ts`, así que no hay que escribir palabras nuevas. La palabra la elige la app; nadie escribe.
- **Reglas:** por turnos se elige una letra. Si está, se descubre y se suman puntos; si no, se dibuja una parte del muñeco. Las vocales cuestan un punto. Gana la ronda quien descubre la última letra.
- **Modos:** por turnos con puntos, o todos juntos contra el muñeco.
- **Tele:** la palabra con huecos grandes, el tema, las letras ya usadas, el muñeco y el marcador.
- **Móvil (opcional):** un abecedario grande como mando, con las letras usadas apagadas. Con el mando se elige en un abecedario en la tele.
- **Palabras:** Ñ como letra propia. Las tildes no cuentan al elegir (la A descubre «á»).
- **Variantes:** 6, 8 o 10 fallos; tema; palabra corta o larga.
- **Grupo:** «De salón». 1 a 6 jugadores.

### 9.5 Todos a una (aprobado por Javi el 22-12)

Junta las propuestas propias con las del creativo externo (22-12). Todos aprovechan el motor de los retos de la Sopa de letras (`src/games/sopa/retos.ts`): el mismo tablero en la tele y en cada móvil, quien toca primero se lo lleva, turnos con el mando y máquina en tres niveles (Paseo, Tertulia, Maestro). Su lugar en la entrega está en la lista del principio de esta sección.

| Orden | Juego | Cómo se juega | Coste | Nota |
|---:|---|---|---|---|
| 1 | La cuenta de la vieja | Rejilla de números; se tocan dos que sumen el objetivo (10, 20, 50…) | Muy bajo | Números distintos y sin la mitad del objetivo: así cada número tiene un único compañero y el tablero siempre se resuelve |
| 2 | Cada oveja con su pareja | Rejilla de 4 × 4 con seis parejas y cuatro sueltos; se tocan las dos iguales | Bajo | Empieza con los dibujos del mercadillo; la variante «Parecidos razonables» necesita dibujos nuevos y va después |
| 3 | A buen entendedor | Dos columnas, principios y finales de refranes; se une cada pareja | Bajo + contenido | Sustituye a «Refranes partidos». Unos 150 refranes escritos y revisados a mano, sin finales que encajen con dos principios |
| 4 | Veo, veo | La tele dice la letra; se tocan en el escenario los objetos que empiezan por ella | Muy bajo | Escenarios y objetos que ya existen |
| 5 | Al pie de la letra | Palabras de colores escritas con otra tinta; se toca la tinta pedida | Bajo | Tintas con contraste suficiente sobre el fondo claro y nada de amarillo; el jugador se marca con una insignia, no con el color; la variante de formas va desde el principio |
| 6 | El intruso | Filas de cuatro dibujos; se toca el que no pertenece | Medio | Unas 120 agrupaciones revisadas para que no haya dos respuestas defendibles |
| 7 | ¿Qué ha cambiado? | Se mira una estantería; cuando todos pulsan «Ya lo tengo», se buscan los cambios | Medio | Fase nueva de observación sin reloj; se parece a Las siete diferencias, así que va al final |

**Apartados por ahora:** El azulejo perdido (60–80 azulejos y 40 mosaicos con solución única; detalles finos difíciles de leer a 3 m y en el móvil) y Menudo lío (cordones enredados que cuesta seguir en un móvil, y 30 plantillas de recorridos). Las sombras y Del 1 al 30 se retiran: aportan poco frente a los anteriores.

**La sobremesa:** «La tarde de juegos» ya mezcla de 2 a 6 juegos con puntos por puesto y diploma (`src/core/tarde.ts`). No hace falta un modo nuevo: basta con una tarde preparada de «Todos a una» y añadir al diploma los reconocimientos que propone el creativo (Vista de lince, Calculadora humana, Sabiduría popular…). Se hace cuando haya al menos tres juegos nuevos de este apartado.

**Normas comunes que se adoptan del creativo:** en los juegos de dos toques, el primero es privado y no reserva la casilla; si otro se adelanta, el aviso «¡Se te han adelantado!» no lleva el segundo de bloqueo. Sin reloj, festejos de 1,5 s como mucho, campeonato de 3 o 5 rondas y pieza de oro en todos.

### 9.6 Para más adelante (sin aprobar)

Parejas (memoria), Ajedrez, Diez mil (dados) y Molino. Siguen fuera los formatos de concursos de TV, Pictionary, las trivias, los juegos con marca registrada y el Mus.
