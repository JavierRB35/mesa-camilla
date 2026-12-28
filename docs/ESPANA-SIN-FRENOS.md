# España sin frenos, el autobús de línea

Pedido por Javi el 27-12-2026. Empezó siendo una prueba, solo conducir un autobús inclinando el móvil; ahora es un juego: **gana quien más pasajeros lleva**. El nombre, «España sin frenos», lo eligió Javi el mismo día. El 28-12-2026 lo jugó en su tele, le gustó y eligió que fuera **dentro de La Mesa Camilla**, junto a [la carrera de cacharros](CARRERA.md): están en el inicio, al final, en el grupo «Al volante».

## Cómo se juega

- Cada uno entra con su móvil y su nombre (hasta 8). Se conduce **por turnos de dos minutos** (diez segundos más si la ruta lleva autovía, otros diez si tiene rotonda y otros diez si cruza dos ciudades: de Granada a Sevilla y de Málaga a Cádiz), todos por la misma ruta y con la misma gente esperando.
- El GPS dice en voz alta cuál es la siguiente parada, quién baja y quién sube. Hay cuatro paradas y un destino, y 12 plazas.
- Para recoger gente se frena junto a la marquesina. Con el gas se cierran las puertas antes de tiempo. Si te pasas por poco, sigue frenando: ya parado, el autobús vuelve marcha atrás hasta la parada. A más de 25 metros, la parada se pierde.
- **Un punto por pasajero entregado y otro si baja contento.** Los golpes, los sustos a los peatones, las curvas deprisa, los frenazos y el campo quitan ánimo. Quien se queda sin su parada baja en la siguiente, y no baja contento.
- Los que siguen dentro al acabarse el tiempo no cuentan.
- **Las rutas son de verdad, en pequeño**, y cada partida es distinta (`src/autobus/recorridos.ts` y `ruta.ts`): cambian las distancias, los cruces, lo que se cruza (vacas, obras, atascos) y la hora (día, tarde, nublado o noche).
- **Los choques son de dibujos animados** (`src/autobus/trafico.ts`). Nunca acaban la partida: quitan velocidad, ánimo y **puntos** (uno, o dos si es contra un coche; como mucho uno si lo ha puesto otro jugador). No se baja de cero ni se queda nada a deber. La vaca se queda pegada a la luneta hecha una alfombra, sale volando y mira mal desde la cuneta; los coches saltan y se apartan; las vallas y las maletas vuelan. «Por los pelos» sale solo al pasar rozando sin tocar.

### Las rutas

| Ruta | Paradas y destino |
| --- | --- |
| De Valencia a Barcelona | Castellón, Peñíscola, Tarragona, Roda de Berà, Barcelona |
| De Valencia a Toledo | Almansa, Albacete, Campo de Criptana, Consuegra, Toledo |
| De León a Gijón | La Pola de Gordón, Puerto de Pajares, Pola de Lena, Oviedo, Gijón |
| De Madrid a Segovia | Collado Villalba, Navacerrada, Puerto de Navacerrada, La Granja, Segovia |
| De Granada a Sevilla | Antequera, Mollina, Sierra de Yeguas, Osuna, Sevilla |
| De Valencia a Teruel | La Pobla de Vallbona, Llíria, Chelva, Ademuz, Teruel |
| De Valencia a Alicante | Cullera, Calpe, Altea, Benidorm, Alicante |
| De Málaga a Cádiz | Marbella, San Roque, Tarifa, Vejer de la Frontera, Cádiz |
| De Madrid a Cuenca | Chinchón, Tarancón, Uclés, Huete, Cuenca |
| De Madrid a Córdoba | Aranjuez, Valdepeñas, Andújar, Montoro, Córdoba |
| De León a Santiago | Astorga, Ponferrada, O Cebreiro, Portomarín, Santiago |
| Con turistas al Teide | La Orotava, Aguamansa, la Margarita de Piedra, El Portillo, el teleférico del Teide |

