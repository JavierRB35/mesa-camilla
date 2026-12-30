# Encargo: «La Mesa Camilla», juegos de mesa de siempre para la tele (Android TV)

Eres el desarrollador de una app nueva y completa. Trabaja de forma autónoma: crea el repositorio, escribe la especificación, programa, prueba, compila y publica sin pedir confirmación en cada paso. Informa a Javi de cada hito en español sencillo, con frases cortas.

Este documento es todo lo que necesitas: resume el diseño del creativo (adjunto aparte como PDF, «La Mesa Camilla: diseño de la app de juegos de mesa para TV»), los límites del aparato medidos en otro proyecto de Javi (Enigma TV) y las técnicas que allí funcionaron.

---

## 0. Primer entregable: la especificación técnica

Antes de programar, escribe `docs/ESPECIFICACION.md` en el repositorio: una especificación que cualquier desarrollador pueda seguir. Debe incluir:

- el modelo de datos de cada juego (estado, jugada, guardado);
- las reglas como funciones puras;
- la interfaz por pantalla;
- los niveles de la máquina;
- los límites de la tele (sección 2 de este documento);
- los criterios de aceptación (sección 9).

Añade también `CLAUDE.md` con los comandos y recetas («añade una variante», «publica una versión»).

---

## 1. El producto

- **Nombre:** La Mesa Camilla. **Lema:** «Los juegos de siempre, en el sofá de siempre».
- **Qué es:** app offline para Android TV, en español.
  - Sin servidores, sin cuentas, sin anuncios ni compras.
  - Sin IA en tiempo de ejecución: la máquina juega con algoritmos clásicos.
- **Para quién:** familias con adultos y mayores de 50, jugando juntos en el salón.
  - De 2 a 6 jugadores o equipos en una sola pantalla, por turnos.
  - Se puede completar la mesa con rivales de la máquina, en 3 niveles.
- **Los seis juegos:**
  1. Parchís de 4 y de 6
  2. Juego de la Oca
  3. Damas
  4. Dominó
  5. Cuatro en raya (incluye el tres en raya como «aperitivo»)
  6. Bingo de salón
- **Juegos descartados y por qué:**
  - **Chinchón:** fuera, porque exige cartas ocultas por jugador.
  - **«Conecta 4»:** es marca registrada. Usa siempre el nombre genérico «Cuatro en raya».
- **Sin marcas ajenas:** el parchís y la oca son tradicionales y de dominio público. No copies el aspecto de ninguna marca comercial.

### Principios del creativo (obligatorios)

1. **Se lee desde el sofá** (3 m, tele de 43–65″ a 1080p). El texto más pequeño mide 36 px en el lienzo de 1920 × 1080.
2. **Nunca se escribe.** Nombres, ajustes y partidas se eligen de listas.
3. **Tres botones bastan:** flechas, OK y Atrás. El ratón hace lo mismo.
4. **Colorido, con ambiente y efectos divertidos.** Cada juego es una pequeña fiesta familiar: colores vivos, una escena con ambiente alrededor del tablero y efectos que hacen reír en los grandes momentos (comer, caer en la oca, cantar bingo, ganar). Detalle en la sección 4.1.
   - La fiesta va en los momentos de juego, no de fondo: nada parpadea, brilla en bucle ni se mueve sin motivo, porque cansa la vista y la caja no lo aguanta (sección 2).
5. **Todo a la vista.** Ningún juego depende de esconder información a otro jugador de la misma pantalla (el dominó tiene un modo propio, ver 6.4).
6. **La partida no se pierde nunca.** Se guarda sola tras cada turno.
7. **Humor de familia.** Frases que pican sin burla ni crueldad.

### Orden de prioridades al decidir

Diversión > facilidad > calidad visual > estabilidad > sencillez > rendimiento > variedad.

Esto no anula los límites duros de la tele de la sección 2.

---

## 2. El aparato y sus límites (medidos, no negociables)

| Componente | Detalle |
|---|---|
| Caja | Xiaomi TV Box (MiTV-AFKR0), Google TV, Android 11 |
| Procesador | Amlogic S905X4: 4 × Cortex-A55 a 2 GHz |
| Gráfica | **Mali-G31, de gama muy baja. Es el cuello de botella** |
| Memoria | 2 GB de RAM, unos 700 MB libres |
| Pantalla | 1920 × 1080 a 60 Hz. La WebView da 960 × 540 CSS con DPR 2 |
| WebView | Chrome reciente (158) |
| Mandos | Mando de flechas (Arriba, Abajo, Izquierda, Derecha, OK, Atrás) y ratón USB. **No hay pantalla táctil** |
| Depuración | adb por wifi en `192.168.0.12:5555` (Javi la deja activa mientras trabajas) |

**Lo aprendido en Enigma TV:** redibujar toda la pantalla cuesta unos 19 ms por fotograma en esta gráfica. Por eso:

1. **Presupuesto de 16 ms por fotograma.** Mídelo en la caja desde la primera semana, no al final.
2. **Si no se mueve nada, no se dibuja nada.**
   - Ninguna animación CSS `infinite` de adorno.
   - Ningún bucle de `requestAnimationFrame` vivo cuando no hay nada que animar.
   - Objetivo: **en reposo, menos de 50 fotogramas en 10 s**.
3. **Ningún filtro en vivo:** nada de `filter: blur`, `backdrop-filter`, `drop-shadow`, ni SVG `feGaussianBlur` o `feTurbulence`.
   - Las texturas (madera, papel, fieltro) y las sombras se «hornean» en imágenes.
   - Pueden ser JPG/WebP generados al compilar, o un SVG pintado una vez en un `<canvas>` y mostrado como imagen.
   - El tablero de cada juego es una imagen estática. Encima van solo las piezas.
4. **Lo que se mueve, solo con `transform` y `opacity`,** en capas pequeñas (`will-change: transform` únicamente durante la animación).
5. **`box-shadow` fijos, nunca animados.**
6. **Margen de seguridad del 5 %** (96 px a los lados y 54 px arriba y abajo, en 1920 × 1080). Nada interactivo ni texto fuera de él.
7. **Zonas enfocables de al menos 56 px CSS.** Con el foco, marco dorado de 6 px y crecimiento del 8 % (solo `transform`).
8. **Una animación de juego dura de 250 a 900 ms como máximo** y termina con una sola caída suave.
   - Excepción: los **festejos** de la sección 4.1 (papel picado, serpentinas, estrellitas) pueden durar hasta 1,5 s y mover como mucho 16 piezas pequeñas horneadas, solo con `transform` y `opacity`. Al terminar, la pantalla queda quieta.
   - Cada festejo nuevo se mide en la caja con el mismo criterio que el resto (≥ 55 fps, ningún hueco > 100 ms). Si no llega, se recorta: menos piezas o menos tiempo.

### Cómo medir (incluye las cifras en cada PR que toque la interfaz)

```bash
adb connect 192.168.0.12:5555
adb -s 192.168.0.12:5555 shell dumpsys gfxinfo <paquete> reset
# Reposo: no tocar nada durante 10 s
adb -s 192.168.0.12:5555 shell dumpsys gfxinfo <paquete> | grep -E "Total frames|50th|90th|Janky"
# Animación (mover una ficha): reset, pulsar la tecla y, 1,5 s después:
adb -s 192.168.0.12:5555 shell dumpsys gfxinfo <paquete> framestats
```

