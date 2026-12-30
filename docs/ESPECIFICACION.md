# La Mesa Camilla — especificación técnica

Esta especificación describe la app tal como está construida. El encargo (`docs/ENCARGO.md`) manda; aquí se cuenta **cómo** se ha resuelto, para que cualquier desarrollador pueda seguirla.

**Propuesta para después de los seis juegos QR.** [El Mentiroso · reglas familiares, interacción, arte, audio y pruebas](./MENTIROSO.md). Incluye una maqueta independiente de la aplicación.

## 1. Pila y estructura

- **Web:** Vite + TypeScript estricto, sin frameworks (DOM, CSS y SVG). Lienzo fijo de 1920 × 1080 (`#stage`) escalado con `zoom` a la pantalla.
- **Android TV:** Capacitor, paquete `app.mesacamilla.tv`, `minSdk` 26, `targetSdk` 35. Lanzador normal y de Leanback (banner 320 × 180).
- **Plugins nativos propios:** `ApkUpdaterPlugin` (descarga, SHA-256 e instalador) y `VozPlugin` (voz TTS del sistema).
- **Pruebas:** Vitest (`tests/`), solo de lógica pura.

```
src/
  main.ts            arranque, escalado, teclas (Atrás corto/largo), rueda del ratón
  app.ts             pila de pantallas, diálogos, guardado, ajustes, ambiente
  core/              rng (semillas), players (identidades y niveles), save (guardado y migraciones),
                     updatePolicy/updates (canal de actualizaciones), audio (Web Audio sintetizado), voice
  games/
    types.ts         interfaz común GameDef
    meta.ts          nombre, asientos y variantes de cada juego
    registry.ts      GameId → GameDef
    base.ts          pantalla de juego común: tablero + panel lateral + escena
    match.ts, duel.ts  series, liguilla, «rey de la mesa» y equipos para los juegos de dos
    <juego>/rules.ts reglas como funciones puras (estado → jugadas → estado)
    <juego>/ai.ts    rival de la máquina (algoritmos clásicos)
    <juego>/index.ts vista del juego
    conducir.ts      los juegos de conducir, que traen su propia sala
  autobus/, carrera/ España sin frenos y La carrera de cacharros (WebGL)
  avion/           El mundo sin paracaídas (WebGL)
  screens/           inicio, preparar la mesa, ajustes, pausa, diploma
  ui/                foco y mando (nav), clics, formas de jugador, horneado SVG→imagen, festejos, escenas
```

## 2. Modelo de datos

### Interfaz común (`src/games/types.ts`)

Cada juego exporta un `GameDef<S>`:

- `create(cfg, seed): S` — estado inicial desde la configuración de la mesa y una semilla.
- `view(app, table)` — la pantalla del juego (hereda de `GameScreen` en `base.ts`).
- `summary(cfg, state)` — una línea para la tarjeta de «Seguir jugando», quién va ganando y 2–3 datos para el resumen al reanudar.
- `thumb(cfg, state)` — miniatura de la tarjeta.

`TableConfig = { game, seats, teams, variants, quick }`. Un asiento (`Seat`) es `{ kind: 'persona' | 'maquina', name, identity (0–5), level? }`.

### Estado, jugada y guardado

| Juego | Estado (`rules.ts`) | Jugada |
|---|---|---|
| Parchís | fichas por color (casa, casilla 0–67/0–101, pasillo, meta), turno, dado(s), premio pendiente (20/10), seises seguidos, barreras, estadísticas | `{ piece, steps }` |
| Oca | casilla de cada ficha de cada lado, castigos por ficha, dados, fase (tirar o mover) | `roll` tira, `moves` dice adónde iría cada ficha (con rebote en barreras) y `move` la mueve |
| Pensión completa | dueño, socio y estrellas de cada pueblo; dinero, casilla y vueltas de cada uno; fase, sobres secretos, suceso, temporada | `act(estado, asiento, Act)` devuelve el estado nuevo, con el relato paso a paso en `log`, o un texto si no se puede |
| Damas | tablero 8×8 o 10×10, turno, serie (`Match`) | recorrido de casillas con capturas |
| Dominó | manos, pozo, cadena con extremos, pasadas, puntos por equipo | `{ tile, end: 'L' | 'R' }` o robar/pasar |
| Cuatro en raya | rejilla, turno, gravedad, raya necesaria, serie | columna (o casilla en tres en raya) |
| Bingo | cartones, bolas salidas, premios cantados, cantor | sacar bola / marcar |

Todo estado es JSON plano. Las reglas no tocan el DOM ni el reloj: reciben el estado y el generador con semilla (`mulberry32`), así que cada partida es reproducible.

**Guardado** (`src/core/save.ts`): una sola clave de `localStorage` (`mesacamilla.save.v1`) copiada también en las preferencias nativas. Contiene versión, ajustes, perfiles (nombre, identidad, estadísticas), hasta **6 mesas** (`SavedTable` con `cfg` y `state`), reglas de casa por juego, estado del canal de actualizaciones y los récords de la tarde. Se guarda tras cada jugada y al salir; al cargar se migra (`MIGRATIONS[n]` convierte n → n+1) y se limpia todo campo raro (`sanitizeSave`).

## 3. Reglas como funciones puras

Cada `rules.ts` exporta `create(cfg, seed)` y funciones puras que reciben el estado y devuelven uno nuevo: en los juegos de elegir, `legalMoves(state)` y `apply(state, move)` (con los eventos que la vista anima: «come», «barrera», «premio perdido», «doble colgado»…); en los de suerte, `roll` (oca, parchís) o `draw`/`mark`/`checkPrizes` (bingo). El azar sale del generador con semilla guardado en el propio estado.

Las reglas por defecto y las variantes son las de la sección 6 del encargo; las variantes están en `meta.ts` (clave, etiqueta, ayuda, opciones y cuándo se muestran). Las **reglas de casa** se guardan por juego y se marcan con «*» si no son las de por defecto.

## 4. Interfaz por pantalla

- **Inicio:** «Seguir jugando» (hasta 6 mesas, con miniatura, fecha relativa y quién va ganando) y «O una partida nueva» (6 juegos). Botones Ajustes y Salir; versión abajo.
- **Preparar la mesa:** asientos (Persona / Máquina de un nivel / color y forma / vacío). Los nombres se eligen de una lista (habituales primero; Arriba/Abajo de uno en uno, Izquierda/Derecha saltan de letra). Después, las reglas: duración rápida o completa y cada variante (OK cambia el valor); «Guardar como reglas de casa» y «¡A jugar!».
- **Juego:** tablero a la izquierda (972 × 972), panel a la derecha con el turno (ficha y nombre), dado o bola, mensaje, marcador y botones (Tirar, Deshacer, Menú), y debajo la escena del juego.
- **Jugada en dos pasos:** primero se elige la pieza (con vista previa del recorrido, fantasma y aviso de captura), luego el destino; Atrás deshace la selección.
- **Pausa** (Atrás o Menú): seguir, ayuda del juego, cambiar quién juega, guardar y salir, abandonar.
- **Diploma:** ganador, lema, datos de la partida y prendas del bingo; OK vuelve al inicio.
- **Ajustes:** velocidad, efectos de fiesta (muchos/pocos/ninguno), animaciones, tirar los dados (con OK o solo), deshacer, pistas, sonidos, ambiente, música, voz (relata con móviles, solo lo importante o callada; ver `docs/narrador/MAPA.md`), voces claras, y «Buscar actualizaciones» con un punto cuando hay versión nueva.