La ruta sale por sorteo y no se repite hasta que han salido las doce. En la primera pantalla se puede fijar una con «Ruta: …». En una ronda, todos hacen la misma.

En los pueblos hay banderines de fiesta, con alguna bandera de España entre medias. Cada pueblo tiene su cartel, con la carretera y sus colores de verdad, y algo que se reconoce de lejos (`src/autobus/hitos.ts`): no hay marcas. Al abrir las puertas, el GPS cuenta algo cierto del sitio. En los cruces, el lado malo lleva a pueblos cercanos que también existen.

**Cada cosa, en su lado.** El agua, los montes, los castillos y los monumentos quedan a la izquierda o a la derecha según se va de verdad por esa carretera. De Valencia a Barcelona, el Mediterráneo, Peñíscola y Castellón van a la derecha y el acueducto de Tarragona a la izquierda. A la derecha también, los molinos de Criptana, La Granja, el acueducto de Chelva y Teruel. Al Teide se sube con la cumbre a la izquierda y las nubes a la derecha. El lado se dice en `recorridos.ts`: `bajo` es el del agua y los barrancos. En las rutas de Barcelona, Segovia y el Teide, el GPS va arriba a la izquierda para no tapar lo de la derecha. Entre Tarragona y Roda de Berà se va siempre junto al mar, y antes de Sierra de Yeguas se pasa siempre por la laguna de los flamencos. Sin confirmar en un mapa: por qué lado se rodean Almansa y el arco de Berà. La navaja de Albacete, los barriles de Mollina, el hórreo, los espárragos y la banda de Llíria son dibujos nuestros, sin sitio exacto.

**La tierra cambia por el camino** (`src/autobus/plantas.ts`; en `recorridos.ts`, `paisaje` y `luego`). De Madrid a Segovia: encinas, granito y reses, luego los pinos de tronco naranja de Valsaín y al final el cereal. De Granada a Sevilla: choperas y secaderos de la Vega, olivar, viña, la laguna, espárragos, girasoles de la campiña y naranjos. De Valencia a Teruel: barracas, chimeneas de ladrillo y hortalizas, naranjos, bancales con almendros, pinar, manzanos y la arcilla roja con sabinas y ovejas. De Valencia a Alicante: arrozales de la Albufera, naranjos, bancales, el túnel del Mascarat y palmeras. De Málaga a Cádiz: palmeras, pinar, dehesa, girasoles y salinas con flamencos. De Madrid a Cuenca: viña, olivos, cereal, girasoles y pinar. De Madrid a Córdoba: la huerta de Aranjuez, viñas con bombos, la dehesa y el túnel de Despeñaperros, olivar y girasoles. De León a Santiago: cereal, la viña del Bierzo, la nieve de O Cebreiro y los prados gallegos. Las estaciones van mezcladas a propósito: almendros en flor y girasoles a la vez.

**Monumentos de las ciudades** (`src/autobus/sitios.ts`), dibujados mirando fotos, sin meter ninguna foto. Se sale de Madrid por la Puerta de Alcalá, el edificio Metrópolis, el Faro de Moncloa y las Cuatro Torres; de Granada, con la Alhambra a la izquierda y el Albaicín a la derecha; de Valencia, por la Alameda, con el jardín del Turia, la Ciudad de las Artes, el Miguelete y las torres de Serranos a la izquierda. A Sevilla se entra por la plaza de España, la Torre del Oro y la Giralda, y en Segovia el Alcázar y la catedral quedan tras el acueducto. A Barcelona se entra por la plaza de España, y luego Colón a la derecha, la Sagrada Família a la izquierda y la torre Glòries a la derecha; antes, a la derecha, el castillo de Tamarit y la iglesia de Sitges. Camino de Toledo, el castillo de Chinchilla, la Feria de Albacete, un bombo de Tomelloso, el puente de Alcántara y la puerta de Bisagra. En Teruel, el viaducto y la catedral. En las tres rutas de `escapadas.ts`: la plaza de Chinchón, el monasterio de Uclés, las casas colgadas, el puente de San Pablo y la catedral de Cuenca; el palacio de Aranjuez, Los Órganos, el puente de Andújar, Montoro, la Mezquita y la Calahorra; el palacio de Astorga, el castillo de Ponferrada, las pallozas, la iglesia de Portomarín, peregrinos con su mojón y la catedral de Santiago. En los pueblos, las iglesias de La Pobla, Llíria y Chelva y el Torico de Teruel.