- La duración por fotograma que da `gfxinfo` tiene **un suelo de unos 18 ms** en esta caja, incluso para un cambio mínimo. Por eso se mide también la fluidez entregada:
  - toma las filas de `---PROFILEDATA---` con `FLAGS=0`;
  - fps = (n − 1) / (último − primer `INTENDED_VSYNC`).
- **Criterio práctico:**
  - reposo: < 50 fotogramas en 10 s;
  - animaciones: ≥ 55 fps entregados y ningún hueco > 100 ms.
- Bajar a 720p no ayudó en Enigma. No lo uses salvo que todo lo anterior falle.
- Para simular las teclas del mando: `adb shell input keyevent DPAD_LEFT|DPAD_RIGHT|DPAD_UP|DPAD_DOWN|DPAD_CENTER|BACK`.

---

## 3. Pila técnica recomendada (probada en Enigma TV)

- **Web:** Vite + TypeScript estricto + Vitest. DOM, CSS y SVG para la interfaz y las piezas, sin frameworks pesados.
  - Un `<div>` raíz de 1920 × 1080 escalado a la pantalla con CSS `zoom`. Así todas las medidas del creativo se usan tal cual en px.
- **Android:** Capacitor (CLI con Node ≥ 24), `targetSdk` 35, orientación horizontal y pantalla completa inmersiva.
  - **App id propio,** por ejemplo `app.mesacamilla.tv` (no reutilices ninguno de Enigma).
  - Nombre «La Mesa Camilla».
- **Manifiesto de tele:**
  - `LEANBACK_LAUNCHER`, además de `LAUNCHER` para poder probarla en una tablet;
  - `android:banner` de 320 × 180;
  - `uses-feature` `android.hardware.touchscreen` y `android.software.leanback` con `required="false"`.
- **Botón Atrás:** el plugin `@capacitor/app` (evento `backButton`). En el navegador, `Escape`/`Backspace` y el clic derecho hacen lo mismo.
- **Guardado:** `localStorage` con una clave fija (`mesacamilla.save.v1`), `SAVE_VERSION` y migraciones `n → n+1`.
  - Opcionalmente, una copia nativa con `@capacitor/preferences` por si se vacía el almacenamiento web.
  - Sanea siempre lo que se lee: nunca debe romper el arranque.
- **Sonido:** Web Audio sintetizado o muestras OGG cortas: madera, dados en cubilete, papel, campanilla, bombo.
  - El sonido de ambiente de cada juego (sección 4.1) es un bucle OGG de 30 a 60 s, flojito. El sonido no gasta gráfica, así que puede sonar continuo.
  - Música opcional y apagada por defecto durante la partida.
- **Voz narradora (opcional):** un plugin nativo pequeño con `android.speech.tts.TextToSpeech` en español.
  - La `speechSynthesis` de la WebView no es fiable en Android TV.
  - Todo lo que diga la voz aparece también escrito en el panel.
- **Fuentes libres, empaquetadas** (sin red): Atkinson Hyperlegible para el texto y Lora o Libre Caslon para los títulos (paquetes `@fontsource/...`).

### Técnicas de mando que funcionaron (impleméntalas tú; son genéricas)

1. **Navegación espacial con las flechas:**
   - Al pulsar una flecha, recoge los elementos enfocables visibles del ámbito activo: el diálogo superior (`[aria-modal="true"]`) o, si no hay, la pantalla.
   - Elige el que tenga menor `distancia_en_la_dirección + 2 × desvío_lateral`, descartando los que no avanzan al menos 4 px.
   - Llama a `preventDefault()` y a `focus({ preventScroll: true })`, y después a `scrollIntoView({ block: 'nearest' })`.
   - Si nada tiene el foco, enfoca el primero.
   - **En los tableros no uses la navegación genérica:** cada juego decide qué es válido (por ejemplo, solo las fichas que pueden moverse) y en qué orden se recorre.
2. **El foco no se pierde al redibujar:**
   - Si al pulsar OK se redibuja el contenedor y desaparece el elemento enfocado, devuelve el foco al elemento con el mismo índice en el mismo contenedor.
   - Reintenta con `setTimeout` a 0 y a 250 ms.
   - **Siempre hay uno, y solo uno, con foco.**
3. **Protección contra clics de más** (en captura, en `window`):
   - ignora el Intro con `e.repeat`, porque mantener OK repite la tecla;
   - ignora un Intro que llega menos de 400 ms después de un `pointerdown`/`pointerup`, porque algunas teles convierten el clic del ratón también en OK;
   - ignora un segundo `click` sobre el mismo elemento en menos de 140 ms.
4. **Ratón:**
   - el foco sigue al puntero (`pointerenter` enfoca);
   - el recuadro de foco es el mismo con ratón y con mando;
   - `cursor: pointer`;
   - el estilo de *hover* solo dentro de `@media (hover: hover)`.
5. **Botones de juego:** `<button>` reales o `role="button" tabindex="0"` que respondan a Intro y Espacio.

### Firma y actualizaciones (como en Enigma)

- **Firma:**
  - Javi firma con **la misma clave que Enigma** (PKCS12, alias `enigma`). Pídele el archivo `.p12` y su contraseña para usarlos fuera del repositorio.
  - **Nunca subas la clave ni la contraseña a GitHub**, ni a ningún sitio público.
  - Firma con `apksig` (Maven Central, firma v2) desde un script `scripts/sign-apk.sh`, que debe comprobar la huella SHA-256 esperada del certificado.
- **CI (GitHub Actions):**
  - pruebas en cada push;
  - la APK *release* **sin firmar** solo se compila cuando sube la versión de `package.json` (o a mano), para ahorrar minutos;
  - la deja como *prerelease* `build-v<versión>` del propio repositorio, y se firma fuera.
- **Versión:**
  - una sola fuente, `package.json`;
  - `versionCode` = mayor × 10000 + menor × 100 + parche, con la misma fórmula en `build.gradle` y en Vite (`__APP_VERSION__`).
- **Canal de actualizaciones propio:**
  - un repositorio **público** solo con lanzamientos y un `latest.json`: `{ packageName, versionName, versionCode, apkUrl, apkSha256, apkSize, notes }`;
  - la app lo lee como mucho una vez al día, valida cada campo (URL dentro del canal, SHA-256 de 64 hexadecimales, tamaño razonable) y, si hay versión nueva, enciende un aviso discreto en Ajustes;
  - **nunca interrumpe una partida**;
  - un plugin nativo descarga la APK, comprueba el SHA-256 y abre el instalador (permiso `REQUEST_INSTALL_PACKAGES`);
  - un *workflow* del canal publica: cuando llegan `entrada/<apk>` y `entrada/publicar.json`, crea el lanzamiento `vX.Y.Z` y reescribe `latest.json`.
- **Instalación en la tele:**
  - `adb -s 192.168.0.12:5555 install -r <apk firmada>`;
  - si trabajas en la nube, hazlo desde el PC de Javi con su permiso.

---

## 4. Estilo visual