**Mando y ratón** (`src/ui/nav.ts`): siempre hay un único elemento con foco visible. Las flechas mueven el foco al vecino más cercano en esa dirección; los grupos con `data-cycle` (columnas, fichas de la mano) dan la vuelta. OK pulsa. Atrás corto vuelve; Atrás mantenido 1 s va a la pausa. El ratón enfoca al pasar y pulsa al hacer clic; la rueda equivale a Arriba/Abajo; el botón derecho es Atrás.

### Dominó en una sola tele · propuesta para la segunda fase

Ver [Atriles privados por QR](DOMINO-ATRILES-QR.md) para el diseño del juego por wifi local, el protocolo de asientos, las pruebas sin Internet y el plan de implementación. Esta modalidad aún no está disponible.

## 5. Niveles de la máquina (sin IA generativa)

Tres niveles con nombre propio: **Doña Remedios (Paseo)**, **Don Anselmo (Tertulia)** y **La prima Lola (Maestro)**. Son algoritmos clásicos, sin aprendizaje ni red:

| Juego | Paseo | Tertulia | Maestro |
|---|---|---|---|
| Parchís | al azar, evitando comer | heurística: comer, meta y seguro suman; quedar a tiro y romper barrera restan | lo anterior + valor esperado de la respuesta de cada rival (expectimax a 2 niveles) y barreras delante de los rivales |
| Oca | (pura suerte) | — | — |
| Pensión completa | compra casi todo y puja al azar | guarda una reserva y hace la obra que más renta | la reserva depende de lo que cuesta dormir en casa de los demás; puja cerca del valor y solo acepta tratos que le convienen |
| Damas | al azar entre las legales | minimax alfa-beta, profundidad 3 | profundización iterativa hasta 8 con límite de tiempo |
| Dominó | al azar | reglas a mano: soltar las gordas y los dobles, no ahogarse | además lleva la cuenta de lo jugado y de con qué números pasó cada uno (solo información pública) |
| Cuatro en raya | profundidad 1 con azar | minimax, profundidad 4 | minimax hasta 10 con tabla de transposición y límite de tiempo |
| Bingo | (pura suerte) | — | — |

La máquina tarda entre 1 y 2 s en jugar, para que se vea qué hace.

## 6. Límites de la tele (sección 2 del encargo)

- **Reposo:** < 50 fotogramas en 10 s. No hay animaciones infinitas: todo festejo dura ≤ 1,5 s y luego se quita del DOM.
- **Solo `transform` y `opacity`** en animaciones (Web Animations API). Sin filtros ni sombras animadas.
- **Horneado:** tableros, fichas, dados, fichas de dominó y cartones se dibujan en SVG y se convierten en una imagen (`bakeImg`), que se pinta una vez.
- **Festejos:** como mucho 16 piezas horneadas; «Efectos de fiesta» en pocos o ninguno los reduce o quita.
- **Sonido:** sintetizado con Web Audio (sin archivos); el ambiente se suspende cuando la app pasa a segundo plano.
- **Texto:** nada por debajo de 36 px en el lienzo; márgenes del 5 %.

Cómo medir: ver «Cómo medir» en el encargo (`dumpsys gfxinfo`).

## 7. Actualizaciones (como Enigma)

- Canal público `JavierRB35/mesa-camilla-updates` con lanzamientos `vX.Y.Z` y `latest.json`.
- La app lo consulta como mucho una vez al día (5 s después de arrancar) y lo valida (`parseLatest`: paquete, versión, URL dentro del canal, SHA-256 de 64 hexadecimales, tamaño razonable).
- Si hay versión nueva, se enciende un punto en Ajustes. **Nunca interrumpe una partida.**
- Al aceptar, el plugin nativo descarga la APK, comprueba el SHA-256 y abre el instalador del sistema.
- Publicar: `docs/PUBLICAR.md`.

## 8. Criterios de aceptación

Los de la sección 9 del encargo. Estado actual:

- `npm test`: reglas de cada juego (comer en la salida, barrera, premio perdido, rebote, captura máxima, cierre del dominó, reparto de cartones…), cientos de partidas máquina contra máquina que terminan, migración del guardado y validación del canal.
- Mando y ratón en todas las pantallas; foco único y visible.
- Guardado tras cada jugada: si se corta la luz, se reanuda en el mismo turno.
- Rendimiento medido en la caja Xiaomi en cada versión (cifras en la PR).

## 9. Sopa de letras (hecha en la versión 1.3.0)

Javi pidió el 16-12-2026 añadir **sopas de letras con varias dificultades, generadas al azar para que nunca se repitan**. Javi la reactivó el 17-12-2026 dentro del plan «todos los juegos con el móvil». Con móviles se juega todos a la vez (ver docs/MOVILES-QR.md).

- **Generación al azar:** en cada partida se eligen palabras de listas temáticas en español (comida, animales, casa, pueblos, oficios…) y se colocan en la rejilla con el generador con semilla (`mulberry32`). Las casillas sobrantes se rellenan con letras al azar, evitando formar por casualidad otra palabra de la lista. La semilla se guarda con la mesa, así que una sopa a medias se reanuda igual, pero cada partida nueva es distinta.
- **Dificultades:**
  - *Fácil:* rejilla pequeña (unas 10 × 8), 6–8 palabras cortas, solo horizontal y vertical.
  - *Media:* unas 13 × 10, 10–12 palabras, añade las diagonales.
  - *Difícil:* unas 16 × 12, 14–16 palabras, también al revés (de derecha a izquierda, de abajo arriba).
- **Cómo se juega, sin escribir:** el foco recorre las letras con las flechas; OK en la primera letra y OK en la última. Si la línea es una palabra de la lista, queda marcada; si no, se avisa con humor y pasa el turno. Con el ratón: clic en la primera y clic en la última.
- **Jugadores:** de 1 a 6, por turnos. Cada palabra encontrada se marca con el color y la forma de quien la encontró; gana quien más letras (o palabras) encuentre. La lista de palabras pendientes se ve en el panel.
- **Máquina:** opcional, con los tres niveles (encuentra una palabra al azar entre las que quedan, tardando más o menos y fallando a veces en Paseo). Sin IA generativa.
- **Pantalla:** juego ancho (1100 × 972, como oca o dominó), letras grandes (≥ 48 px en Difícil) y contraste alto. Escena propia y festejos ligeros al encontrar una palabra, con las mismas reglas de la tele (sección 6).
- **Pruebas:** que toda palabra colocada se lee en la rejilla en su dirección, que la dificultad respeta tamaño, número y direcciones, y que con la misma semilla sale la misma sopa.

