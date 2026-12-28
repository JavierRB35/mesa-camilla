# La aventura: cómo está hecha

«El robo de los 52 domingos». Para probar o cambiar cosas sin leer el final, basta con esta página. **Las soluciones están en `src/games/aventura/capitulos/`**: quien vaya a jugarla, que no los abra.

## Piezas

- `tipos.ts`: qué es un capítulo, un paso y una mecánica.
- `capitulos/c1.ts` a `c8.ts`: el contenido. Cada paso es una `escena`, una `prueba` o un `conduce`.
- `mecanicas/`: una por archivo, sin saber nada de la historia. `toca` recibe una acción y devuelve el estado nuevo; `solucion` dice cómo se resuelve, y sirve igual para «Enséñanoslo» que para las pruebas; `repasa` avisa si el enigma está mal planteado.
- `rules.ts`: la marcha (portada, escena, prueba, remate, fin de capítulo), las pistas, el cuaderno y el reparto de datos.
- `index.ts`: la tele. `movil/aventura.ts`: el móvil. `tramos.ts`: abre los juegos de conducir con un `Encargo` (la ruta fijada y cómo se vuelve).
- `letras.ts`: los 27 signos. `cuaderno.ts`: las páginas (va sin imágenes, para que la página del móvil no las lleve).
- `arte.ts`: objetos y papeles dibujados aquí. Si en `img/` hay un `<clave>.webp`, manda la pintura.

## Recetas

**Añade una prueba.** Un paso `prueba` en su capítulo, con una mecánica existente: `juego`, `titulo`, `pide`, `mec`, `d` (los datos de la mecánica), tres `pistas` (orientación, dato y procedimiento) y `bien` (lo que se dice al acertar). `datos` es lo que se reparte entre los móviles. `npm test` falla si está mal planteada.

**Cambia un dibujo.** Deja `img/<clave>.webp`: fondos a 1920 × 1080; personajes de cuerpo entero sin fondo, con `-sorprendido` y `-sospechoso` si los hay; objetos hasta 900 px. Entre todos, por debajo de 12 MB (ahora, unos 4).

**Que quepa.** En la mesa de una prueba entran dos líneas de enunciado. En el lateral, unas quince líneas de datos de 25 letras; con cerraduras y móviles, once.

**Toques de más.** En una prueba, repetir el mismo toque antes de 0,45 s no cuenta (un doble OK contestaba a la pregunta siguiente), salvo en lo que se toca seguido: las flechas del lápiz, las ruedas y las casillas del plano. En las escenas, si dos móviles dan a OK casi a la vez, se pasa una sola línea. Los tiempos están en `CALMA`, en `index.ts`.

## Qué falta por medir

Fluidez y memoria en la Xiaomi (las escenas son pinturas quietas y solo se animan `transform` y `opacity`), móviles de verdad, oír la voz y una partida entera con gente para ajustar la dificultad y saber cuánto dura.