Al Teide suben turistas: se marean antes en las curvas y piden fotos en los miradores. Pasando despacio, se alegran; deprisa, sale movida.

**Carteles personales**: están todos en `src/autobus/guinos.ts`. Con la lista vacía desaparecen. El del chalet va a la izquierda, sin nada delante, para que se vea entero desde unos 95 metros, y se repite arriba de la pantalla mientras se pasa. Un poco antes está la parada.

### La ciudad

A Barcelona y a Sevilla se entra por el centro, y de Valencia, Madrid y Granada se sale por el centro (`src/autobus/calle.ts`, `trafico.ts` y `urbe.ts`):

- El **carril bus** es el rojo y va libre, al lado de una fila de coches que avanza a paso de tortuga. Libre del todo no: hay furgonetas en doble fila y alguna bici que se ha colado.
- Hay semáforos y un paso de cebra sin semáforo. Los demás coches los respetan. Saltarse uno en rojo cuesta un punto y sale en la factura.
- **A peatones y ciclistas nunca se les atropella**: si el autobús se les echa encima, saltan a un lado con una voltereta y un grito. Cuesta velocidad y ánimo, no puntos.
- Los atascos que ponen los demás aquí son dos furgonetas en doble fila, y las obras cortan el carril bus.

### Las rotondas

Cinco rutas pasan por una rotonda de verdad (`rotonda` en `recorridos.ts`; lo del centro, en `rotondas.ts`): Cibeles en Madrid, plaza de España en Barcelona, Los Luceros en Alicante y la Puerta del Mar en Valencia, camino de Toledo o de Teruel. El autobús da la vuelta a la isla por la derecha y sale de frente.

- Frena solo al llegar, a unos 49 km/h, y la curva la toma casi toda él (`RODEA` y `GUIA`, en `ruta.ts`): quien conduce solo afina. Fuera de la rotonda no cambia nada.
- No se puede subir a la isla. Quien viene de frente va por el otro lado y no choca.
- La cámara gira menos que el autobús, para no marear.
- Dan diez segundos más de turno.

### La autovía

Once de las doce rutas tienen un tramo de casi 300 metros (`AUTOVIA`, en `ruta.ts`; el dibujo, en `autovia.ts`): la AP-7, la A-31, la A-66, la A-6, la A-92, la CV-35, la A-7, la A-3 y la A-4. El Teide no.

- Dos carriles por sentido, con mediana de adelfas. Se corre más: a fondo, unos 130 km/h en vez de 108. El volante y los frenos son los de siempre.
- Los camiones van por la derecha y los turismos adelantan. Hay que adelantar por la izquierda. Si el autobús se acerca por detrás, algún turismo se aparta.
- En casi la mitad hay una furgoneta averiada u obras que cortan un carril. Pisar el arcén frena y avisa.
- Esas rutas dan diez segundos más, porque el tramo se añade al recorrido.

### Los baches

Cada ruta tiene una o dos zonas (`baches.ts`), siempre fuera de los pueblos, las paradas y los cruces, y con su señal antes. Se esquivan con el volante o se pasan despacio. Si se cogen deprisa, el autobús da un bote, saltan las maletas y las cabezas de los pasajeros que se ven por la luneta, vibra el móvil y baja un poco el ánimo. No quitan puntos. A veces se cae una maleta. Para no marear, la cámara solo se mueve la quinta parte de lo que bota el autobús.

### Los avisos