Una mesa de salón de los años 60–70 vista desde arriba, con luz de tarde y ambiente de fiesta familiar: madera noble, tapete de fieltro, cartulina, latón, formica de colores, banderines y farolillos. **Colores vivos, alegres y cálidos**, como una cocina de formica, un mantel de verano o una verbena de pueblo. Sin neones fluorescentes ni brillos de casino o de máquina tragaperras.

Cada juego usa uno de tres materiales:

- **madera:** parchís, damas y cuatro en raya;
- **papel antiguo:** oca y cartones de bingo;
- **tela:** tapete del dominó y del bingo.

| Uso | Color |
|---|---|
| Fondo de la mesa (nogal) | `#3B2A20` |
| Superficie de juego (crema de papel) | `#F3E9D2` |
| Texto principal (tinta sepia) | `#2B211B` |
| Foco del mando (dorado viejo) | `#D9A441` |
| Acento y botones (rojo cereza; con texto crema da 7,4:1) | `#8E1C24` |
| Tapete (verde billar) | `#2E6B47` |

**Colores de fiesta** para escenas, banderines, tarjetas de juego y festejos (no para texto pequeño):

| Color | Valor |
|---|---|
| Turquesa formica | `#26A69A` |
| Coral | `#F26B5B` |
| Amarillo limón | `#F7D046` |
| Azul cielo | `#4FA3E0` |
| Rosa clavel | `#E2557C` |
| Verde menta | `#7CCB8F` |

Cada juego tiene su color de fiesta dominante en su tarjeta de inicio y en su escena.

- **Contraste del texto ≥ 7:1.** El color **nunca** es la única pista: todo lo que se distingue por color se distingue también por forma, icono o texto.

### Identidad de cada jugador (la misma en todos los juegos de la tarde)

| Jugador | Color | Forma | Grabado |
|---|---|---|---|
| 1 | Amarillo girasol `#F2BE22` | Círculo | Sol |
| 2 | Azul cobalto `#2058C9` | Cuadrado | Ancla |
| 3 | Rojo amapola `#D7322B` | Triángulo | Corazón |
| 4 | Verde hierba `#2F9A45` | Rombo | Hoja |
| 5 | Naranja mandarina `#F27A1F` | Hexágono | Flor |
| 6 | Morado violeta `#8A3FC2` | Estrella de 5 puntas | Luna |

La forma basta por sí sola, también con daltonismo. Las fichas llevan un borde de tinta oscura de 3 px para destacar sobre cualquier superficie, también sobre el crema.

### Tipografía y composición (en px del lienzo de 1920 × 1080)

- **Tamaños de letra:**
  - títulos en serif, de 64 a 72 px;
  - texto en Atkinson Hyperlegible, de 36 a 44 px;
  - números de dados, casillas y bolas, ≥ 56 px.
- **Tablero:** un cuadrado de unos 980 × 980 a la izquierda.
- **Panel derecho (760 px):**
  - de quién es el turno, con su ficha en grande;
  - el dado;
  - una frase corta de lo que toca («Elige ficha para mover 5»);
  - los botones (Deshacer jugada, Menú).

### 4.1 Color, ambiente y efectos divertidos

Los juegos tienen que ser **coloridos, con ambiente y con efectos divertidos**. Es lo que hace que apetezca volver a jugar mañana. Todo esto se consigue dentro de los límites de la sección 2: el ambiente se hornea en imágenes y en sonido, y el movimiento se reserva para los momentos de juego.

**Escena de cada juego.** Alrededor del tablero, en la imagen de fondo horneada, hay una escena con detalles que dan ambiente:

| Juego | Escena | Detalles | Sonido de ambiente |
|---|---|---|---|
| Parchís | Mesa camilla en el salón, de tarde | Brasero, tapete de ganchillo, taza de café, bandeja de pastas | Reloj de pared y radio lejana |
| Oca | Terraza de verano | Botijo, abanico, sombra de parra | Chicharras y golondrinas |
| Damas | Casino del pueblo | Mesa de mármol, periódico doblado, café con leche | Murmullo de tertulia |
| Dominó | Bar de barrio | Mesa de mármol, caña y plato de aceitunas | Barra, cucharillas y risas |
| Cuatro en raya | Cocina de formica | Hule de cuadros, frutero, radio de transistores | Olla al fuego y cucharas |
| Bingo | Salón de fiestas o verbena | Banderines, farolillos, guirnaldas de papel | Charla de feria y orquesta lejana |

- **La escena cambia por momentos, no en bucle:** pasa de una imagen a otra cuando ocurre algo en la partida o en el reloj, con un fundido de `opacity` de 300 ms y luego queda quieta. Ejemplos:
  - la taza de café se va vaciando con los turnos;
  - de noche (según la hora real) se encienden las lámparas o los farolillos;
  - cuando alguien está a punto de ganar, se cuelgan más banderines;
  - el reloj de pared marca la hora real y se actualiza una vez por minuto.
- **El sonido de ambiente** suena flojito, por debajo de los efectos y de la voz. Está encendido por defecto, se apaga en Ajustes y baja todavía más con Voces claras. Se pausa mientras habla la voz narradora.

**Efectos divertidos (festejos).** Los grandes momentos se celebran con un efecto corto, de dibujo animado, y su sonido. Como mínimo:

| Momento | Efecto | Sonido |
|---|---|---|
| Comer en el parchís | Estrellitas alrededor de la ficha comida y bocadillo de cómic «¡ZAS!» | «¡Zas!» y silbido de caída |
| Caer en la oca | Dos o tres plumas que caen en vaivén | Graznido |
| Caer en el pozo o la cárcel | Bocadillo «¡Ay!» y nubecilla dibujada | Chapoteo o cerrojo |
| Coronar en las damas | Una corona de latón que cae sobre la ficha y rebota una vez | Campanilla |
| Cerrar o dominar en el dominó | Las fichas dan un golpe en la mesa a la vez | Golpe de fichas y «¡Dominó!» |
| Cuatro en raya | Las cuatro fichas ganadoras dan un saltito en ola | Escala alegre de xilófono |
| Línea y bingo | Serpentinas y papel picado de colores | Matasuegras y fanfarria de feria |
| Ganar la partida | Lluvia de papel picado con los colores del ganador antes de que aparezca el diploma | Pasodoble o fanfarria |

- **Reglas de los festejos:**
  - solo en momentos de juego; nunca de fondo ni en los menús;
  - como mucho 1,5 s y 16 piezas pequeñas horneadas (imágenes, no partículas calculadas), solo con `transform` y `opacity`;
  - nunca tapan el tablero ni el texto del panel más de 1 s;
  - nada de destellos ni cambios bruscos de luz (como mucho 3 cambios de brillo por segundo), por las personas sensibles a la luz;
  - al terminar, todo queda quieto y vuelve el reposo de la sección 2.
- **Ajuste «Efectos de fiesta»:** muchos (por defecto), pocos (solo ganar y bingo) o ninguno. Con «Animaciones mínimas» se pasa a «pocos».

**Lo que no cambia:** el texto se lee sobre fondos lisos con contraste ≥ 7:1, el color nunca es la única pista y la escena no distrae del tablero: sus detalles van en los bordes y con menos contraste que las piezas.