## 10. Pensión completa (hoteles)

Aprobado por Javi el 23-12-2026: las dos partidas, primero la corta y después la larga, hasta que quede uno. Se elige en la regla «Cómo acaba» (`partida`): «Por vueltas» (por defecto) o «Hasta que quede uno».

- **Reglas** (`src/games/hotel/rules.ts`): 16 pueblos de playa y de interior en 36 casillas, de 2 a 6 jugadores, 12.000 pesetas al empezar (y 1.500 más por puesto). En tu turno puedes hacer hasta dos obras, en pueblos distintos (una estrella cada una, 60 % de la parcela), y un trato, y luego tiras. **Tiras dos dados o uno**, como prefieras: el mapa y el móvil numeran las casillas que tienes delante. Quien para en su propio pueblo puede añadir una estrella más, aunque ya haya hecho sus obras (fase `home`). Pueblo libre: se compra o sale a subasta en sobre cerrado. Pueblo ajeno: se tira un dado y se pagan esas noches, de 1 a 6 (ver «Noches con dado»). Lo que vale la noche, en «Categorías». La estación cambia por minutos (ver «Estaciones») y trae un suceso para todos: maleta perdida (solo con móviles), puente de mayo, boda, ola de calor, «Última hora», «¿Quién ha sido?» o un reto en la mesa.
- **Rutas** (`ROUTES`): cada pueblo es de una ruta: Norte (Combarro, Cudillero, Hondarribia), Campo (Aínsa, Albarracín, Cazorla, Ronda), Mediterráneo (Cadaqués, Benidorm, Marbella), Islas (Sóller, Haría) y Castillos (Consuegra, Trujillo, Pedraza, Sanabria). Con dos pueblos de una ruta, dormir en ellos cuesta un 25 % más; con la ruta entera, un 50 %. Cuenta también el pueblo que se tiene a medias, para quien lo dirige. Al comprar, pujar o cambiar se dice cómo queda la ruta de cada uno. Propuesta nuestra, sin confirmar por Javi.
- **Salida igualada:** el segundo empieza con 1.500 más, el tercero con 3.000, y así. Con dos jugadores se empieza con dos pueblos cada uno y con tres, con uno, para que haya hoteles que visitar desde el principio.
- **Tutorial** (`lecciones.ts`, regla «Explicar cada cosa», `lecciones`; pedido por Javi el 27-12-2026): viene puesto. Al empezar enseña a qué se juega, los rótulos y los dibujos de las casillas; después, cada cosa cuando pasa: la casilla en la que se cae, comprar, las noches, las obras, la Salida, la subasta, las entradas, los préstamos… En la primera ronda (las dos primeras si sois dos o tres), la tirada que no trae nada nuevo se aprovecha para las rutas, las estaciones, el puesto, los pueblos de lujo o lo que pasa si no te llega. Lo que ya se explicaba en su propio cartel (sucesos, moda, tiempo raro, corrupción, inspector) no se repite, y sale también con el tutorial quitado.
  - *Por jugador y por cada cosa* (lo precisó Javi el mismo día: «puedes haber entendido unas y otras todavía no»): cada explicación tiene «Entendido» y «Ya lo sé». Con «Entendido» vuelve a salir la próxima vez que le pase a esa persona, también en otra partida; con «Ya lo sé» deja de salirle esa, y solo a ella. Se guarda por nombre (`sabidas` en el guardado). No hay botón para quitarlas todas: para eso está la regla.
  - *De quién es* (`paraQuien`): el cartel pone «Para Mar» con su ficha, y con el mando el botón vale por ella. Lo que es de toda la mesa (el principio, los repasos, una subasta) lleva «Ya lo sabemos», que vale por todos. Con móviles contesta cada uno en el suyo: la primera vez de la partida les sale a todos los que no lo saben; después, solo a quien le pasa. A quien ya lo sabe no le sale ni se le espera.
  - *Para que no pese:* lo mismo no se explica a otro hasta que pasa una vuelta entera de turnos; lo que ya ha salido en la partida, como mucho una vez por turno, con la voz diciendo solo el título; el principio y los repasos, una vez por partida, y lo que le pasa a una máquina, solo la primera. Simulado con cuatro personas nuevas en una corta: 65 carteles si nadie pulsa «Ya lo sé» y 40 si lo pulsan a la primera.
  - *Cómo se ve:* un cartel con una o dos frases, la voz diciendo lo mismo y un velo oscuro que solo deja claro lo que se explica (`spotlight`, quieto). El cartel se aparta de lo señalado. Se quita al contestar, al acabar la voz o, con móviles, cuando han contestado todos a los que les sale; el primero espera a que alguien pulse. Mientras, el reloj de las estaciones está parado.
  - Lo ya explicado en la partida va en el estado (`lessons`, y en `taught` cuándo y a quién). Sin ese campo (opción quitada o partidas de antes) no se explica nada. La opción cambió de nombre (`explica` hasta la 1.46.0) para que vuelva a venir puesta a quien pulsó «Ya sé jugar», que quitaba todas.