Los de «¡Frena!», «¡Cuidado, vacas!» o los golpes van abajo, pequeños, entre los dos recuadros: encima de la carretera tapaban lo que venía.

### Que vaya fluido

En la Xiaomi, los fotogramas lentos suben con los vértices que se dibujan: 4,75 % con 22.000 de media (94c465d), 5,96 % con 32.000 (Granada a Sevilla) y 6,73 % con 37.000 (Valencia a Barcelona). Por eso cada trozo de carretera:

- no lleva las caras que nunca miran a la cámara (`Malla.poda`) ni vértices repetidos (`Malla.compacta`);
- de lejos se dibuja sin lo que mide menos de un tercio de metro cuadrado;
- se prepara a ratitos, en varios fotogramas, antes de que se vea (`trozoPocoAPoco`).

La salida de Valencia iba peor que el resto (9,56 % con a3229c9) con menos vértices: allí hay el doble de llamadas de dibujo. Por eso las maletas van en una sola pieza y no se dibujan los coches ni la gente que están lejos.

El tamaño del dibujo empieza en 1600 × 900. Baja solo si la tele va lenta ocho segundos seguidos y, si al bajar no va mejor, vuelve a subir: entonces lo lento no era el dibujo. Solo se recuerda lo que ha servido (`mc.autobus.tamano`), y tras un turno fluido se prueba otra vez el tamaño de antes. El resumen dice por qué tamaños ha pasado el turno: «1600 › 1280 × 720».

### Empezar

Una pulsación de «Empezar» en la tele. Cada turno arranca solo tras una cuenta atrás de cinco segundos; entre turnos son siete, para leer el parte de daños del anterior. Quien quiera salir antes toca su móvil, y si su móvil no está, la tele espera.

El móvil recuerda el nombre, la manera de conducir y los dos gestos: al escanear el código otro día entra directo. Los gestos se repiten con «Enseñar otra vez los gestos». En iPhone hay que tocar un botón cada vez que se abre la página, porque allí el permiso de movimiento solo se puede pedir así.

### El estropicio

El autobús acumula los golpes de todo el turno (`src/autobus/danos.ts`): maletas que vuelan, parachoques que se descuelga y arrastra con chispas, piloto que cuelga del cable, luna rajada, cinta, chapa abollada y con óxido, humo, y al final chatarra con ruedas. Es solo a la vista: se conduce igual. Al acabar sale el parte de daños con la factura, y el siguiente turno empieza con el autobús nuevo.

### Los cruces

De dos a cuatro veces por ruta la carretera se parte en dos y **se elige con el volante**. Un lado es la ruta; el otro da un rodeo de seis a ocho segundos por otro pueblo y vuelve solo, sin callejones sin salida. El nombre de cada sitio va escrito **en la propia señal de la carretera**, con su flecha, y se ve dos veces: unos 70 metros antes y encima del cruce. Es azul en las autovías y blanca en las demás carreteras. La señal siempre dice la verdad; el GPS, no siempre: hay que buscar el nombre de la próxima parada. En algunos rodeos hay gente haciendo autoestop, que sube si se pasa a su lado levantando el pie.

### Los que miran

Quien no conduce ve cuatro botones en su móvil: vacas, obras, atasco y liar al GPS. Lo que pone cae del cielo unos 130 metros por delante, nunca en una parada ni en un túnel, y el golpe sale con su nombre. Liado, el GPS manda por el lado malo en el próximo cruce, con toda la seguridad del mundo; si ya no quedan cruces, se inventa las indicaciones durante 8 segundos. Después hay que recargar: de 9 a 18 segundos si mira uno solo, y más cuantos más miran, para que a quien conduce le caiga siempre más o menos lo mismo.

### Ayuda

Se cambia en la primera pantalla y también en la pausa, y se recuerda.