---

## 5. Sistemas comunes

### 5.1 Pantalla de inicio

- Primera tarjeta: **Seguir jugando**, si hay partidas guardadas. Lleva:
  - una miniatura del tablero;
  - el juego y quién juega;
  - la fecha relativa («ayer, 18:40»);
  - quién va ganando.
- Debajo, las **seis tarjetas de juego** en una fila, con su ilustración, y **Ajustes**.
- Un botón **Salir** que cierra la app.

### 5.2 Preparar la mesa sin escribir

1. **Juego:** elige entre las tarjetas.
2. **Jugadores:** de 2 a 6 asientos alrededor de una mesa dibujada. Cada asiento es **Persona**, **Máquina** (con su nivel) o **Vacío**.
3. **Nombre:** de una lista de unos 120 nombres españoles comunes y de familia (Abuela, Abuelo, Mamá, Papá, Tía, Tío, Prima, Primo…).
   - Orden alfabético, con saltos por letra (Izquierda y Derecha saltan de letra).
   - Arriba, los **habituales**: perfiles ya guardados.
4. **Identidad:** color y forma de la tabla de la sección 4. Si ya la tiene otro jugador, sale marcada como ocupada.
5. **Equipos**, en los juegos que lo admiten: se agrupan asientos en parejas o tríos. Un equipo comparte turno y piezas.
6. **Reglas:** una pantalla con las variantes del juego. Cada una lleva:
   - su valor por defecto;
   - una frase que explica qué cambia;
   - la opción de guardarlas como «Reglas de casa».
7. **Duración:** Partida rápida (unos 15 min) o Partida completa.

### 5.3 Mando y ratón

| Acción | Mando | Ratón |
|---|---|---|
| Mover el foco | Flechas | Pasar el puntero |
| Confirmar | OK | Clic izquierdo |
| Deshacer o volver | Atrás | Clic derecho |
| Recorrer opciones válidas | Izquierda y Derecha | Rueda |
| Menú de pausa | Mantener Atrás 1 s (y botón Menú en el panel) | Botón Menú en pantalla |

- El foco **solo** salta entre opciones válidas. Si solo hay una jugada posible, viene marcada y basta con OK.
- En la partida, un Atrás corto cancela la selección en curso. Si no hay nada que cancelar, abre la pausa.

### 5.4 Jugada en dos pasos y deshacer

- **Elegir.** Aparece una vista previa: ficha fantasma en el destino y camino marcado con puntos.
- **Confirmar con OK.** Atrás antes de confirmar cancela sin coste.
- **Deshacer jugada.** Tras confirmar, el panel ofrece este botón durante el resto del turno y hasta que el siguiente jugador haga algo.
  - Nunca deshace una tirada de dado ni una bola de bingo: solo la decisión tomada con ese resultado.
  - Se puede desactivar en Ajustes.
- Implementación recomendada: estado inmutable y una pila de estados del turno.

### 5.5 Rivales de la máquina

| Nivel | Personaje (retrato fijo) | Cómo juega |
|---|---|---|
| Paseo (fácil) | Doña Remedios | Jugadas válidas casi al azar; nunca busca comer. Comenta con cariño |
| Tertulia (medio) | Don Anselmo | Sentido común: come si puede, protege fichas, evita peligros obvios |
| Maestro (difícil) | La prima Lola | Calcula varias jugadas por delante, bloquea y aprovecha errores. Presume un poco |

- **Tiempo de respuesta:** la máquina tarda entre 1 y 2 s en jugar, para que se vea lo que hace. En la partida rápida de damas, 1 s.
- **Sugerencia:** si una persona juega sola contra la máquina, un ajuste permite pedir la mejor jugada pulsando dos veces Arriba.
- **Coste de cálculo:**
  - la búsqueda (minimax/expectimax) se hace en un **Web Worker** o en trozos, para no congelar la pantalla;
  - límite de tiempo de unos 500 ms en esta CPU.

### 5.6 Guardar y reanudar

- **Guardado automático** al final de cada turno: se pierde como mucho el turno en curso.
- **Hasta 6 partidas** a la vez, una por «mesa». Al llenarse, la app ofrece sustituir la más antigua.
- **Pausa:**
  - **Guardar y salir.**
  - **Abandonar,** con confirmación de dos botones grandes. «Seguir jugando» lleva el foco por defecto.
- **Al reanudar:** un resumen con los jugadores y 2 o 3 datos clave («Carmen tiene 3 fichas en casa, Pepe está en el pozo»).
  - Ahí se puede cambiar una persona por la máquina.
- **Perfiles con estadísticas:** partidas, victorias, fichas comidas, veces en el pozo… Se usan en el humor de la siguiente tarde.

### 5.7 Ajustes

- **Animación:**
  - Velocidad: tranquila, normal o rápida;
  - Animaciones mínimas: las fichas aparecen en su sitio, sin trayecto.
- **Turno:**
  - Tirada automática;
  - Deshacer jugada: sí o no.
- **Fiesta:**
  - Efectos de fiesta: muchos, pocos o ninguno (sección 4.1).
- **Sonido:**
  - efectos;
  - sonido de ambiente (encendido por defecto, flojito);
  - música;
  - voz;
  - Voces claras: voz más alta y efectos más bajos, para quien usa audífono.
- **Otros:**
  - Sugerencias contra la máquina;
  - Buscar actualizaciones.

### 5.8 Final de partida

Un **diploma de papel antiguo**, quieto hasta que se pulsa OK. Lleva:

- el nombre del ganador y su ficha;
- la fecha;
- tres datos de la partida.

Antes de que aparezca el diploma, una lluvia corta de papel picado con los colores del ganador (sección 4.1, como mucho 1,5 s). Después, el diploma queda quieto. Música corta de 4 a 5 segundos.

---

## 6. Los juegos

Para cada juego: reglas como funciones puras (`estadoInicial`, `jugadasLegales`, `aplicar`, `fin`), tests de sus reglas y un test que juegue partidas completas máquina contra máquina, con semillas, y termine sin errores ni bucles.

### 6.1 Parchís de 4 y de 6 (reglas españolas). Es el juego estrella

**Material y recorrido:**

- 4 fichas por jugador y un dado.
- Recorrido de 68 casillas en el tablero de 4 (cruz) y de 102 en el de 6 (hexágono, 17 por color).
- Cada color tiene un pasillo final de 7 casillas que acaba en la meta.

**Reglas por defecto:**

- **Orden:** empieza quien saque más. Se juega en sentido contrario a las agujas del reloj.
- **Salir de casa:**
  - se sale con un 5 a la casilla de salida;
  - si hay fichas en casa y la salida no está bloqueada por dos fichas propias, es obligatorio sacar;
  - si al sacar hay dos fichas en la salida y una es ajena, se come la ajena; si las dos son ajenas, se come la última que llegó.