- **Partidas guardadas** antes de estas reglas: siguen con las suyas (falta el campo `plus`).
- **Partida corta:** si no llega el dinero, el banco recompra solo y a mitad de precio (primero las mitades, luego las estrellas más baratas y al final las parcelas); si aun así falta, no queda nada que vender y esa persona se arruina: pasa a ser inspector (pedido por Javi el 27-12-2026; quedarse a cero con pueblos no es arruinarse). Hasta la ronda 5 no se arruina nadie: se friegan platos y se perdona el resto. Si solo queda uno en pie, la partida acaba ahí. Simulado a tres vueltas, se arruina alguien en 11, 30, 49, 71 y 86 de cada 100 partidas de 2 a 6, normalmente entre la ronda 11 y la 13 de 15 (antes de las noches caras, en 7, 26, 43, 61 y 76); a dos vueltas, en 2, 8, 12, 19 y 30. Por la Salida se cobran 2.400 pesetas, y el último, 600 más.
- **Categorías, entradas, moda y mantenimiento** (aprobado por Javi el 27-12-2026; campos `gates` y `vogue` del estado):
  - *Categorías* (`rank`): sencillo (Aínsa, Consuegra, Sanabria, Combarro y Cudillero; parcela de 180 a 200), con encanto (Cazorla, Trujillo, Albarracín, Pedraza, Hondarribia y Haría; de 280 a 320) y de lujo (Ronda, Sóller, Cadaqués, Benidorm y Marbella; de 440 a 500). Con el hotel terminado, la noche normal vale 1,95, 2,5 o 3 veces la parcela; sin estrellas, el 15 % de eso, y con una, dos y tres, el 28, el 42 y el 60 %: la última estrella sigue siendo el salto grande. Temporada alta, un 50 % más; baja, la mitad.
  - *Noches más caras* (campo `dear`; a Javi le parecían baratas, 27-12-2026): el hotel terminado cobra un 50 % más que antes y, a medio hacer, entre un 80 % y el triple. Marbella en temporada alta, de 0 a 4 estrellas: 340, 630, 950, 1.350 y 2.250 (antes, 110, 260, 450, 750 y 1.500). Para que no arruine a media mesa, hay más dinero: 12.000 al empezar en vez de 8.000 y 2.400 por la Salida en vez de 1.200. Los minutos no cambian. Las partidas guardadas de antes siguen con sus precios y su dinero.
  - *Entradas:* las diez casillas de sucesos (postal, suceso, tasa, feria, lotería y siesta) admiten una entrada de cualquiera de los cuatro pueblos más cercanos, dos a cada lado (`DOORS`). Al pasar por la Salida (fase `door`) se puede poner una, de un pueblo propio con una estrella o más; cuesta la mitad de la parcela, una por casilla y dos por pueblo como mucho. En sociedad la pagan los dos. En la última ronda de la corta ya no se ponen.
  - *Al caer en una:* primero el suceso de la casilla y luego, si es de otro, el dado de noches y el pago, como en el pueblo. Si es propia o el hotel está cerrado, solo el suceso. Si una postal cambia el coche de sitio, vale la casilla donde se queda.
  - *Van con el pueblo:* cuentan en el patrimonio, en el precio del banco y en las sociedades, y cambian de dueño con él en subastas y tratos. Si el pueblo vuelve a estar en venta, se quitan. El inspector también llega a un hotel por su entrada.
  - *Moda:* al cambiar la temporada, un pueblo sencillo o con encanto se pone de moda y cobra el doble, y uno de lujo cae en desgracia y cobra la mitad, hasta la siguiente. Ocho de cada diez veces le toca caer al de lujo que más cobra, y subir a uno de quien va último; las otras dos, al azar. Sale en la portada del periódico, lo cuenta el narrador y el rótulo del mapa lo lleva puesto.
  - *Mantenimiento:* al pasar por la Salida se paga, por cada hotel de lujo terminado, una noche normal (de 1.320 a 1.500 pesetas); en sociedad, la mitad. En la recta final de la larga, sin sueldo, tampoco lo hay.
  - *Por qué:* medido con máquinas del mismo nivel y estos mismos precios, sin moda ni mantenimiento quien tenía el hotel más caro a mitad de partida ganaba el 54 % de las cortas de cuatro y el 48 % de las de seis; con ellos, el 38 y el 39 %, más o menos lo mismo que quien va primero en patrimonio en ese momento (37 y 32 %).
  - *En el mapa:* cada entrada es una alfombra con el color y la figura del dueño que sale de su casilla, y el marco de la casilla toma ese color.
  - *Para que se entiendan* (Javi no veía para qué servían): la primera vez que una persona puede poner una se explica, con el tutorial (`lecciones.ts`, clave `entrada`). Cada entrada nueva sale en un cartel y la dice el narrador, y al pagar por una pone «Cobra por su entrada en la feria». Las máquinas ponen casi cuatro por partida corta de cuatro a dos vueltas, y casi siete a tres.
  - *Partidas guardadas de antes* (sin `gates`): siguen con sus reglas y su dinero.
- **Estaciones** (pedido por Javi el 27-12-2026; campo `sky` del estado): cambian cada 5 minutos de juego, no por rondas. El reloj lo lleva la pantalla (`elapse`): se para en pausa, con una ventana abierta o sin móviles conectados, y se guarda con la partida. Un minuto antes se avisa con voz y en la ficha de la estación, que lleva una barra con lo que queda. El cambio entra al empezar un turno, nunca a mitad de una jugada, siempre después del aviso y con una ronda jugada como poco, para que dé tiempo a usar el soplo. Van con la estación la moda, el soplo, el sobre al concejal y la espera para volver a subastar.
  - *Precios:* en verano la playa cobra un 50 % más y el interior, la mitad; en invierno, al revés. Un mismo hotel pasa a cobrar el triple. Las máquinas compran y construyen contando la media del año.
  - *Tiempo raro* (el «cambio climático», que a veces el narrador llama «clima cambiático»): una de cada cuatro estaciones, nunca dos seguidas, sale un invierno caluroso (cobra más la playa) o un verano lluvioso (cobra más el interior). No trae otro suceso para todos: ya lo es ella. Se sabe al empezar, con cartel, frase del narrador (8 de cada, en `gracias.ts`) y otro mapa. La lluvia va pintada en el mapa, quieta: solo caen dieciséis gotas una vez, al llegar.
  - *Medido* con máquinas (cortas de tres vueltas, de 2 a 6 jugadores): 18, 30, 40, 49 y 59 minutos (antes 20, 29, 38, 46 y 54), con 3, 5, 7, 9 y 10 estaciones; las largas, 20, 35, 49, 63 y 77. El dueño del hotel más caro a mitad de partida gana el 53, 41, 35, 36 y 26 % de las cortas (antes 51, 42, 38, 35 y 35). Sale parecido con gente un 40 % más rápida o un 80 % más lenta.
  - *Partidas guardadas de antes* (sin `sky`): siguen cambiando cada tres rondas, con un 20 % más o menos.
