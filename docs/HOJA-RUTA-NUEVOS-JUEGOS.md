# La Mesa Camilla — plan por fases de los juegos nuevos

Estado: plan aprobado por Javi el 17-12-2026, a partir de la propuesta de la PR #19 y de su valoración ([comentario en #19](https://github.com/JavierRB35/mesa-camilla/pull/19#issuecomment-7803941663)).
Base: rama `claude/desarrollo-completo`. Manda [ENCARGO.md](ENCARGO.md); este plan solo ordena qué se añade y cuándo.

## 1. Reglas que valen para todos los juegos nuevos

1. **El juego se ve en la tele y el móvil hace de mando.** El móvil solo muestra algo propio cuando el juego tiene información privada (una mano de cartas, una palabra secreta). Si todo es público, el móvil es cubilete o botonera y nada más.
2. **Siempre se puede jugar con el mando** cuando el juego no tiene información privada. Los juegos con mano oculta van con un móvil por persona, igual que El Mentiroso.
3. **Sin IA.** Los rivales de la máquina (Doña Remedios, Don Anselmo, la prima Lola) juegan con algoritmos clásicos y en tres niveles cuando tenga sentido. Los juegos sociales se juegan solo entre personas.
4. **Catálogo corto: 16 juegos como máximo** contando los actuales, para que el menú de la tele siga sin scroll y por grupos. La rejilla del inicio se adapta sola, pero con 16 portadas hay que comprobar en la Fase 0 que se leen bien a 3 m. Más juegos solo si Javi decide quitar o agrupar alguno.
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

## 6. Fase 3 · Reserva (solo si se cambia algo del catálogo)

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