- **Seis:** se vuelve a tirar. Sin fichas en casa, el 6 cuenta como 7.
- **Tres seises seguidos:** la última ficha movida vuelve a casa, salvo que esté en el pasillo final.
- **Comer:** al caer en una casilla normal con una sola ficha ajena, esa ficha vuelve a casa y quien come cuenta 20 con cualquiera de sus fichas.
- **Seguros:** 12 casillas (18 en el de 6, tres por color), incluidas las salidas.
  - En el de 4: 5, 12, 17, 22, 29, 34, 39, 46, 51, 56, 63 y 68.
  - Salidas: amarillo 5, azul 22, rojo 39, verde 56. Entradas al pasillo: 68, 17, 34 y 51.
  - En ellas no se come, y pueden convivir dos fichas de colores distintos.
- **Barrera:** dos fichas del mismo color cierran el paso a todos, también a su dueño.
  - Quien tiene una barrera y saca un 6 está obligado a abrirla.
  - En una casilla caben como máximo 2 fichas.
- **Meta y premios:**
  - a la meta se entra con la cuenta exacta;
  - al meter una ficha se cuentan 10 con otra;
  - si un premio de 20 o de 10 no se puede usar entero con ninguna ficha, se pierde.
- **Fin:** gana quien mete primero sus 4 fichas. Los demás pueden seguir para decidir los puestos.

**Variantes:**

| Variante | Por defecto | Alternativa |
|---|---|---|
| El 6 cuenta 7 sin fichas en casa | Sí | No |
| Tres seises | La ficha vuelve a casa | Sin castigo, solo pierde el turno |
| Entrada en meta | Cuenta exacta | Rebote |
| Abrir barrera con un 6 | Obligatorio | Libre |
| Dos colores en un seguro hacen barrera | No | Sí |
| Premios de 20 y 10 | Sí | No |
| Dados | Uno | Dos: se mueven dos fichas o una con la suma; se sale con un 5 en cualquiera o sumando 5 |
| Por parejas | No | Sí. En el de 4, colores enfrentados; en el de 6, tres parejas. Al terminar las propias se mueven las del compañero, y gana la pareja con las 8 dentro |

**Partida rápida:** 2 fichas por jugador, una ya en la salida; se sale con 5 o con 6; animación rápida. Unos 15 min con 4 jugadores. La completa dura de 45 a 75 min.

**Aspecto:**

- **Tablero:** madera de marquetería, marco de nogal y casillas de arce.
  - El de 4 mide 980 × 980. El de 6 es un hexágono de unos 1000 px de ancho.
- **Casas:** cuadrantes del color del jugador, con su grabado en grande y apagado.
- **Seguros:** círculo de latón grabado (no solo color). Los números de casilla solo aparecen en los seguros.
- **Fichas:** torneadas, de 44 px (36 px en el de 6), con la forma del jugador y un canto claro.
  - Dos fichas juntas se dibujan apiladas y desplazadas, para que una barrera se reconozca de un vistazo.
- **Dado:** de hueso, de 120 px, sobre un cubilete de cuero en el panel.

**Un turno con el mando:**

1. OK tira el dado (o cae solo, con Tirada automática).
2. Un aro dorado marca las fichas que pueden moverse. Las flechas pasan de una a otra en el orden del tablero.
3. Al enfocar una ficha se dibujan su camino con puntos y una ficha fantasma en el destino. Si come o mete en meta, aparece un icono (cuchillo y tenedor, o bandera).
4. OK confirma.
5. Si hay premio, se elige con qué ficha contarlo.
6. Si no hay jugada posible, el panel dice «No puedes mover» y el turno pasa solo a los 2 s.

**Animaciones y sonidos:**

| Momento | Animación | Sonido |
|---|---|---|
| Dado | Sale del cubilete y rueda (600 ms) | Cubilete de cuero y golpe en la mesa |
| Mover | Salto de casilla en casilla, 60 ms por casilla, máximo 900 ms | Un «toc» de madera por casilla |
| Salir de casa | La ficha se desliza a la salida | Puerta de madera |
| Comer | La comedora cae encima y la comida vuelve a casa (500 ms) | Golpe seco y «¡zas!» |
| Barrera | Las dos fichas se juntan con un clic | Dos piezas que encajan |
| Meta | La ficha sube a la meta | Campanilla de latón |

**Humor:**

- Al comer: «¡Te como y cuento veinte!», «Carmen, a casa, que hace frío», «Eso ha dolido».
- Venganza: «Donde las dan, las toman».
- Tres seises: «¡Tres seises! A casa por avaricioso».
- Barrera de 3 turnos: «Ahí no pasa ni el cartero».
- En las estadísticas: «La tiburona de la tarde: Pili, 5 fichas».

**Diploma:** fichas comidas, seises sacados y turnos. Pasodoble de 5 s.

**Guardado:** posición de las fichas, turno, premios pendientes, contador de seises y variantes. La tarjeta muestra las fichas en meta («Carmen 3/4, Pepe 1/4»).

**Máquina:**

- **Paseo:** jugada al azar entre las legales, evitando comer.
- **Tertulia:** heurística con estos criterios:
  - comer: +;
  - meter en meta o en seguro: +;
  - quedar a tiro de un rival (1 a 6 casillas detrás): −;
  - romper la propia barrera: −.
- **Maestro:** expectimax a 2 niveles sobre el dado, más bloquear con barreras.

### 6.2 Juego de la Oca (pura suerte)

**Reglas:**

- 63 casillas en espiral, con una ficha por jugador o equipo.
- Se tiran dos dados y se avanza la suma. Empieza quien saque más, desde fuera del tablero.
- Gana quien cae exactamente en la 63 (Jardín de la Oca). Lo que sobra se cuenta hacia atrás.
- **Mover la ficha (Javi, 23-12):** tirar no mueve. La tele señala la casilla donde va a caer la ficha y el jugador la mueve él (OK en el mando o «Mover la ficha» en el móvil). Variante «Anda sola» para quien no quiera el paso de más. La máquina también enseña su destino antes de andar.
- **Varias fichas (Javi, 23-12):** variante de 1 a 4 fichas por jugador (por defecto, una). Se tira y se elige qué ficha mueve toda la tirada. Dos fichas del mismo jugador en una casilla hacen **barrera**: las de los demás no pasan andando, rebotan y cuentan hacia atrás lo que les queda (los saltos de oca, puente o dados pasan por encima). Posada, pozo y cárcel paran solo a la ficha que cae. Nadie come. Gana quien mete todas en la 63.
- Varias fichas pueden compartir casilla, salvo en el pozo y la cárcel, donde la que llega rescata a la que estaba.

| Casilla | Número | Efecto | Dicho |
|---|---|---|---|
| Oca | 5, 9, 14, 18, 23, 27, 32, 36, 41, 45, 50, 54, 59 | Salta a la siguiente oca y vuelve a tirar | «De oca a oca y tiro porque me toca» |
| Puente | 6 y 12 | Salta al otro puente y vuelve a tirar | «De puente a puente y tiro porque me lleva la corriente» |
| Posada | 19 | Pierde 1 turno | «A la posada, a descansar» |
| Dados | 26 y 53 | Salta al otro dado y vuelve a tirar | «De dado a dado y tiro porque me ha tocado» |
| Pozo | 31 | No sale hasta que otro caiga y lo rescate | «Al pozo» |
| Laberinto | 42 | Retrocede a la 30 | «Del laberinto al treinta» |
| Cárcel | 52 | Pierde 2 turnos | «A la cárcel» |
| Muerte | 58 | Vuelve a la 1 | «A empezar de nuevo» |
| Jardín | 63 | Gana | «¡Oca!» |