- **Final de la corta:** cuando alguien completa las vueltas (3; en variantes, 2 o 4) se avisa y se termina la ronda. Como mucho hay cinco rondas por vuelta, para que tirar un solo dado no la alargue. Gana quien suma más entre dinero, parcelas, estrellas y entradas.
- **Partida larga, recta final:** hasta la ronda 12 se juega como la corta y no cae nadie. Desde la 13 (la 7 en partida rápida) la Salida deja de pagar, las noches suben tres cuartos de su precio en cada ronda (×1,75, ×2,5, ×3,25…), y otros tres cuartos por cada jugador caído, para que quien se arruina espere menos; quien no puede pagar se arruina: sus pueblos vuelven a estar en venta, sin estrellas. Gana el último en pie. Si solo quedan máquinas, la partida termina sola; y desde el menú se puede «Terminar y contar».
- **El inspector**, en las dos partidas (lo pidió Javi el 24-12-2026; para la corta, el 27): la primera vez que alguien pasa a serlo, un cartel y el narrador explican qué puede hacer; después se recuerda en una frase, y en su móvil lo tiene siempre escrito. El coche de quien se arruina se transforma en el del inspector, negro y con lupa, con la franja de su color y su figura. Sigue teniendo turno: tira los dados y visita el hotel donde cae; si ahí no hay ninguno abierto, sigue hasta el siguiente que tenga delante. Le pasa algo al azar (40 sucesos, 20 buenos y 20 malos, de la mosca en la sopa al servicio exquisito; salen de dos en dos, uno bueno y otro malo, y no se repiten hasta gastarlos) y decide él, no el suceso: subir o bajar el precio (25, 50 o 75 %, según lo gordo que sea) o, solo si es grave, cerrar. El precio se queda hasta la inspección siguiente de ese hotel. Cerrado, no paga nadie hasta que acaba la ronda siguiente; al abrir vuelve a su precio y no se puede cerrar otra vez en dos rondas. En los puentes también elige destino, sin pagar.
- **Noches con dado** (lo pidió Javi el 27-12-2026; campo `perNight` del estado): quien cae en el pueblo de otro (fase `nights`) ve de quién es y a cuánto está la noche, tira un dado y paga esas noches. No pierde turnos. En los puentes son siempre tres noches, sin dado. En un hotel cerrado no se tira ni se paga. La sociedad se propone después de pagar.
  - *Más dinero, no noches más baratas* (`PLENTY = 3`): como la estancia media son tres noches y media, se triplica todo lo que no es parcela, obra ni noche: el dinero inicial, la Salida, la maleta, la boda, los retos, las noticias, la inspección, la mordida y las multas. Las cantidades de esta sección son ya las triplicadas; con las entradas, el dinero inicial, la Salida y la ventaja por puesto subieron otra vez.
  - *Partidas guardadas de antes* (sin `perNight`): pagan una noche, con el dinero y la temporada de antes; los nombres y los precios de las parcelas sí son los nuevos.
- **Capitalismo descarnado** (lo pidió Javi el 26-12-2026; variante `crudo`, «Sí» por defecto; campo `raw` del estado):
  - *Subasta propia:* una por turno, antes de tirar y en vez de obras o trato. El dueño pone el precio de salida, nunca menos de lo que daría el banco. Los demás pujan en secreto, como en las otras subastas. Al abrirse los sobres, quien vende ve las pujas y decide (fase `sell`, pedido por Javi el 27-12-2026): si acepta, se lo lleva la puja más alta; si no, no hay venta. Si dice que no o si nadie puja, el pueblo sigue siendo suyo y no puede volver a sacarlo hasta la temporada siguiente (`unsold`). No se subastan los pueblos a medias, ni nada en la última ronda de la corta.
  - *Hacienda* (suceso `hacienda`): cada uno declara en secreto cuánto dinero lleva y paga el 10 %. Se mira a uno al azar; si ha mentido, paga el doble de lo que escondió. La multa no pasa nunca de lo que lleva encima: Hacienda no arruina a nadie.
  - *Obra con becarios:* cuesta la mitad y se tira un dado; con 1 o 2 se cae y el dinero se pierde.
  - *Mordida* (solo en la larga): antes de que decida el inspector, el dueño puede ofrecerle 150, 300, 600 o 1.500 pesetas. El inspector se las queda y hace lo que quiera; las máquinas suelen cumplir (ocho de cada diez veces con 300 o más, seis con 150).
  - Las 600 pesetas de ayuda al último se llaman *subsidio* y vienen con comentario.
- **Préstamos** (los pidió Javi el 27-12-2026 y aprobó las reglas; van con «capitalismo descarnado», sin opción propia; campo `bank` del estado):
  - *Pedir* (`borrow`): en su turno, antes de tirar y sin gastar la jugada, 2.000 o 4.000 pesetas con un pueblo solo suyo de aval. Una deuda a la vez. Presta el banco, al 25 %, o el jugador que él elija (uno por turno, y que lleve ese dinero). A Javi se le propusieron 1.000 y 2.000; al subir las noches se dobló el dinero de la partida, y con esas cantidades casi nadie pedía ni bastaban para pagar una estancia.
  - *Entre jugadores* (fases `credit` y `terms`): el otro dice que no o pone un interés del 10 al 100 %, y quien pide firma o no.
  - *Devolver:* cinco plazos iguales que se cobran solos al empezar cada turno, desde el siguiente (`quota`).
  - *El aval* sigue siendo suyo y cobra noches, pero no se vende, no se cambia ni se pone a medias; en el mapa lleva la cinta «De aval». El banco solo acepta uno que valga al menos la quinta parte de lo que presta (400 u 800 pesetas): si no, salía a cuenta pedir 4.000 por una parcela de 180 y no devolverlos. Un jugador acepta el que quiera.
  - *No pagar un plazo* (`seize`): pierde el aval con sus estrellas y sus entradas, y se perdona lo que faltaba. Si prestó un jugador, se lo queda; si fue el banco, lo subasta entre los demás, y si nadie puja queda en venta sin estrellas. Quien ha dejado de pagar pasa a moroso: el banco ya no le presta en toda la partida; los jugadores, si quieren.
  - *Arruinarse* con un préstamo: lo mismo con el aval, y pasa a inspector. Si se arruina quien prestó, los plazos que faltan se le pagan al banco (`cede`).
  - *No le llega* (fase `short`): si no puede pagar una estancia y un préstamo del banco la cubre entera, elige entre pedirlo y vender a mitad de precio como siempre.
  - *Cuándo no:* en las tres últimas rondas posibles de la corta, en la recta final de la larga ni a inspectores. Al contar, lo que se debe se resta y lo que le deben a uno se suma.
  - *Letra pequeña* (`SMALL_PRINT`): al firmar con el banco sale una de diez cláusulas de broma, que quita 50 o 100 pesetas, las da o no hace nada. No sale si se pide para pagar una estancia. Hay un premio nuevo, Usurero de Honor.
  - *Las máquinas* piden cuando una obra buena las dejaría temblando o llevan menos de ocho veces lo que les puede doler una tirada; prestan al 20 % (del 50 al 100 % si el banco ya no le fía), y las de nivel alto no prestan a quien va ganando.
  - *Medido* (800 partidas de máquinas por tamaño, de 2 a 6 jugadores): en la corta salen 0,5, 1,7, 2,7, 3,7 y 4,5 préstamos, la mitad entre jugadores; se arruina alguien en el 7, 27, 53, 71 y 86 % (sin préstamos, 11, 30, 49, 71 y 86 %), y dura 19, 30, 41, 51 y 61 minutos, entre uno y tres más. La larga, 20, 36, 50, 63 y 76. Con cuatro, quien presta gana el 31 % de las veces y quien pide, el 16 %, cuando por azar sería el 25 %: ayuda a quien ya va bien, pero no decide.
  - *Partidas guardadas de antes* (sin `bank`): siguen sin préstamos.
  - Premios de broma propios: Contable Creativo, Mano Larga y Ladrillo de Plata.