| Ayuda | Curvas | Paradas | Al soltar el volante |
| --- | --- | --- | --- |
| Mucha | Las toma casi solo | Al frenar cerca, para solo en su sitio | Se endereza y vuelve al carril |
| **Poca** (de serie) | Las toma quien conduce | Frena quien conduce; vale parar hasta 16 m antes o 12 después | Solo se endereza |
| Nada | Las toma quien conduce | Igual que con poca | Sigue girado hacia donde iba |

Con ninguna frena solo por vacas ni por coches. En el destino sí se para solo: ahí acaba el turno.

## Leer la inclinación del móvil

Los navegadores solo la dan en páginas `https`. La tele sirve la suya por `http`, porque ninguna autoridad firma certificados para direcciones como `192.168.0.12`. Comprobado con Chrome 159: en `http://<dirección>` el aviso `deviceorientation` ni existe; en `https` con un certificado propio y el aviso aceptado, funciona.

| Salida | Qué le cuesta al jugador | Qué nos cuesta |
| --- | --- | --- |
| **Certificado propio de la tele** (la que usa) | Aceptar un aviso feo en cada móvil. Android: dos toques. iPhone: tres y un permiso. El navegador lo olvida pasado un tiempo y vuelve a salir | Nada fuera de la tele. Funciona sin Internet |
| Certificado válido con un dominio nuestro (`192-168-0-12.dominio`) | Nada | Un dominio y un servidor que renueve el certificado cada pocas semanas. Hace falta Internet, y hay routers que bloquean estos nombres. La clave va dentro de la app, así que la autoridad puede anularla |
| Página pública que hable con la tele por WebRTC | Nada, o un permiso | Una página en Internet y dos pestañas abiertas en el móvil. Frágil, sobre todo en iPhone |
| Opción oculta de Chrome (`chrome://flags`) | Tocar ajustes raros en cada móvil. En iPhone no existe | Nada |
| App propia para el móvil | Instalarla. En iPhone, pasar por la tienda | Otra app que mantener |
| **Con los dedos** (siempre disponible) | Nada | Nada, pero no se inclina |

El QR abre la página normal, sin avisos. Desde ahí se elige: con los dedos se conduce ya; inclinando, la página explica primero el aviso que va a salir y qué tocar.

El certificado se crea en la tele la primera vez (`Certificado.java`), vale para su dirección y su clave no sale de ella. Se conserva al actualizar la app. El aviso vuelve a salir si la tele cambia de dirección, si se desinstala la app, al renovarse el certificado (cada año) o cuando el navegador lo olvida.

## Cómo está hecho

- **Móvil** (`movil/volante.ts`): manda la posición del volante hasta 60 veces por segundo por una conexión que no se cierra. No usa WebSocket porque Safari no acepta bien los cifrados con un certificado propio.
- **Inclinación** (`src/autobus/inclinacion.ts`): se calcula desde «dónde está arriba», así que vale en los dos apaisados y aunque la página se gire sola. Antes de arrancar, quien conduce enseña dos gestos (a la derecha y hacia delante) y de ahí salen los signos. La primera versión los adivinaba por el lado más alto del móvil y, con el móvil casi plano, salían al revés.
- **Tele** (`ServidorVolante.java`, `VolantePlugin.java`): puertos 8790 (`http`) y 8791 (`https`), distintos del 8787 de los juegos.
- **Dibujo** (`src/autobus/vista.ts`): WebGL sin texturas, salvo los letreros (`letreros.ts`), que se escriben al empezar la ruta. Empieza a 1600 × 900 y, si la tele no llega y bajar sirve, pasa a 1280 y 960 de ancho (`Tamano`, en `medidas.ts`). Al parar no dibuja nada.
- **Conducción** (`src/autobus/fisica.ts`): de feria. Sin tocar los pedales va de paseo (45 km/h). A fondo (108 km/h) no se pueden tomar las curvas más cerradas: hay que levantar el pie.
- **Cruces** (`src/autobus/camino.ts`): al acercarse hay dos carreteras abiertas, iguales y en espejo; el suelo de cada una llega hasta la línea del medio. Al coger el rodeo, la ruta se alarga ahí y todo lo demás queda más lejos (`Ruta.rodeo`). La carretera se inventa por delante y se olvida por detrás, así que no hace falta que los dos caminos se junten de verdad.
- **Línea** (`src/autobus/linea.ts`) y **GPS** (`src/autobus/gps.ts`): pasajeros, tiempo, puntos y frases.
- **Turnos**: la tele contesta a cada envío del móvil con quién conduce y los puntos. Así cada móvil sabe si le toca, si hay pausa o si se ha dado un golpe: vibra más rato cuanto más fuerte (en iPhone, que no deja vibrar a las páginas, la pantalla da un destello rojo).
- **Equilibrio**: `tests/autobus.test.ts` conduce turnos enteros por decenas de rutas. Parando en todas y a fondo se suele llegar con algunos segundos; de paseo no da tiempo.