**Variantes:**

- **Dados:** uno o dos.
- **Primera tirada:** con 6 + 3 a la casilla 26 y con 5 + 4 a la 53 (desactivada por defecto).
- **Pozo:** hasta que te rescaten, o 2 turnos.
- **Cárcel:** 2 turnos, 3 turnos, o hasta que te rescaten.
- **Posada:** 1 o 2 turnos.
- **Muerte:** vuelve a la 1, o a la última oca pasada.
- **Llegada a la 63:** con rebote, o basta con llegar o pasarse.
- **Puentes:** del 6 al 12 y del 12 al 6, o los dos llevan al 12.
- **Equipos:** de 2 o 3 personas que tiran por turnos.

**Rápida:** dos dados; posada y cárcel 1 turno; pozo como mucho 2 turnos; la muerte lleva a la última oca; llegar o pasarse a la 63 gana. Unos 15 min. La completa dura de 25 a 40 min.

**Aspecto:**

- Lámina de papel antiguo litografiado, con marco de grecas sepia.
- Espiral sobre una cuadrícula de 9 × 7 casillas de 108 px (972 × 756), de fuera hacia dentro, con el jardín en el centro.
- Número de casilla de 44 px.
- Casillas especiales con un grabado coloreado: oca, puente, posada, pozo, laberinto, cárcel, calavera amable y jardín.
- Peones de 40 px. Si coinciden varios, se colocan en una rejilla de 3 × 2.
- Dos dados de 110 px con la suma debajo.

**Turno:**

1. OK tira.
2. La ficha avanza sola. En una casilla especial, la casilla se agranda un instante, se lee el dicho y la ficha salta.
3. Si toca volver a tirar, el panel lo dice y espera otro OK.
4. **Atrás no deshace nada.** Abre la leyenda de casillas especiales, que se recorre con las flechas.

**Animaciones y sonidos:**

| Momento | Animación | Sonido |
|---|---|---|
| Tirar | Los dos dados ruedan y se paran (600 ms) | Cubilete y golpe en la mesa |
| Avanzar | Salto de casilla en casilla (70 ms cada una) | «Toc» de madera sobre papel |
| Oca | Vuelo en arco a la siguiente oca (500 ms) | Graznido corto |
| Puente | Cruce en arco | Agua de río |
| Posada | La ficha se tumba un poco | Puerta de taberna y vasos |
| Pozo | La ficha baja y se oscurece | Eco de cubo en el agua |
| Cárcel | Baja una reja dibujada | Cerrojo de hierro |
| Muerte | Vuelta a la 1 por la espiral al revés (900 ms) | Tres notas graves de órgano, con retintín cómico |

**Humor:**

- Pozo: «Pepe se ha caído al pozo. ¿Quién le echa una cuerda?».
- Al rescatar: «Gracias por bajar, ahora te toca a ti».
- Cárcel: retrato tras la reja con el cartel «Se busca» y una rayita por turno.
- Muerte: «A la casilla uno. Paciencia, que la oca es muy larga». La segunda vez: «Ya le vas cogiendo cariño a la calavera».
- Laberinto: «Te has perdido entre los setos».
- Tres ocas en un turno: «¡Oca, oca y oca!».

**Diploma:** tiradas y percances. **Guardado:** casillas, castigos, quién está en el pozo y variantes.

### 6.3 Damas (damas españolas)

**Reglas:**

- **Tablero y fichas:** 8 × 8, con 12 fichas por bando en las casillas claras de las tres primeras filas. Empiezan las claras.
- **Peón:**
  - avanza una casilla en diagonal;
  - come hacia delante saltando, y puede encadenar saltos;
  - corona al llegar a la última fila.
- **Dama:** larga. Se mueve en diagonal tantas casillas libres como quiera, hacia delante o hacia atrás, y come a distancia cayendo en cualquier casilla libre detrás.
- **Captura obligatoria:**
  - hay que elegir la jugada que más fichas come;
  - a igualdad, la que más damas come;
  - las fichas se retiran al final de la cadena.
- **Fin:** gana quien deja al rival sin fichas o sin movimientos.
- **Tablas:**
  - si los dos las aceptan;
  - si la misma posición se repite tres veces;
  - tras 40 jugadas sin capturas ni movimientos de peón.

**Variantes:**

- **Dama corta:** la dama se mueve de una en una.
- **Internacional:** 10 × 10, con 20 fichas por bando; el peón también come hacia atrás.
- **Captura libre:** hay que comer, pero no es obligatorio elegir la que más come (para niños).

**De 2 a 6 jugadores:**

- **Por equipos:** dos equipos de hasta 3 personas que se turnan cada jugada.
- **Rey de la mesa:** el ganador sigue y el que pierde cede el sitio, con la cola de jugadores a la vista.
- **Contra la máquina.**

**Aspecto:**

- Casillas de 120 px (96 px en 10 × 10), con marco de latón.
- Coordenadas de 32 px en el borde («la de la C3»).
- Fichas de 96 px (78 px en 10 × 10):
  - claras de boj, lisas;
  - oscuras de nogal, con un anillo en relieve;
  - opcionalmente, las formas de identidad de los jugadores.
- La dama son dos fichas apiladas con una corona de latón.
- Las fichas comidas se apilan en una columna del panel.

**Turno:**

1. El foco cae en la primera ficha que puede mover. Si hay captura obligatoria, solo las que pueden comer reciben foco, y el panel avisa: «Hay que comer».
2. OK elige ficha y aparecen los destinos con un punto dorado.
3. Con una ruta de capturas, se elige la ruta **entera** de una vez: cada destino muestra la ruta completa y una cruz sobre las fichas que caerían.
4. OK confirma. Se puede deshacer hasta que el rival mueva.
5. Desde el menú se pueden ofrecer tablas.

**Animaciones y sonidos:**

| Momento | Animación | Sonido |
|---|---|---|
| Mover | Deslizamiento (300 ms) | Madera arrastrada sobre madera |
| Comer | Arco por cada salto (400 ms) y la comida va al panel | Clac seco por salto |
| Coronar | Cae una segunda ficha encima (300 ms) | Dos piezas que encajan y una campanilla |

**Humor:**

- «¡Doble!», «¡Triple! Eso es una escabechina».
- Al coronar: «Se ha hecho dama. Ahora, respeto».
- Cuando la captura obligatoria lleva a una trampa: «Era obligatorio… y lo sabía».
- La prima Lola: «Esta me la enseñó mi abuelo».

**Diploma:** con la frase «Por la mínima» o «Paliza de las que se recuerdan». En Rey de la mesa, con corona y la racha.

**Duración:**

- Rápida: una partida, tablas tras 25 jugadas sin captura y la máquina responde en 1 s.
- Completa: al mejor de 3, o un Rey de la mesa de hasta 6 personas.

**Guardado:** posición, turno, marcador o cola, e historial (para las tablas por repetición).

**Máquina:** minimax alfa-beta.

| Nivel | Profundidad |
|---|---|
| Paseo | Aleatoria entre las legales |
| Tertulia | 2–3 |
| Maestro | 6–8, con tiempo limitado |