- **Corrupción inmobiliaria** (siete ideas que Javi aprobó el 27-12-2026; variante `corrupcion`, «Sí» por defecto; campo `dirty` del estado). Todo es inventado, sin partidos ni casos reales; el concejal se llama Don Honorio Ladrillo:
  - *Concejal* (`grease`): una vez por temporada, en vez de obras, trato o subasta, un sobre del 40 % de lo que cuesta la obra por una estrella en un pueblo que sea solo de uno. Con un 1 en el dado sale en el periódico: ni estrella ni sobre, y multa de lo que cuesta la obra, sin pasar de lo que lleva encima.
  - *Soplo* (`tip`): al cambiar la temporada, a uno (seis de cada diez veces, a quien va último) le dicen que construirán algo grande junto a un pueblo en venta. En su turno puede comprarlo desde donde esté, a su precio y sin gastar la jugada. A la temporada siguiente se sabe: era verdad el 65 % de las veces, y entonces quien tenga el pueblo gana dos estrellas. Con móviles, el soplo sale solo en el suyo y la tele dice que alguien sabe algo; con el mando lo oye toda la mesa, pero comprar de lejos solo puede quien lo recibió.
  - *Aeropuerto sin aviones* (suceso, una vez por partida, desde tres en juego; si no ha salido antes, en el primer cambio de temporada desde la ronda 7): cada uno pone 300 y uno al azar se lo queda en secreto. Se vota quién. Si es el más votado, con dos votos o más, devuelve el dinero y pone otro tanto, que se reparten los demás; si no, se lo queda. Con el mando lo sabe al llegarle el turno de votar.
  - *Tarjeta opaca* (`card`): una por jugador y partida, al pagar una estancia. Paga la empresa y el dueño cobra igual; con un 1 en el dado, el triple, sin arruinar a nadie. En la recta final de la larga ya no vale.
  - De los tres sucesos siguientes salen dos por partida, como mucho una vez cada uno. *Cuñado* (`testaferro`): poner un pueblo a su nombre ahorra el 20 % de lo invertido; con 1 o 2 en el dado, se queda lo que cobre el pueblo hasta que acabe la ronda siguiente. *Ley de Costas* (`costas`): un hotel de playa con dos estrellas o más derriba una o pasa un sobre del 40 % de lo que cuesta; con 1 o 2, cogen el sobre y derriban igual. *Amnistía fiscal* (`amnistia`): el periódico cuenta quién escondió dinero a Hacienda, no pasa nada y se devuelven las multas.
  - *Partidas guardadas de antes* (sin `dirty`): siguen sin nada de esto.
- **Todo el dinero, en pesetas** (lo pidió Javi el 26-12-2026): «pesetas» en las frases y el narrador, «ptas.» en botones y rótulos con sitio. Los rótulos pequeños del mapa llevan solo el número. La voz recibe las cantidades escritas en femenino, «quinientas veinte pesetas» (`src/core/cifras.ts`), porque el motor lee la cifra suelta en masculino.
- **Situaciones de risa** (textos en `gracias.ts`, viñetas en `dibujos.ts`):
  - *Siesta:* otro elige qué ponerle en el coche a quien duerme (flamenco, jamón, vaca…). Se le pega a quien pille en la misma casilla.
  - *¿Quién ha sido?* (desde tres en juego): todos señalan en secreto; el más señalado, con dos votos o más, paga 150 a cada uno que le señaló. Nunca más de lo que lleva encima: por una broma nadie vende ni se arruina.
  - *Reto en la mesa* (desde tres personas; se quita en la variante `retos`): todos hacen una payasada sentados y votan al mejor, que gana 300.
  - *Última hora* (también con dos jugadores): doce noticias que se resuelven solas y dan o quitan un poco a todos, por pueblo, por estrella, o a quien va primero o último. Los puentes, las bodas y las maletas cambian de nombre o de frase cada vez.
  - *Postales* que meten a otro o a todos, *libro de reclamaciones* al pagar una noche (una de cada tres veces; una de cada dos si es muy cara) y hasta tres *premios de broma* antes del diploma.
  - Las frases no se repiten hasta gastar su montón y todo lo cuenta el narrador, con los niveles de siempre del ajuste «Voz».
- **Por qué desde la ronda 13:** la propuesta era poder caer desde el principio y subir un 25 % por temporada. Simulada, con 6 jugadores duraba casi dos horas y el primero en caer esperaba más de una. Las partidas guardadas y la corta no llevan ninguno de los campos nuevos.
- **Duración estimada de la larga** (400 partidas de máquinas por tamaño con el motor real; se calculan 25 s por turno, 10 s por tirada del inspector y 14 s por su visita, 20 s por subasta o suceso, 50 s por reto y 8 s por broma; sin medir con personas):

| Jugadores | Mediana (y de cada 10, 8 entre) | Del primer arruinado al final | Inspecciones por partida |
| --- | --- | --- | --- |
| 2 | 19 min (14–28) | acaba ahí | 0 |
| 3 | 29 min (23–39) | 6 min | 4 |
| 4 | 40 min (32–51) | 12 min | 9 |
| 5 | 49 min (40–61) | 16 min | 16 |
| 6 | 60 min (49–79) | 23 min | 27 |

