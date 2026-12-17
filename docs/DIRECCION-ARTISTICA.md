# La Mesa Camilla · Guía de dirección artística para televisión

**Una mesa de nogal, un tapete cosido y seis cajas de juegos que apetece abrir.** La luz entra por arriba a la izquierda. Cada caja tiene un canto de cartón, cada ficha tiene peso y el jugador siempre sabe qué ocurrirá al pulsar OK.

![Propuesta de portada con las seis cajas, el tapete y la selección en Parchís](visual/inicio-despues.png)

## 1. Qué revisar cuando se retome el proyecto

Esta guía acompaña a la rama de desarrollo de la [PR 2](https://github.com/JavierRB35/mesa-camilla/pull/2). El punto de comparación es `a524ac0`. La propuesta conserva la mesa de los años sesenta y setenta y la paleta alegre de la [PR 1](https://github.com/JavierRB35/mesa-camilla/pull/1). Las capturas son de la aplicación web en Chromium, en un área de 960 × 540 CSS con DPR 2, exportadas a escala CSS. Las partidas se prepararon con datos de prueba.

| Prioridad | Entrega | Beneficio | Esfuerzo relativo |
| --- | --- | --- | --- |
| 1 | [PR 4 · guardado](https://github.com/JavierRB35/mesa-camilla/pull/4) | Volver atrás conserva las seis mesas. Una partida abandonada deja de reaparecer. | Bajo, cuatro pruebas automáticas nuevas |
| 2 | [PR 5 · marcador](https://github.com/JavierRB35/mesa-camilla/pull/5) | Posición, turno, tanteo y botones visibles con seis personas | Bajo, dos juegos y estilos acotados |
| 3 | [PR 3 · dados](https://github.com/JavierRB35/mesa-camilla/pull/3) | Evita reconstruir elementos al terminar la tirada | Bajo, dos vistas. Medir el beneficio en la caja |
| 4 | Portada incluida en esta propuesta | Las seis ilustraciones caben, se identifica el foco y se percibe el material | Bajo, recursos locales y CSS sin dependencias nuevas |
| 5 | Próximo paso propuesto | Extender los cantos a asientos, diálogos y botones. Revisar el diploma | Medio, un componente por revisión |
| 6 | Tras probar en la tele | Afinar el material de los seis tableros y las celebraciones | Medio por juego. Empezar por una ficha y una casilla |

Los apartados de portada y marcador muestran resultados ejecutables en sus respectivas ramas. Las demás recetas son propuestas para desarrollar. Las medidas se expresan en unidades del lienzo de **1920 × 1080**, salvo indicación expresa. En la Xiaomi, 112 unidades equivalen a 56 px CSS. Las estimaciones de esfuerzo sirven para ordenar entregas.

## 2. El acabado de los objetos

### Una luz y cuatro profundidades

1. **Mesa.** Nogal oscuro, veta horizontal larga y poco contraste. Colocar las juntas fuera de los renglones del título, la versión y los botones. Repetir una baldosa de 960 × 360 como `src/ui/nogal.svg`. Revisar la unión en el centro de pantalla.
2. **Tapete.** Fieltro verde con un labio superior de 6, canto inferior de 9 y costura a 20 del borde. El hilo usa un verde grisáceo. La zona de juego queda lisa. Radio exterior 58 e interior 40. Las esquinas siguen el mismo centro visual.
3. **Cajas y papel.** Borde de tinta 5, radio 30, reflejo fijo arriba y canto tostado de 7 abajo. La sombra de contacto termina a 13. El lomo de crema alinea los seis títulos y admite dos líneas. En una hoja de reglas reducir el relieve a la mitad.
4. **Piezas que se pueden tocar.** El dado y la bola muestran una zona clara corta entre las diez y las doce del reloj. Los huecos tienen el borde claro abajo, lo que los hace parecer hundidos. La ficha proyecta el canto hacia abajo. Ningún brillo atraviesa un número ni un grabado.

**Regla de composición.** Mirar la pantalla entrecerrando los ojos. Deben dominar la acción enfocada, el tablero y el turno. Si la taza, un reflejo o una costura compiten con ellos, bajar su contraste. Reservar el amarillo más brillante para la decisión actual y los hitos de la partida.

### Paleta comprobable

Valores de contraste WCAG calculados con colores sólidos en sRGB. En fondos ilustrados hay que repetir la comprobación sobre la zona más clara u oscura bajo cada glifo. El objetivo del proyecto es 7:1 para texto.

| Uso | Frente | Fondo | Relación |
| --- | --- | --- | ---: |
| Título de caja y texto del panel | `#2B211B` | `#F3E9D2` | 13,02:1 |
| Cabecera sobre nogal | `#F3E9D2` | `#432B21` | 10,83:1 |
| Ayuda sobre el tapete | `#FFF3D3` | `#173F34` | 10,58:1 |
| Botón principal | `#F3E9D2` | `#8E1C24` | 7,43:1 |
| Fila en turno en la PR 5 | `#781820` | `#E9DCBD` | 7,92:1 |
| Ayuda sobre papel | `#5A4A3C` | `#F3E9D2` | 7,02:1 |
| Ayuda sobre papel tostado, propuesta | `#4C3B30` | `#E9DCBD` | 7,81:1 |
| Foco de la portada | `#F7D046` | `#173F34` | 7,83:1 |

Hay dos combinaciones fáciles de confundir. El cereza habitual sobre papel tostado da 6,59:1. El texto auxiliar habitual sobre ese mismo fondo da 6,23:1. Para estos casos se han indicado variantes más oscuras. Separar el marco dorado de las superficies claras con una línea de tinta. Comprobar también en escala de grises.

**Identidad de asiento.** Tomar los datos de `src/core/players.ts` y dibujar con `tokenSvg`. Mantener en todas las pantallas las parejas círculo y sol, cuadrado y ancla, triángulo y corazón, rombo y hoja, hexágono y flor, estrella y luna. Conservan su significado aunque la televisión desature el rojo y el verde. Evitar que una ficha de jugador y una marca de foco usen la misma silueta y tamaño.

### Tipografía y distancias

| Elemento | Medida recomendada | Comprobación práctica |
| --- | --- | --- |
| Nombre del producto | Lora 700, 72 | Una línea incluso con partidas guardadas |
| Nombre de juego | Lora 700, 38 o 36 en portada compacta | «Cuatro en raya» ocupa dos líneas y no desplaza la ilustración |
| Turno y nombre | Lora 700, 48–56 | Probar «Doña Remedios (naranja)» |
| Orden, botón y explicación | Atkinson Hyperlegible 700 o 400, 36–44 | El verbo y la cantidad deben entenderse desde tres metros |
| Dicho | Lora cursiva o texto auxiliar, 38–40 | Una sola frase. La orden sigue en negrita y separada |
| Bola, premio o total decisivo | 56 o más | El número más reciente siempre se lee sin acercarse |
| Rectángulo seguro | x de 96 a 1824, y de 54 a 1026 | El texto y el control ampliado caben. La decoración puede llegar al borde |

**Antes de bajar el cuerpo de letra**, acortar la frase, separar el valor en una columna, quitar una decoración o usar otra página. Si se abrevia un nombre, conservar el nombre completo en la cabecera de turno o en el resumen. Una cifra, una penalización o una acción nunca deben quedar detrás de puntos suspensivos.

## 3. Portada y partidas guardadas

### Partida nueva

<details>
<summary>Ver la portada anterior de la rama de desarrollo</summary>

![Tarjetas anteriores con los extremos del dado y la bola cortados](visual/inicio-antes.png)

</details>

La primera mirada debe ir a la caja que se puede abrir. En `src/screens/home.ts`, la portada sin partidas reserva la parte superior al nombre y al lema. La pregunta «¿A qué jugamos?» queda dentro del tapete. Debajo de las cajas se reutiliza el texto corto de `src/games/meta.ts`. Al cambiar el foco, `setText` solo escribe si la frase cambia. La descripción accesible sigue en el botón.

| Pieza | Implementación en la muestra |
| --- | --- |
| Tapete | Pseudoelementos de `.salon .safe` detrás de las tarjetas, con `pointer-events: none` |
| Fila | Seis cajas de igual ancho, separación 32, margen horizontal interior 28 |
| Caja grande | Alto 340, rótulo 104. El dibujo ocupa el resto |
| Caja compacta | Alto 264, rótulo 92. Probar siempre con la fila superior de guardados |
| Ilustración | En `src/ui/cards.ts` centrar en (150, 130) y escalar el dibujo a 0,80 o 0,72. Mantener el fondo hasta el borde |
| Reflejo | Dos planos diagonales de baja opacidad en el SVG y una arista clara de 6 en la caja. Se quedan fijos |
| Pie | Versión a la izquierda, Ajustes y Salir separados a la derecha. Alto mínimo 112 para los botones |

Para añadir una ilustración, colocar lo que identifica el juego en el centro de la tarjeta y probar ambos tamaños. Revisar por separado el dado de cinco, el pico de la oca, la corona o el aro de una dama, los puntos del dominó, la columna ganadora y el 90 del bingo. Con el foco ampliado, las cajas contiguas deben seguir siendo reconocibles.

### Al volver al salón

![La sexta partida tiene el marco completo y el rótulo indica 6 de 6](visual/sexta-despues.png)

El estado más exigente tiene seis partidas guardadas. Se ven tres a la vez. A partir de cuatro, el rótulo indica la posición al recibir foco. La cabecera se recoge en una línea y las cajas nuevas se hacen más bajas. Probar el recorrido 1 → 6 → 1 con el mando. El espacio lateral de 42 y `scroll-padding-inline` protegen el marco de las tarjetas extremas.

Si se repite el juego, la miniatura, la hora y el líder permiten reconocer la mesa. Como mejora posterior, acortar «Va ganando Abuela» a «Líder · Abuela» cuando el texto no quepa. Reservar el detalle de todos los jugadores para el resumen. Para recorrer las mesas con ratón, valorar dos botones laterales explícitos si el usuario no descubre cómo llegar a las ocultas. Primero comprobarlo con tres personas.

### Receta de un botón de cartón

Ejemplo para probar en un botón secundario aislado. Reutiliza las fuentes y variables existentes. La pseudocapa se limita al canto superior y deja libre el texto. Las sombras tienen desenfoque cero. Aplicar primero en una pantalla, medir y revisar el tamaño del contenedor antes de extenderla.

```css
.boton-carton {
  position: relative;
  min-height: 112px;
  min-width: 112px;
  padding: 12px 32px;
  border: 4px solid var(--tinta);
  border-radius: 24px;
  background: var(--crema);
  color: var(--tinta);
  box-shadow: 0 7px #b48b57, 0 11px #24170f;
}
.boton-carton::before {
  content: "";
  position: absolute;
  inset: 3px 12px auto;
  height: 5px;
  border-radius: 4px;
  background: #fff8e7;
  pointer-events: none;
}
.boton-carton:focus {
  outline: 6px solid var(--limon);
  outline-offset: 5px;
  transform: scale(1.08);
}
.boton-carton:focus:active { transform: translateY(3px) scale(1.05); }
.reduce .boton-carton { transition: none; }
```

La clase de ejemplo se añade a un botón HTML auténtico. Mantener `disabled` cuando corresponda y conservar `data-focus-key`. El bisel oscuro inferior de una pieza elevada se invierte para un hueco. Evitar el efecto de botón en un elemento de lectura como el nombre de quien juega.

## 4. Recorrido de la tarde, pantalla por pantalla

### Preparar la mesa · `src/screens/setup.ts`

- **Asientos.** Dos filas de tres bandejas, sobre el mismo nogal de la portada. Las ocupadas llevan ficha a la izquierda, nombre en Lora y «Persona» o el nivel de la máquina debajo. En el asiento libre, un hueco oscuro con borde claro inferior y un signo más acompañado de «Asiento libre». El hueco quieto invita a pulsar sin parpadear.
- **Elegir persona.** Mostrar la inicial actual como una pestaña de agenda. Mantener la lista centrada en el nombre enfocado. Arriba y abajo cambian de persona. Izquierda y derecha saltan de letra. Probar Á, É y nombres repetidos. Volver conserva el asiento original.
- **Color y forma.** Seis muestras grandes sobre papel sin textura debajo del grabado. Marcar lo ocupado con el nombre del dueño y un símbolo fijo. Una marca de verificación identifica lo elegido y un marco identifica lo que recibiría OK.
- **Reglas.** Una hoja de papel grueso. En cada fila separar regla, valor y consecuencia. Para una variante de la oca, «Llegada» / «Con rebote» / «Si te pasas del 63, retrocedes». Marcar los cambios respecto a la casa con un signo y una leyenda. El botón «¡A jugar!» queda fuera de la zona desplazable.
- **Seis mesas ocupadas.** Con la PR 4, presentar la fecha y el juego que se perderían al confirmar. Enfocar «Volver». Una pulsación de OK al abrir el aviso debe ser segura.

### Reanudar, ayuda, pausa y ajustes

| Momento | Composición propuesta | Comportamiento que comprobar |
| --- | --- | --- |
| Reanudar | Ficha y nombre de los participantes, 2–3 hechos y botón central «Seguir jugando» | Si cambia una persona, actualizar el resumen antes de continuar |
| Pausa | Cartulina de borde doble sobre un velo plano de nogal oscuro. «Seguir jugando» arriba, «Abandonar» al final | Abrir con Atrás. Un segundo Atrás vuelve al sitio anterior. Evitar jugadas de la máquina bajo el diálogo |
| Ayuda de la oca | Baldosas de casilla con número grande, icono y consecuencia. Dos páginas si no cabe | Usar los valores de la variante seleccionada. Probar el pozo con rescate y con espera fija |
| Ajustes | Separar «Partida», «Sonido» y «Accesibilidad». Alinear el valor a la derecha y usar siempre texto | El ajuste elegido sigue visible al pasar a la opción siguiente. Con efectos desactivados el resultado sigue siendo claro |
| Actualización | Punto junto a Ajustes, aviso solo al solicitarlo, progreso en porcentaje y opción «Ocultar» | Si se pierde la red, conservar la pantalla y ofrecer otra ocasión. Evitar texto técnico en mitad de la partida |
| Confirmación | Dos botones de tamaño comparable con verbos concretos | Enfocar la alternativa reversible. Comprobar Atrás, doble clic, OK mantenido y clic en el exterior |

En `src/app.ts` reutilizar `choose`, `confirm` y `dialog`. Para que el marco quede entero dentro de una lista con recorte, reservar su grosor, separación y crecimiento a ambos lados. En listas largas como Ajustes, primero ensayar grupos de hasta seis filas de 112 y un pie fijo. La versión actual usa controles más bajos en varias listas. Cambiar globalmente la altura puede ocultar la última opción.

### Durante una partida · el tablero manda

La esquina del tablero está en (96, 54). Parchís y damas aprovechan 972 × 972. Oca, dominó, cuatro en raya y bingo usan 1100 × 972. El panel empieza 28 unidades después del tablero. Los anchos útiles del contenedor exterior son respectivamente 728 y 600. El fondo puede tener detalles en los márgenes y debajo del panel.

| Orden de lectura | Contenido | Qué se mantiene al cambiar el turno |
| --- | --- | --- |
| 1 | Ficha de 120, «Turno de …» y forma o nivel | La ficha conserva orientación y grabado |
| 2 | Dado, bola, premio o extremos disponibles | La última información útil permanece hasta que cambie de verdad |
| 3 | Una acción y, en segundo plano, el dicho | El verbo y la cantidad van antes del chiste |
| 4 | Marcador | Una fila por lado. Solo el nombre puede abreviarse |
| 5 | Tirar, deshacer y menú | El marco completo entra en la pantalla, incluso al aparecer un dicho |

**Caso de referencia de la PR 5.** Seis jugadores en la oca, varias máquinas del mismo nivel, un turno perdido, pozo y cárcel. Son estados preparados para comprobar la composición. El panel original recorta el final de la lista y la acción. La propuesta permite que el papel ocupe parte de la viñeta decorativa, separa los valores y conserva el marco.

| Antes | Con el marcador propuesto |
| --- | --- |
| ![El panel corta a dos jugadores y el botón](visual/oca-1-antes.png) | ![Seis filas completas y Menú enfocado](visual/oca-1-despues.png) |

En este caso la fila de acciones sobresalía unos 81 px CSS por abajo. Después quedan 13 px CSS entre la fila y el borde. Pulsar OK con el marco sobre «Menú» debe abrir la pausa incluso si el turno pertenece a una máquina. En una mesa por equipos probar dos grupos de tres y tres parejas. El número de equipo enlaza el mensaje breve con las personas del marcador.

**Cuando falta sitio.** Primero ocultar parte de la ilustración decorativa. Después abreviar el mensaje con el número del equipo y mantener aparte el dato crítico. Si aún rebasa el área segura, pasar el detalle a una hoja consultable desde Menú. Evitar que el control de avanzar cambie de lugar mientras se decide. Comprobar el juego con dichos largos, con y sin dados, y con Deshacer visible.

### Diploma · `src/screens/diploma.ts`

Diseñar una tarjeta de participante premiado, colocada sobre el tapete. Usar doble filete de latón de 10, papel marfil, fecha de la tarde, ficha grabada de 150 como sello y nombre protagonista. Mantener el título en 44 y el ganador en 72–88. Para un empate, incluir las dos identidades a la misma altura.

1. Mostrar primero el resultado. Una única entrada de 250 ms es suficiente. Con movimiento mínimo, mostrarlo ya colocado.
2. Elegir dos datos que cuenten la partida. Por ejemplo, «Tres ocas seguidas» solo si el estado lo demuestra. Si solo existe el total, escribir «Pasó por tres ocas». El humor puede referirse a la suerte, nunca a la edad ni a la torpeza.
3. Reservar la zona inferior para «Volver a la mesa». Probar tres nombres, tres datos y prendas de sobremesa. Si no caben, ofrecer «Ver detalles» en otra hoja antes de ocultar el botón.
4. Si hay efectos, colocarlos alrededor del sello y retirarlos. El diploma debe seguir siendo agradable cuando hayan terminado. Dejarlo en pantalla hasta OK o Atrás.

## 5. Identidad propia de cada juego

Cada escena se prepara en `src/ui/scenes.ts`. Concentrar la personalidad en uno o dos objetos laterales. El tablero, los números y las fichas deben leerse aun tapando esa zona. Conservar la dirección de la luz y la jerarquía del panel en los seis juegos.

### Parchís · el salón del domingo

- **Superficie.** Madera de arce con canto miel, barniz satinado únicamente en el borde y una junta oscura de 3 entre recorrido y casas. Las cuatro o seis casas llevan los colores del asiento. Mantener despejados los seguros y la entrada a meta.
- **Gesto satisfactorio.** Al recorrer las fichas con las flechas, mostrar puntos de camino, una silueta de destino y «Cuenta 5». Para una captura, añadir un signo fijo en el destino. Un pequeño golpe de madera al llegar basta. Si hay premio, «Cuenta 20» ocupa el lugar del dado.
- **Detalle de ambiente.** Reloj, tacita y plato. La cantidad de café cambia en hitos de turno. Si el panel crece, se puede tapar el plato.
- **Dónde y cómo probar.** `src/games/parchis/board.ts` para el marco y `index.ts` para la previsualización. Comprobar dos fichas en barrera, salida ocupada, premio encadenado, dos dados iguales y el tercer seis. Al deshacer, mostrar los dados consumidos y disponibles correspondientes al estado restaurado.

### La Oca · terraza de verano

- **Superficie.** Lámina impresa sobre cartón, lomo tostado y esquinas de 18. El número ocupa siempre la esquina superior izquierda y el dibujo se desplaza abajo a la derecha. Un distintivo junto a la ficha puede ampliar el número al llegar.
- **Gesto satisfactorio.** En un puente, mantener visible el origen antes del salto y anunciar «Del 6 al 12». En una oca, una pluma breve y «Vuelve a tirar». Usar el número final en el panel para que se pueda seguir la jugada con los efectos apagados.
- **Detalle de ambiente.** Baldosas y botijo. La sombra de la parra queda en la periferia.
- **Dónde y cómo probar.** `boardSvg`, `icon` y `slotPos` en `src/games/oca/index.ts`. Las casillas actuales dibujan números de 30. Probar 36–40 y una lectura ampliada de 56 en el panel. Ensayar tres fichas en la misma casilla y el rebote final antes de ampliar toda la espiral.

### Damas · el casino del barrio

- **Superficie.** Alternar nogal y arce con un filete interior estrecho. Discos de madera con dos círculos concéntricos. La dama lleva un segundo canto y una corona de contorno ancho. La corona debe distinguirse también en blanco y negro.
- **Gesto satisfactorio.** Cuando hay captura obligatoria, señalar el origen válido, los destinos y el número de saltos pendientes. En la coronación, colocar la segunda pieza con una única caída suave. Mantener la nueva silueta al terminar.
- **Detalle de ambiente.** Una lámpara de lectura en la esquina basta. La luz pintada acaba antes de las casillas.
- **Dónde y cómo probar.** `src/games/damas/index.ts`. Probar captura múltiple, coronación pegada al borde y dos destinos posibles. Al pulsar Atrás durante una selección comprobar que la ayuda vuelve a indicar la pieza que se puede elegir.

### Dominó · la mesa del bar

- **Superficie.** Fieltro verde, fichas de marfil con radio de aproximadamente una octava parte del lado corto, canto inferior tostado y remache de latón. Los puntos hundidos mantienen su tamaño tanto en horizontal como en vertical.
- **Gesto satisfactorio.** Elevar ligeramente la ficha elegida. Señalar ambos extremos válidos con una silueta vacía y mostrar «Izquierda 3 · Derecha 6». Al encajar, un golpe seco. Distinguir las fichas no jugables por posición y borde, conservando el contraste de los puntos.
- **Privacidad.** Al pasar el mando usar un reverso opaco y «Le toca a Carmen · Ver mis fichas». Mantenerlo hasta OK. Evitar que una transición revele la mano anterior.
- **Dónde y cómo probar.** `tileSvg`, `snake` y el estado de revelado en `src/games/domino/index.ts`. Comprobar el doble seis, doble blanco, extremos iguales, cadena larga, mano llena y reanudación a mitad del turno.

### Cuatro en raya · cocina de formica

- **Superficie.** Bastidor de madera pintada con esquinas suaves. En cada hueco, sombra arriba y labio claro abajo. En cada disco, invertir esas luces. Añadir el grabado de la identidad si dos tonos se parecen desde el sofá.
- **Gesto satisfactorio.** La ficha se sitúa encima de la columna elegida. Una flecha muestra la entrada y una marca tenue indica el último hueco libre. Al confirmar, caída única con pequeño asiento final. Marcar las cuatro ganadoras con aros fijos y una línea por detrás de las piezas.
- **Detalle de ambiente.** Mantel de cuadros en el borde inferior y plato de merienda. Evitar que el estampado se vea a través de los huecos.
- **Dónde y cómo probar.** `src/games/raya/index.ts`. Probar primera y última columna, columna llena, diagonal en ambos sentidos, empate y variante de tres en raya.

### Bingo · verbena de sobremesa

- **Superficie.** Tapete oscuro y cartones claros con pestaña de propietario. Bola de marfil de 170, número centrado y pequeño brillo fuera del área de cifras. La bola actual es el objeto de mayor contraste.
- **Gesto satisfactorio.** Al salir un número, señalar las casillas correspondientes y dejar una cruz o sello translúcido que mantenga los dígitos legibles. En línea, subrayar únicamente la fila ganadora. En bingo, enmarcar el cartón. Sin sonido debe distinguirse el resultado.
- **Detalle de ambiente.** Banderines fijos. Un cambio de escena al acercarse el premio es suficiente.
- **Dónde y cómo probar.** `ballSvg`, `cardSvg` y `drawCards` en `src/games/bingo/index.ts`. Comparar 6, 9, 66, 69, 89 y 90. Con varios cartones comprobar la lectura desde el sofá. Si falta tamaño, valorar ampliar el cartón seleccionado con OK y volver con Atrás. Al pausar y reanudar varias veces, verificar que una bola corresponde a un único aviso.

## 6. Respuesta al mando, al ratón y a la jugada

En una tele compartida, quien mira desde el otro extremo del sofá necesita entender las decisiones aunque no tenga el mando. Conservar en pantalla las pistas importantes hasta que llegue la siguiente acción.

| Estado | Señal gráfica | Duración propuesta |
| --- | --- | --- |
| Disponible | Canto visible, texto oscuro y forma completa | Estable |
| Con foco | Marco continuo de 6, separación de 5, aumento del 8 % cuando hay espacio | Inmediato o 120 ms |
| Elegido | Marca de verificación, ficha levantada o sello. Se conserva aunque el foco pase a otro botón | Hasta elegir o cancelar |
| Inactivo | Borde simple, motivo en palabras y control deshabilitado. Mantener el texto esencial legible | Mientras se aplique la restricción |
| Pulsado | El frente baja 3 unidades. La sombra queda fija | 80–120 ms, sin aplazar la acción |
| Destino posible | Silueta semitransparente y recorrido discreto | Mientras se elige |
| Jugada confirmada | Desplazamiento breve y un único apoyo al llegar | 250–900 ms según recorrido |
| Celebración | Un hito, un efecto local y una frase. La escena recupera el reposo por completo | Hasta 1,5 s en el caso mayor |

**Espacio para el marco.** Por cada lado de un control que aumenta un 8 %, reservar aproximadamente `0,04 × ancho + 12` y `0,04 × alto + 12` en vertical. Para una tarjeta de ancho 512 son 33 unidades por lado. Probar con el marco real dentro de los contenedores que lleven `overflow: hidden` o `contain: paint`. En una lista muy densa, usar el tratamiento existente de `.focus-no-grow` y mantener un contorno inequívoco.

**Controles.** Usar botones HTML y claves estables en `src/ui/nav.ts`. Un solo elemento enfocable por objeto, con el mismo contorno para mando y ratón. Las capas de brillo, marcas de recorrido y efectos usan `pointer-events: none`. Reservar `data-cycle` para los recorridos propios del tablero. Si la casilla mide menos de 112, ensayar un selector de fichas o de columnas en el panel para no solapar varias zonas de clic.

**Evitar acciones involuntarias.** Conservar las protecciones de `src/ui/clicks.ts`. Verificar que repetir OK, encadenar ratón y OK o cancelar una previsualización no genera otra jugada. Al cerrar un diálogo, el foco debe volver al control anterior. Incluir la prueba de cerrar de inmediato tras abrir. En la versión inicial, abrir Ajustes y cerrarlo en menos de 20 ms devolvía el foco a Parchís. La propuesta de portada comprueba que el diálogo de `App.dialog` siga siendo el superior antes de ejecutar `focusFirst`.

**Comentarios de sobremesa.** Una frase breve después de la acción da personalidad. Para una pareja de dados, «¡Dos iguales! Vuelves a tirar». Para una espera, «A la posada. Descansas un turno». Para el dominó, «Cerrado. Vamos a contar». Adaptar cada frase a las reglas activas. La voz, el rótulo y el resultado deben coincidir. Evitar leer en voz alta una mano privada.

## 7. Presupuesto gráfico de la Xiaomi

La referencia de `docs/ENCARGO.md` es la Xiaomi MiTV-AFKR0 con Android 11, cuatro Cortex-A55, gráfica Mali-G31 y 2 GB de RAM. Los aproximadamente 700 MB libres de la medición original son una instantánea del sistema. Evitar reservar esa cantidad para la aplicación. A 60 Hz cada refresco dispone de 16,67 ms. El proyecto apunta a unos 16 ms. Según el encargo un redibujo completo puede consumir unos 19 ms.

| Recurso | Construcción | Cuándo cambia |
| --- | --- | --- |
| Veta y puntada | SVG local repetido y bordes CSS estáticos | Al entrar en el salón |
| Fondo de juego | `SceneLayer` en `src/ui/scenes.ts` | Al entrar, cambiar de nivel de ambiente, tensión o minuto de reloj |
| Tablero y casillas | Imagen local producida por `bakeImg` | Al iniciar partida o cambiar de geometría |
| Ficha, dado y bola | SVG con caras y brillos ya dibujados. Decodificar con `ready` antes de animar | Al cambiar valor, posición o identidad |
| Panel | Texto HTML. Estructura estable y valores separados | Cuando cambia el mensaje, el turno o el tanteo |
| Festejo | Capa pequeña temporal en `src/ui/fx.ts` | Solo al cumplirse la condición y según Ajustes |

### Qué puede costar memoria

Un búfer RGBA de 1920 × 1080 ocupa unos 7,91 MiB a cuatro bytes por píxel. Mantener simultáneamente dos superficies de ese tamaño equivale a unos 15,82 MiB antes de la sobrecarga del navegador. Una imagen de 1100 × 972 equivale a 4,08 MiB en esas condiciones. Son estimaciones de superficie decodificada. El tamaño del SVG en el paquete y el consumo de la GPU se miden por separado.

- Preparar de antemano las seis caras de los dados y los recursos repetidos. Evitar preparar al inicio todas las combinaciones posibles de cartones y nombres. Comprobar la memoria tras entrar y salir diez veces.
- Para un brillo, dibujar una curva blanca estrecha con opacidad fija en la parte superior de la pieza. Para un rebaje, dibujarla debajo. Una sombra de contacto puede ser una segunda silueta más oscura desplazada de 3 a 7 unidades.
- Para madera y papel preferir un patrón pequeño repetible o trazos incorporados al SVG. Dejar fuera del bucle de juego el ruido procedural y el repintado de fondos.
- Evitar `filter`, `backdrop-filter`, `drop-shadow`, desenfoques SVG, resplandores pulsantes, vídeo y barridos de luz. Una sombra fija sin desenfoque basta en una caja.
- Animar únicamente `transform` u `opacity` en objetos pequeños. Liberar `will-change` y retirar los nodos al terminar o cancelar. En reposo verificar que no queda un bucle de `requestAnimationFrame`.
- Respetar «Muchos», «Pocos», «Ninguno» y animaciones mínimas. La especificación de la rama de desarrollo admite un máximo de 16 piezas de festejo y 1,5 s. Probar primero cuatro piezas. Si con cuatro se entiende la celebración, conservar cuatro.
- Si el tiempo de fotograma empeora, retirar en este orden el festejo secundario, la segunda sombra y el cambio ambiental simultáneo. Mantener texto, contraste, foco y resultado de la jugada.

### Cómo medir el coste

Usar la misma versión de WebView, configuración, número de jugadores y secuencia en ambas compilaciones. Anotar si es el primer arranque o una repetición. Verificar primero `npm test` y `npm run build`. En el equipo de desarrollo, usar un dispositivo de prueba ya autorizado y la aplicación en primer plano.

```sh
# Muestra en reposo. Repetir en portada y en partida.
adb shell dumpsys gfxinfo app.mesacamilla.tv reset
sleep 10
adb shell dumpsys gfxinfo app.mesacamilla.tv framestats > reposo.txt

# Muestra de interacción. Colocar antes el foco en Tirar.
adb shell dumpsys gfxinfo app.mesacamilla.tv reset
adb shell input keyevent KEYCODE_DPAD_CENTER
sleep 1.5
adb shell dumpsys gfxinfo app.mesacamilla.tv framestats > tirada.txt
```

Para la tirada, conservar una muestra suficientemente larga para que aparezca el mensaje final. Si la jugada dura más, ampliar la captura. Analizar **solo el intervalo activo** de la ventana del juego, desde la respuesta a OK hasta el estado final estable. Contar los intervalos entre presentaciones válidas de fotogramas consecutivos y registrar el mayor. Si la versión de Android no aporta marcas de presentación fiables para la WebView, usar la pista de fotogramas de Perfetto y anotar el método. Evitar dividir entre 1,5 s una animación que ya se detuvo.

| Prueba | Referencia histórica de la PR 2 | Criterio para aceptar |
| --- | --- | --- |
| Inicio y partida quietos | 0 fotogramas en 10 s | Menos de 50 por cada 10 s. Investigar cualquier bucle de adorno |
| Tirada con cambio de panel | 45–51 fps, huecos de 50–67 ms | Al menos 55 fps e intervalo máximo de 100 ms |
| Desplazar el foco por seis juegos y seis guardados | Pendiente | Marco íntegro, rótulo correcto y sin activaciones adicionales |
| Reinicio tras guardar y tras cancelar | Pendiente en Android | Se conserva el último turno confirmado y el número de partidas esperado |

Hacer una pasada en frío y varias en caliente con uno y dos dados. Si se repite una medición, adjuntar la mediana y el peor intervalo junto con el número de pasadas. Registrar versión, aparato, WebView, escena, ajustes, acción, duración activa y si se incluyó el cambio de texto. Probar también el cambio de minuto del reloj y un festejo con seis jugadores.

## 8. Comprobaciones antes de integrar

**Evidencia local.** La combinación de las cuatro propuestas compiló y pasó 42 pruebas. En Chromium se recorrieron las tarjetas con cero, una, tres y seis partidas, se abrió y cerró Ajustes y se probó el foco por ratón. En una muestra de diez segundos de portada se observaron cero mutaciones del DOM de la portada y cero animaciones activas al principio y al final. Para la misma tirada de parchís, los cambios de hijos directos en turno, marcador y dados pasaron de 5 a 1. Son conteos de trabajo del navegador. Las cifras de la Xiaomi requieren otra medición física.

**Revisión con jugadores.** Desde aproximadamente tres metros, entregar el mando sin explicar el recorrido. Pedir que abran la oca, encuentren una partida guardada, identifiquen quién tira y vuelvan a la mesa sin perderla. Observar dónde dudan. Repetir con el sonido apagado, un ratón y animaciones mínimas. Si una persona depende del color o de la narración para decidir, añadir una señal persistente antes de añadir otro efecto.

- [ ] Las seis ilustraciones caben en ambas portadas. El foco llega a las seis partidas guardadas y vuelve a la primera.
- [ ] Se identifica la acción de OK, el jugador actual y el siguiente paso sin subir el volumen.
- [ ] Se ven los botones de los dos paneles con seis participantes, nombres largos y un dicho. Probar también turnos de máquina.
- [ ] Se distingue el jugador activo en escala de grises. Los valores del marcador siguen visibles si se acorta un nombre.
- [ ] El doble clic y el OK mantenido no hacen avanzar dos turnos. Una pulsación de Atrás cancela la selección pendiente.
- [ ] Se puede cerrar un diálogo enseguida y recuperar el foco. Verificar especialmente Ajustes, Deshacer y Abandonar.
- [ ] El último cartón del bingo, las columnas extremas, las barreras del parchís y las manos ocultas del dominó siguen siendo utilizables.
- [ ] El diploma más largo conserva el botón de regreso. La pantalla queda quieta al terminar el festejo.
- [ ] El registro de rendimiento incluye la pantalla antes y después, la tirada completa y la prueba en reposo de la Xiaomi.
- [ ] Los recursos de documentación quedan en `docs/visual`, fuera de los recursos de ejecución. La APK no necesita descargar estas capturas.

La prioridad si hay que recortar alcance es mantener la claridad del turno, el mando, el guardado y la lectura desde el sofá. El primer detalle ornamental que conservaría es el canto iluminado de cada objeto. Se percibe en una sola mirada y permanece quieto.