La evaluación valora material, damas, avance y centro.

### 6.4 Dominó

**Información oculta:** el dominó real esconde las fichas. Hay dos modos:

- **A la vista (por defecto):** las fichas de todos están boca arriba siempre. La máquina juega igual que en el modo tapado.
- **Cortinilla:**
  - las fichas se ven boca abajo;
  - al empezar cada turno, una cortina tapa el tablero: «Turno de Pepe. Los demás, a mirar el techo»;
  - Pepe mantiene OK 1 s para ver solo las suyas, y al confirmar se vuelven a tapar;
  - nunca se muestran a la vez las fichas de dos jugadores, y las de la máquina están siempre tapadas;
  - de los demás solo se ve cuántas fichas tienen y cuántas veces han pasado.

**Reglas (por parejas, por defecto):**

- 28 fichas de doble seis y 4 jugadores en dos parejas enfrentadas. 7 fichas cada uno, sin pozo.
- **Salida:** en la primera mano sale el doble seis; después, quien ganó la mano, con la ficha que quiera.
- **Turno:** se coloca una ficha que coincida con un extremo de la fila. Si no se puede, se pasa.
- **Fin de la mano:** gana la pareja del que se queda sin fichas.
- **Cierre o tranque:** si nadie puede jugar, gana la pareja con menos puntos sumando sus dos manos.
- **Puntos:** la pareja ganadora se anota los puntos de la pareja contraria (en el cierre, los de todas las fichas que quedan).
- **Partida:** a 100 puntos.

**Variantes:**

- **Individual con pozo:** de 2 a 4 jugadores. Quien no puede jugar roba hasta poder.
- **Doble nueve:** 55 fichas, para 5 o 6 jugadores o 3 parejas; 8 fichas cada uno y pozo.
- **Puntos para ganar:** 50, 100 o 150.
- **Contar las fichas propias en el cierre.**

**Aspecto:**

- Tapete verde con ribete de nogal. Fichas de hueso con puntos hundidos y barra central de latón.
- La fila gira en las esquinas como una serpiente para no salirse nunca de la pantalla.
- Fichas de la mesa de 112 × 56. Los extremos libres llevan marco dorado y su número (48 px).
- **Atriles:**
  - cada jugador tiene un atril con su forma y color;
  - el del jugador en turno, abajo y en grande (fichas de 150 × 75);
  - los demás, a los lados y más pequeños.
- Pizarrita de tiza con el marcador.

**Turno:**

1. El foco cae en la primera ficha jugable. Las demás aparecen apagadas y sin foco.
2. OK elige ficha.
3. Si encaja en los dos extremos, se elige extremo con una ficha fantasma.
4. OK confirma.
5. Sin jugada, el único botón es Paso (o Robar, con pozo).

**Animaciones y sonidos:**

| Momento | Animación | Sonido |
|---|---|---|
| Repartir | Las fichas se deslizan boca abajo y se dan la vuelta (800 ms) | Fichas revueltas sobre el tapete |
| Colocar | La ficha se asienta en su extremo (350 ms) | Golpe seco |
| Pasar | El atril se inclina | Dos golpes de nudillos en la mesa |
| Dominó | Golpe más fuerte | Golpe fuerte de la última ficha |
| Cierre | Los atriles se dan la vuelta | Fichas que se tumban |

**Humor:**

- «Pepe pasa. Y pone cara de que lo tenía todo pensado».
- «¡Cierre! Todos a contar, y sin hacer trampas».
- Doble seis ahorcado: «Se le ha quedado el seis doble en la mano. Eso pesa».
- Dominó con doble: «¡Y con doble! Así se cierra una mano».

**Diploma:** la pareja, el marcador en tiza y la mano más larga. Aplauso de bar.

**Duración:** rápida a 50 puntos (unos 15 min); completa a 100 o 150.

**Guardado:**

- mesa, manos, pozo, marcador, quién sale y modo de visibilidad;
- en modo cortinilla, la tarjeta de Seguir jugando **nunca** muestra las manos.

**Máquina:**

- **Paseo:** azar.
- **Tertulia:** suelta primero las fichas que más suman y los dobles, y conserva variedad de números.
- **Maestro:**
  - además, cuenta las fichas jugadas y los pases;
  - en el modo cortinilla, **solo con la información pública**;
  - juega para su pareja y bloquea los números que le faltan al rival.

### 6.5 Cuatro en raya

**Reglas:**

- Rejilla vertical de 7 × 6 y 21 fichas por jugador.
- La ficha cae a la posición libre más baja de la columna.
- Gana quien alinea 4 en horizontal, vertical o diagonal. Si la rejilla se llena, es empate.
- En un encuentro se alterna quién empieza.

**Variantes:**

- **Grande para tres:** 9 × 7, para 3 jugadores o equipos.
- **Cinco en raya:** 9 × 7, alineando 5.
- **Tres en raya de aperitivo:** 3 × 3 sin gravedad, al mejor de 5.

**De 2 a 6 jugadores:**

- por equipos;
- Rey de la mesa;
- liguilla de todos contra todos (2 puntos por victoria y 1 por empate).

**Aspecto:**

- Rejilla de madera clara, vista de frente, con huecos de 130 px (108 px en 9 × 7).
- Discos de 112 px con color y grabado. Por defecto, mostaza con sol contra añil con ancla.
- La ficha espera encima de la columna. La columna lleva marco dorado y el hueco de destino un aro punteado.
- La línea ganadora se une con una raya de tiza.

**Turno:**

1. Izquierda y Derecha mueven la ficha entre columnas, saltándose las llenas.
2. OK la suelta. **No hay segundo OK:** la ficha encima de la columna ya es la vista previa.
3. Se puede deshacer hasta que el rival mueva.
4. Atrás abre la ayuda: «Haz cuatro en raya en cualquier dirección».
5. Con ratón, la ficha sigue al puntero y el clic la suelta.

**Animaciones y sonidos:**

| Momento | Animación | Sonido |
|---|---|---|
| Cambiar de columna | Deslizamiento (120 ms) | Roce de madera muy suave |
| Soltar | Caída con un pequeño rebote (250–450 ms) | «Clonc» de madera |
| Ganar | La raya de tiza se dibuja (400 ms) | Tiza sobre pizarra y acorde corto |
| Vaciar el tablero | Las fichas caen por debajo (600 ms) | Cascada de fichas de madera |

**Humor:**

- «¡Tapada! Por los pelos».
- Ante una doble amenaza: «Huy… esto tiene mala pinta para alguien».
- «En el último suspiro».
- «Tablero lleno. Aquí no gana nadie, pero nadie friega».

**Duración:** rápida al mejor de 5 (unos 15 min); completa en liguilla o al mejor de 9.

**Guardado:** rejilla, turno, marcador o liguilla, y quién empezó cada partida.

**Máquina:** minimax alfa-beta con tabla de transposición. Paseo a profundidad 1 con azar; Tertulia a 4; Maestro a 8–10.

### 6.6 Bingo de salón

**Reglas:**