- **Con «capitalismo descarnado»** la partida dura entre uno y tres minutos más (150 partidas de máquinas por tamaño): la corta pasa de 15, 22, 29, 35 y 42 minutos a 16, 24, 30, 37 y 43, de 2 a 6 jugadores; la larga, de 19, 29, 39, 49 y 60 a 20, 31, 42, 51 y 60. En una corta de cuatro sale una subasta propia, una visita de Hacienda y seis obras con becarios, de las que se caen dos.
- **Con las noches por dado y el dinero triplicado** (partidas de máquinas): la corta dura 15, 23, 31, 38 y 46 minutos, de 2 a 6 jugadores; la larga, 17, 28, 38, 50 y 61. **Con las entradas, la moda y el mantenimiento** (1.000 partidas por tamaño): 17, 26, 34, 42 y 51 la corta; 18, 30, 41, 52 y 63 la larga. Siguen siendo estimaciones: en personas, cada estancia añade una tirada. **Con «corrupción inmobiliaria»** (1.000 partidas por tamaño): 19, 29, 37, 46 y 54 la corta; 21, 34, 46, 59 y 70 la larga. En una corta de cuatro salen trece visitas al concejal, tres soplos, un aeropuerto y tres tarjetas.
- **En La tarde de juegos** siempre se juega la corta.
- **Socios:** desde 5 jugadores, quien duerme en un hotel ajeno puede proponer comprar la mitad.
- **Tablero** (`tablero.ts`): el mapa es una maqueta 3D fotografiada de día y de noche (`arte/`, con las coordenadas en `mapa.ts`). Se compone una vez en dos lienzos a pantalla completa y la noche entra cambiando solo la opacidad. Coches, monedas, gaviota, precinto y hoteles que crecen usan `transform` y `opacity`. Es el único juego sin panel lateral: `boardW` es 1920 y el letrero va abajo a la derecha. El mapa se prepara en la pantalla de reglas (`preload`).
- **Lo que se ve en el mapa:** en invierno, el interior y sus hoteles se nievan (dibujos `…-di` y `…-ni`; fuentes 3D en `/mnt/project-files/hotel/fuentes/juego/`); el cambio de estación es un fundido con el lienzo de la noche. Cada rótulo dice lo que cuesta hoy la parcela, con «Se vende» debajo, o la noche, con «/noche» debajo del importe (en amarillo, temporada alta) y, a su lado, las estrellas en el color del dueño. Las dos palabras las pidió Javi el 27-12-2026, que no sabía qué era el importe; van en la fila de abajo para no ensanchar los rótulos sobre las casillas. Los dados ruedan sobre el mapa, un aro marca la casilla de llegada y una flecha señala el coche de quien juega.
- **Caer en el pueblo de otro** (`pay` y `payCard`): cartel grande «Benidorm es de Javi» con lo que vale la noche y, tras el dado, «3 noches a 1.050» y el total, con el marco del color del dueño, la ficha de quien paga, la cantidad y la ficha de quien cobra. Las monedas van de una a otra y bajo la ficha de cada jugador sale lo que pierde o gana. El narrador lo dice siempre, también con el mando y cuando paga una máquina. El cartel se pone arriba o abajo para no tapar el pueblo; la frase del libro de reclamaciones va al pie. En el mapa, la cartela de cada pueblo lleva la figura de su dueño (o las de los dos socios) junto a las estrellas.
- **Cantidades en voz** (`paraLaVoz` en `src/core/cifras.ts`): todo el dinero se dice en femenino («quinientas veinte») y los porcentajes, «por ciento».
- **Acercamientos** (`zoom`): el mapa se acerca a la casilla donde cae cada coche mientras frena, se queda medio segundo y vuelve (`land`; lo pidió Javi el 27-12-2026: «un zoom rápido»): suma menos de un segundo por tirada. También se amplía hacia el pueblo en las noches de 300 pesetas o más, en los Gran Hotel y al final. Solo cambia `transform`; la fila de jugadores y el letrero no se mueven. Los fuegos artificiales (`firework` en `src/ui/fx.ts`) duran 1,5 s como mucho.
- **Papeles:** los sucesos salen como portada de «El Eco del Hostelero», las postales de los clientes, con su sello, y al acabar una cuenta enseña a cada uno cuánto tiene en dinero y cuánto en hoteles.
- **Con móviles** (`movil/hotel.ts`): el mapa se mira en la tele; el móvil es el mando y guarda los secretos (pujas, precios, destinos y votos) y cuenta lo último que le ha pasado a cada uno. Con un solo mando, los secretos se piden por turnos. La tele no enseña ninguna cifra hasta que confirman todos: dice «Ya estáis todos» y abre los sobres a la vez (subastas, boda y Hacienda). Cada hotel tuyo sale con su foto, y también el que puedes comprar.
- **Pruebas:** `tests/hotel.test.ts`, `tests/hotel-entradas.test.ts`, `tests/hotel-corrupcion.test.ts`, `tests/hotel-inspector.test.ts`, `tests/hotel-tutorial.test.ts` y `tests/hotel-movil.test.ts`.

## 11. A ciegas (dibujar sin ver)

Aprobado por Javi el 27-12-2026. De 3 a 6 personas, cada una con su móvil; sin máquinas. Id `ciegas`, código en `src/games/ciegas/` y `movil/ciegas.ts`.

- **Nadie deja de mirar la tele.** Todos dibujan a la vez en su móvil, que se queda en blanco, un objeto distinto y secreto. Después la tele repite cada dibujo trazo a trazo y los demás lo adivinan en voz alta.
- **Puntos:** el autor toca en su móvil el nombre de quien acierta. Vale 3 puntos hasta el 40 % del dibujo, 2 hasta el 80 % y 1 después; el autor suma lo mismo. Se perdona segundo y medio entre el grito y el toque. Mientras se ve la respuesta puede corregir o marcar a un segundo acertante. Si nadie acierta, no puntúa nadie.
- **El lápiz loco:** ronda especial, por turnos. Se dibuja mirando la tele, pero el lápiz va en espejo, boca abajo, de lado o con 1,3 segundos de retraso. Los puntos, según los 50 segundos que hay.
- **Galería:** se cuelgan todos los dibujos y cada uno vota en su móvil el más desastroso, que no puede ser suyo. Suma 1 punto; con empate, 1 para cada autor.
- **Fluidez del trazo:** el dibujo avanza en cada refresco de la pantalla (`corre` en `index.ts`) y la punta se mueve justo lo que toca (`gasta` en `trazos.ts`). Medido en la Xiaomi con la misma pantalla (28-12-2026): pintando con un reloj de 40 ms, el 60 % de los fotogramas llega tarde; en cada refresco, el 0,86 %. Al acabar el dibujo, y en pausa, no se pinta nada. Para jugar contra la tele con móviles que dibujan solos: `scripts/movil-que-dibuja.mjs`.
- **Modalidad** (pedida por Javi el 27-12-2026): las dos (de serie), solo a ciegas o solo el lápiz loco. En esta última, las rondas son turnos con el lápiz loco: cada uno dibuja las mismas veces y con un truco distinto. En el estado, `rondas: 0` y `vueltas`.
- **Variantes:** modalidad, rondas (3, 2 o 1), objetos (mezclados, fáciles o difíciles) y tiempo (45, 30 o 60 segundos). En partida rápida, una ronda; en La tarde, además, el lápiz loco.
- **Objetos** (`palabras.ts`): 120 fáciles y 140 difíciles, de 11 letras como mucho para que quepan en la galería. Los 100 últimos se recuerdan en el guardado (`dibujos`) para no repetirlos.
- **Trazos** (`trazos.ts`): papel de 1000 × 1000, cuatro caracteres por punto, 3.000 puntos por dibujo como mucho. El móvil los manda por partes; en pausa o sin wifi esperan en el móvil. La tele no guarda en cada trozo, sino en el siguiente cambio. Una partida guardada a medio dibujar con el lápiz loco repite ese turno.
- **Secreto:** el objeto de cada uno solo viaja a su móvil (`viewFor`); a los demás, cuando ya se ve la respuesta.
- **La tele nunca se queda parada:** a un móvil sin conexión no se le espera, y con el mando se puede terminar el dibujo, decir quién acierta, saltar un turno o cerrar la votación.
- **Pruebas:** `tests/ciegas.test.ts`.