## Los móviles, de la mesa al volante y vuelta

`src/autobus/moviles.ts`, para los dos juegos. La página del volante es otra (`movil/volante.html`, con su servidor): necesita `https` para inclinar y mandar la posición muchas veces por segundo.

- Al abrir un juego de conducir, la tele se lo dice a los móviles de la mesa (`alVolante` en `src/remote/hub.ts`, `PhoneView.volante`) y cada uno pasa solo a la página del volante, con su nombre. La primera vez elige cómo conducir; las siguientes ya va listo.
- Al salir al inicio siguen siendo volante, por si se elige el otro («Elegid juego en la tele»), y se pueden dormir.
- Cuando la tele prepara otro juego, el volante les da la dirección de la mesa (estado `mesa`) y vuelven solos a «¿Quién juega?». A los diez segundos se cierra el servidor del volante.
- Si la tele se cierra y se abre otro día con otro juego, el móvil que se quedó en el volante ve que la mesa sí contesta y vuelve solo. En la página segura el navegador no deja mirarlo: sale «Volver a la mesa».

Son juegos aparte de los demás: no se guardan a medias, no están en `REGISTRY` ni en La tarde de juegos, y cada uno trae su sala. Se registran en `src/games/conducir.ts`, y su código se carga al elegirlos.

Para probar en el ordenador, con los móviles en la dirección de red: `VITE_VOLANTE=http://<ip>:5173/movil/volante.html VITE_LAN_HOST=<ip>:5173 npx vite --host`.

## Probar en la tele

1. En el inicio, bajar hasta «Al volante» y elegir «España sin frenos». Los móviles de la mesa entran solos; los demás, con el QR, en el mismo wifi.
2. Escribir el nombre y elegir cómo conducir. Inclinando hay que aceptar el aviso y hacer los dos gestos que pide.
3. Pulsar «Empezar» en la tele. A quien le toque, toca su móvil para arrancar.
4. Atrás en el mando, o «Parar» en el móvil, pone la pausa. Ahí se cambia la ayuda. Las medidas salen con la tecla 0, que el mando no tiene: `adb shell input keyevent KEYCODE_0`.
5. Al acabar la ronda, «Otra vez» inventa otra ruta.
6. Atrás en la pantalla del código vuelve al inicio.

Qué se espera: 50 fotogramas por segundo o más y retraso del móvil por debajo de 60 ms.

Si en la tele sigue la aplicación aparte de las pruebas: `adb uninstall app.mesacamilla.tv.autobus`.

## Sin comprobar

- La fluidez en la Xiaomi dentro de La Mesa Camilla. En la aplicación aparte (`2217daf`), a 1600 × 900: Barcelona 3,64 % de fotogramas lentos y Córdoba 2,11 %.
- El paso de la mesa al volante, y la vuelta, con móviles de verdad y con la mesa guardada como icono en un iPhone. Con tres simulados va bien.
- Cómo se notan los baches en un móvil de verdad.
- Turnos con varios móviles de verdad: solo con tres simulados.
- Un iPhone: que Safari acepte el certificado y dé el permiso.
- Cuánto tarda cada navegador en volver a enseñar el aviso.