- **Bolas y cartones:** 90 bolas. Los cartones son de 3 × 9 con 15 números (5 por fila), con la columna *n* para su decena (1–9, 10–19… 80–90).
- 1 o 2 cartones por jugador, generados al azar.
- **Cantor:** el jugador en turno saca la bola. El papel pasa al siguiente en cada bola.
- **Marcado:** automático en todos los cartones.
- **Premios:** primero Línea y luego Bingo (cartón completo). Si dos cantan con la misma bola, lo comparten.

**Variantes:**

- 1 o 2 cartones por jugador.
- Premios: línea, dos líneas y bingo.
- **Marcar con OK:** el foco salta a cada cartón que tiene el número.
- **Cantos de la abuela:**
  - 15: «la niña bonita»;
  - 22: «los dos patitos»;
  - 33: «la edad de Cristo»;
  - 90: «el abuelo».
- **Prendas de sobremesa** para quien no gane: «Friega los platos», «Prepara el café», «Canta una canción», «Cuenta un chiste»…

**Aspecto:**

- **Cartones:** cartulina crema sobre tapete verde.
  - Celdas de 84 px y números de 52 px (con más de 6 cartones, celdas de 64 px y números de 44 px).
  - Hasta 6 cartones en una rejilla de 2 × 3.
  - El número salido se tapa con una lenteja translúcida del color y la forma del jugador.
- **A la derecha:**
  - bombo de latón y madera;
  - bola cantada de 240 px, con número de 120 px;
  - cuadrícula de las 90 bolas.
- **«A una»:** una cinta con el número que falta.

**Turno:**

1. «Canta Carmen». OK gira el bombo.
2. La bola se lee y se marca sola.
3. **Atrás no deshace:** abre la vista de bolas salidas en grande.
4. **Cantor automático:** saca una bola cada 8 s, y OK lo pausa.

**Animaciones y sonidos:**

| Momento | Animación | Sonido |
|---|---|---|
| Girar el bombo | Vuelta y media (800 ms) | Bolas de madera rodando |
| Sacar la bola | Sale por la boca y rueda a su sitio (400 ms) | Bola que cae en la bandeja |
| Marcar | Cae la lenteja (200 ms) | Clic de cristal sobre cartón |
| «A una» | Se pega la cinta | Papel |
| Línea | Subrayado con lápiz rojo (400 ms) | Campanilla corta |
| Bingo | Sello de tinta «BINGO» (300 ms) | Golpe de sello y fanfarria de feria de 4 s |

**Humor:**

- «Tres cartones a una. Aquí no respira nadie».
- Más de 10 bolas sin salir el número que falta: «El 47 se ha ido de vacaciones».
- «¡El 44, capicúa!».
- «¡Y encima lo canta quien lo tiene!».

**Diploma:** con la bola de la victoria y cuántas hicieron falta. Si hay prendas, también la tarjeta de prendas.

**Duración:**

- Rápida: un cartón, línea y bingo (unos 15 min).
- Completa: tres rondas con línea, dos líneas y bingo, y premios acumulados.

**Guardado:** cartones, bolas en orden, premios, ronda, cantor y prendas.

---

## 7. Arquitectura sugerida

```
src/
  main.ts                 arranque: escala 1920×1080, mando, guardado, pantalla de inicio
  core/                   save (versión + migraciones), perfiles, ajustes, sonido, voz, actualizaciones, rng con semilla
  ui/                     navegación espacial, protección de clics, foco, panel, diálogos, diploma, dado
  setup/                  asientos, nombres, identidades, equipos, reglas, duración
  games/<juego>/rules.ts  reglas puras (sin DOM) + tipos del estado
  games/<juego>/ai.ts     niveles de la máquina
  games/<juego>/view.ts   tablero (imagen horneada) + piezas + interacción
  games/<juego>/lines.ts  frases de humor
  art/                    generadores SVG de tableros y piezas (se hornean a imagen)
tests/                    reglas de cada juego, guardado/migraciones, partidas máquina-máquina
docs/                     ESPECIFICACION.md, PUBLICAR.md, notas/<versión>.txt
android/                  Capacitor + plugins nativos (actualizador, TTS)
```

- **Generador aleatorio con semilla** guardada en la partida. Así una partida reanudada sigue igual y los tests son reproducibles.
- **Una interfaz común por juego:** `GameModule { id, nombre, setupOptions, init, view, summary(state) }`. `summary` alimenta la tarjeta de Seguir jugando y el resumen al reanudar.

---

## 8. Hitos (cada uno termina con una versión publicada e instalada en la tele)

1. **Base:**
   - repositorio, especificación y CLAUDE.md;
   - escalado 1920 × 1080, mando, ratón y Atrás;
   - inicio, preparar la mesa, perfiles, guardado de 6 mesas, pausa y diploma;
   - firma, CI y canal de actualizaciones;
   - medición en la caja.
2. **Parchís de 4 y Oca completos:** reglas por defecto y variantes (las de dos dados y parejas pueden ir en el hito 4), máquina en 3 niveles, sonido y humor, y su escena con ambiente y festejos (sección 4.1).
3. **Cuatro en raya** (con tres en raya y cinco en raya) **y Bingo.**
4. **Damas y Dominó** (a la vista y cortinilla), **Parchís de 6**, parejas y dos dados en el parchís.
5. **Pulido:**
   - voz narradora y voces claras;
   - estadísticas y humor de la tarde;
   - Rey de la mesa y liguilla;
   - repaso de legibilidad a 3 m.

---

## 9. Criterios de aceptación

- **Pruebas:** `npm test` pasa. Incluye:
  - las reglas de cada juego (casos del texto: comer en la salida, barrera, premio perdido, rebote, captura máxima en damas, cierre del dominó, reparto de cartones…);
  - cientos de partidas máquina-máquina con semillas que terminan;
  - la migración del guardado.
- **Rendimiento** en la caja Xiaomi: < 50 fotogramas en 10 s en reposo, en cada juego; animaciones ≥ 55 fps sin huecos > 100 ms.
- **Todo se juega solo con el mando** (flechas, OK y Atrás) y también solo con el ratón:
  - siempre hay un único elemento con foco, visible;
  - el foco nunca cae en algo que no se puede usar.
- **Legibilidad:**
  - ningún texto por debajo de 36 px en el lienzo de 1920 × 1080;
  - nada fuera del margen del 5 %;
  - contraste ≥ 7:1;
  - formas distintas para cada jugador.
- **Colorido y con ambiente:** cada juego tiene su escena, su sonido de ambiente y sus festejos de la sección 4.1.
- **Sin animaciones infinitas de adorno** y sin filtros en vivo. Los festejos duran como mucho 1,5 s y cumplen las cifras de rendimiento.
- **Guardado robusto:** al cortar la luz a mitad de partida (matar la app) se reanuda en el mismo turno.
- **La máquina responde en 1–2 s,** sin bloquear la interfaz.
- **Duración:** las partidas rápidas rondan los 15 min (mídelo con partidas simuladas y ajusta).

---

## 10. Pendiente de decidir (no bloquea el desarrollo)

- Confirmar el nombre en la OEPM y en Google Play.
- La voz narradora: masculina, femenina o a elegir. Mientras tanto, usa la voz TTS del sistema.
- Probar la legibilidad del parchís de 6 a 3 m en una tele de 43″, con personas mayores.