## 12. Al volante (España sin frenos, La carrera de cacharros y El mundo sin paracaídas)

Aprobados por Javi el 28-12-2026, tras jugarlos en su tele en una aplicación aparte. De 1 a 8 personas con el móvil de volante, inclinándolo o con el dedo; también con las flechas del mando, para uno. Todo está en [España sin frenos](ESPANA-SIN-FRENOS.md) y [La carrera de cacharros](CARRERA.md): reglas, cómo pasan los móviles de la mesa al volante y qué falta por medir. No se guardan a medias ni entran en La tarde de juegos.

«El mundo sin paracaídas» lo pidió Javi el mismo día: la mecánica del autobús, pero en avión y por el mundo. Reglas, mandos y cómo está hecho, en [su guía](AVION.md).

## 13. Última llamada (el aeropuerto, entre todos)

Reglas aceptadas por Javi el 28-12-2026, con el nombre elegido por él y una petición: mucho humor y situaciones cómicas por la tensión. De 2 a 6 personas, cada una con su móvil; sin máquinas. Id `aeropuerto`, código en `src/games/aeropuerto/` y `movil/aeropuerto.ts`.

- **A una:** gana o pierde la mesa entera. Hay seis puestos (facturación, seguridad, maletas, embarque, pista y torre) que se reparten entre todos; cada turno cambian los puestos y los botones.
- **Hay que hablar:** a cada uno le sale en el móvil un aviso, y nueve de cada diez veces el botón lo tiene otro. Se dice en voz alta. Unas veces dice lo que hay que pulsar y otras es una pista («El gaitero ha empezado otra»).
- **Paciencia de los pasajeros:** es la vida del equipo y se ve en la tele. Un aviso perdido la gasta (30 puntos entre el número de jugadores, en Normal); arreglarlo suma 2 entre todos. Pulsar por pulsar atasca el botón 2,5 s y gasta 3 entre todos. Un toque doble sobre algo recién arreglado no castiga. A cero, se cierra el aeropuerto.
- **Jornada:** cinco turnos de dos minutos (o tres; en partida rápida, tres de 90 s). El primero es tranquilo y el último, el puente de agosto; en medio, sin repetir: niebla (el aviso sale empañado y se frota), huelga en la torre (sus botones van de mano en mano), megafonía rota (los avisos, solo con la i), cambio de turno (a la mitad, cada uno hereda los botones de otro) y animales sueltos.
- **Vuelos:** los que salen pasan por varios puestos y acaban en la torre; los que llegan empiezan por ella. Sin pista, dan dos vueltas y aterrizan donde pueden.
- **Apuros:** con los nervios, a alguien le cae el café en los botones, le llama su madre, le preguntan por el baño, le manda un audio el jefe o le confunden con un famoso. Tapan sus botones hasta que contesta. Cada uno sale de cinco a diez veces por jornada: tiene varios textos (`mas` en `frases.ts`), que van rotando.
- **Todos a la vez:** una vez por turno, desde el segundo, hay que apretar juntos dos segundos y medio (la foto, la inspectora, la ola…). No se repite el mismo en una jornada. El reloj del turno espera.
- **Mejoras:** entre turnos se vota una de tres. Gana la más votada; con empate, la primera.
- **Final:** de una a cinco estrellas (65 % avisos arreglados, 35 % paciencia) y una medalla en broma para cada uno, todas distintas.
- **Dificultad:** Tranquilo, Normal y Caos cambian el tiempo, el castigo y cuántas pistas salen. Además el tiempo se ajusta solo (`ritmo`): se acorta si la mesa va sobrada y se alarga con cada fallo. Probado con personas simuladas de distinta soltura; la prueba automática vigila que Caos sea más difícil que Normal.
- **Avisos fáciles:** cada uno los pone en su móvil antes de empezar el turno (para los peques). Dicen el puesto y el botón tal cual, con más tiempo.
- **Botones** (`mandos.ts`): unos sesenta. Se tocan, se elige una opción, se dan golpes o se mantienen apretados. Como mucho seis por persona y cuatro filas de opciones, y ninguna palabra de más de ocho letras en las opciones, para que quepan en 360 × 640.
- **Tele:** el reloj avanza cada 200 ms pero solo toca lo que cambia (en un turno sin sucesos, una vez por segundo). Sin animaciones infinitas. Con la pausa se para todo.
- **Móvil sin conexión:** cuando la mesa lo nota (unos 30 s sin contestar), no le llegan avisos, no se piden los suyos y no se le espera.
- **Guardado:** al cambiar de fase y al pausar, no en cada aviso.
- **Pruebas:** `tests/aeropuerto.test.ts`. Medido en la Xiaomi (1.50.1), una partida entera: 3,37 % de fotogramas lentos y 202 MB. Falta probar con móviles de verdad.

## 14. La aventura (El robo de los 52 domingos)

Pedida por Javi el 28-12-2026, que no quiere que se le cuente el final: **aquí no se destripa nada**. La historia la escribió el creativo (`docs/aventura/guion.md`, en su rama) y también las pinturas. De una a seis personas, sin máquinas. Id `aventura`, código en `src/games/aventura/` y `movil/aventura.ts`. Cómo se toca, en [su guía](AVENTURA.md).

- **Ocho capítulos.** Se guarda sola en cada paso, y al salir queda en «Seguir jugando». Si la misma gente (por su móvil o por su nombre) empieza otra, se le ofrece seguir la que tenía; la de antes no se borra. En el inicio va la primera, en grande.
- **Tres clases de paso:** escenas que se leen (y se oyen) con OK, pruebas y tres tramos al volante: avión, autobús y carrera de cacharros. En los tramos vale llegar de cualquier manera, y «Que conduzca Anselmo» los salta.
- **Pruebas:** dieciocho mecánicas, casi todas con el aire de un juego de la casa (sopa de letras con signos, dominó, escoba, damas, oca, diferencias, mostrador del aeropuerto…). Las cajas de escape son cuatro cerraduras seguidas.
- **Nadie se queda atascado:** cada prueba tiene tres pistas (cuestan decir en voz alta que don Anselmo tiene razón) y «Enséñanoslo», que la resuelve a la vista. No hay reloj ni se pierde nada.
- **Una persona sola** lo ve todo en la tele. **Con móviles**, quien lleva el mando tiene flechas y OK; los datos y el alfabeto se reparten entre los demás, que los cuentan en voz alta. El mando pasa de uno a otro en cada prueba y cualquiera puede cogerlo. «Datos en la tele» los enseña a todos.
- **Cuaderno**, en la tele y en el móvil, con todo lo encontrado, el alfabeto y el álbum de los desastres.
- **Cerezas escondidas** en algunas pruebas: con las suficientes hay una última partida.
- **Pruebas automáticas** (`tests/aventura.test.ts`): se juega entera de una a seis personas, y cada prueba está bien planteada y se puede terminar.
