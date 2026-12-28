# Cada uno con su móvil (QR)

Primera entrega: el **bingo**. El resto de juegos seguirá el mismo esquema cuando Javi dé por buena la prueba.

## Cómo se juega

1. Bingo → Reglas → «Cada uno con su móvil: Sí» → ¡A jugar!
2. La tele enseña un QR por jugador. Cada uno lo escanea con la cámara del móvil (sin instalar nada).
3. El móvil y la tele enseñan el mismo número de cuatro cifras. En la tele se pulsa «Vincular».
4. Cada persona escribe su nombre en el móvil (o deja el que tenía).
5. La tele canta la bola. Cada uno tacha en su móvil y pulsa **OK**. Cuando todos han pulsado OK, sale la siguiente. No hay cronómetros.
6. **¡Línea!** y **¡Bingo!** se cantan desde el móvil. Gana el primer canto correcto que llega a la tele.
   - Si alguien canta mal: suena el pato, sale una broma y no puede cantar hasta la próxima bola.
   - Si alguien canta bien pero otro se adelantó, no hay castigo.
7. Para cambiar de móvil o volver a unir uno, en la tele: Menú → «Conectar un móvil». El cartón se conserva.

## Directriz: el móvil como mando

**Siempre que se pueda, el móvil es un mando y el juego se ve en la tele** (petición de Javi, 17-12-2026).

- El móvil enseña pocos botones y muy grandes: ◀, la acción en dorado y ▶ (`movil/pad.ts`). Cada pulsación de flecha manda una orden que no juega (`aim` o `look`) y la tele señala en su tablero lo elegido. La acción en el centro es la jugada.
- En el móvil solo queda una referencia pequeña (una tira, un mapa en miniatura o una tarjeta) para no perderse.
- **Excepciones**, donde el móvil sigue enseñando el juego:
  - Información privada: dominó (tus fichas) y El Mentiroso (tus dados).
  - Cada uno juega a la vez en su móvil: sopa de letras y bingo (cartones propios).
- Todo juego nuevo con móvil empieza por el mando, salvo que caiga en una excepción.

### Reparto de la pantalla del móvil (Javi, 17-12-2026)

- Lo jugable (mano, dados, cartón, tablero propio) ocupa todo el espacio que se pueda; los botones, lo justo.
- Si el móvil solo tiene botones porque hace de mando, los botones se hacen grandes y ocupan la pantalla.
- Ejemplo: Póker de dados. Antes de tirar, un solo botón enorme; con dados, 3 + 2 dados grandes (5 en fila con el móvil tumbado) y una fila baja de botones.

## Icono fijo, «Sentarme» y pantalla completa (1.3.2 a 1.4.2)

- La tele tiene la IP fija 192.168.0.12, reservada en el router. Cada móvil (iPhone o Android) guarda un solo icono en la pantalla de inicio a `http://192.168.0.12:8787/`.
- El móvil tiene una identidad propia (`mc.device`) y la tele la recuerda con su nombre (`mc.devices`). Al abrir el icono: «Sentarme en la mesa» o las cuatro cifras que enseña la tele.
- El botón «Poner la mesa en la pantalla de inicio» explica los pasos según el móvil (Compartir en iPhone, menú ⋮ de Chrome en Android).
- Pantalla completa: botón pequeño arriba a la derecha en todas las pantallas. En iPhone se consigue abriendo desde el icono.

## Decisiones

- **Sin Internet ni servicios externos.** La tele sirve la página del móvil por la wifi de casa, en `http://<ip-de-la-tele>:8787/`.
  - Se usa HTTP normal. HTTPS en red local obligaría a aceptar avisos de certificado, y el encargo los prohíbe.
- **Vinculación segura sin contraseñas.**
  - Cada QR vale una sola vez y caduca a los diez minutos.
  - La tele tiene que confirmar las cuatro cifras.
  - Después, el móvil recibe una sesión aleatoria que solo sirve para su asiento.
  - Las sesiones se guardan en la propia tele, así que sobreviven a cerrar la app. Se borran al terminar o abandonar la partida.
- **La tele manda.**
  - El plugin nativo `MesaLocal` solo hace de cartero: sirve `assets/public/movil` y pasa cada petición `/v1/*` al JavaScript.
  - Toda la lógica está en `src/remote/hub.ts`, que tiene pruebas en `tests/remote.test.ts`.
  - Rechaza los POST de otro origen y no permite rutas con `..`.
- **Reconexión.**
  - El móvil escucha con esperas largas de 20 s.
  - Si pierde la wifi, enseña «Reconectando…» y lo reintenta solo.
  - Las órdenes llevan un identificador, así que repetir una no la aplica dos veces.
- **Las máquinas siguen jugando.** Los asientos de máquina tachan solos, cantan si tienen premio y dan su OK tras una pausa corta.
- **Modo clásico intacto.** Con «No» el bingo funciona como antes, con mando y ratón.

## Código

| Pieza | Archivo |
|---|---|
| Plugin HTTP de la tele | `android/app/src/main/java/app/mesacamilla/tv/MesaLocalPlugin.java` |
| Centro de vinculación y sesiones | `src/remote/hub.ts`, `src/remote/protocol.ts` |
| Transporte (app o `npm run dev`) | `src/remote/transport.ts`, plugin `mesaLocalDev` en `vite.config.ts` |
| Sala de QR | `src/remote/lobby.ts`, `src/remote/qr.ts` |
| Bingo con móviles | `src/games/bingo/remote.ts` y las funciones `remote*` de `rules.ts` |
| Página del móvil | `movil/` (se compila aparte con `vite.movil.config.ts` en `dist/movil`) |

## Probar en el ordenador

Arranca `npm run dev -- --host`. Abre la tele en `http://localhost:5173/` y los móviles en `http://<ip-del-pc>:5173/movil/#i=<código>`.

## Cada juego con el móvil (versión 1.5.0)

Se activa con «Cada uno con su móvil» al preparar la partida. El Mentiroso es siempre con móvil y solo para personas.

| Juego | Qué hace el móvil |
|---|---|
| Bingo | Cartones propios; se tacha libre y se canta línea o bingo. |
| Dominó | Fichas privadas. Se toca una ficha y, si encaja por los dos lados, se elige la punta **Roja** o **Azul** (mismos colores y nombres que en la tele). En horizontal, dos columnas. |
| La Oca | Es el cubilete: un botón grande para tirar. Por HTTP el navegador no deja leer el movimiento, así que no se agita. |
| Cuatro / cinco / tres en raya | **Mando**: ◀ y ▶ mueven la ficha en la tele; «Echar ficha» o «Poner ficha». Una tira (o un mapa de 3×3) dice dónde está. |
| Parchís | **Mando**: botón enorme para tirar; luego ◀ y ▶ pasan por las fichas que se pueden mover (la tele la señala) y una tarjeta dice qué hará; «Mover». |
| Damas | **Mando** en dos pasos: ◀ ▶ eligen ficha (la tele marca adónde puede ir), «Elegir esta»; ◀ ▶ eligen camino (la tele lo dibuja), «Mover». Mapa pequeño girado hacia el jugador. |
| El Mentiroso | Cubilete privado. Para anunciar: se dice en voz alta, se marca en el móvil con el selector, la tele lo enseña y quien lo dijo confirma o corrige. Quien recibe ve ¡Mentiroso!, Mirar y aceptar o Pasar a ciegas. |
| Sopa de letras | Todos a la vez, cada uno con la misma sopa en su móvil; se marca arrastrando el dedo (o tocando primera y última letra). Quien la encuentra antes se la lleva. En vertical la sopa se gira para que las letras se vean más grandes. |
| A ciegas | Papel en blanco para dibujar con el dedo: no enseña los trazos. El objeto es secreto. Mientras la tele repite el dibujo, su autor toca el nombre de quien acierta. En «El lápiz loco» el papel es cuadrado y se dibuja mirando la tele. |
| Última llamada | Arriba, el aviso que hay que decir en voz alta; debajo, los botones de los puestos de cada uno. Los avisos ajenos no se ven en ningún otro móvil ni en la tele: a esta solo sale el dibujo cuando queda poco tiempo. |

Los juegos de turnos comparten `src/remote/phones.ts` (`PhoneTable`): asegura que cada asiento con persona tiene móvil, pausa si alguien se cae y deja cambiar de asiento.

## La mesa de la tarde (decisión de Javi, 18-12-2026)

Durante una tarde de varios juegos nadie vuelve a registrarse, y entrar o salir de la mesa es un toque.

- **La mesa recuerda móviles, no nombres.** Cada asiento guarda el móvil de quien se sienta (`Seat.device`). Al empezar la siguiente partida, o la siguiente ronda de la Tarde de juegos, cada móvil vuelve a su asiento aunque el nombre haya cambiado. Si el asiento no tiene móvil apuntado, se empareja por el nombre, como antes.
- **«¿Te sientas a jugar a…?».** Cuando la tele prepara otro juego (o una Tarde nueva), cada móvil que sigue en la mesa lo pregunta.
  - **Sí, me siento:** aparece solo en «¿Quién juega?» de la tele, con su nombre, su color y su forma, y al empezar entra sin códigos. Los asientos de personas que la tele pone por defecto se quitan; las máquinas se quedan. Si hay alguien con móvil, «Cada uno con su móvil» se pone en Sí.
  - **Hoy no:** el móvil se levanta de la mesa y su asiento queda libre.
  - **Me levanto de la mesa:** el mismo botón está en el móvil mientras espera.
- **Volver es un toque.** La tele recuerda cada móvil (nombre, color y forma). Un móvil conocido entra sin las cuatro cifras con «Sentarme»: al asiento que la tele está llamando o, si está preparando partida, directo a «¿Quién juega?».
- **Color y forma fijos.** Cada persona conserva su color y su forma toda la tarde, salvo que ya estén ocupados.
- **Duración:** la mesa dura 3 horas sin partida (`CARRY_MS`).
- **Los nuevos** entran como siempre: un asiento en la tele y su QR al empezar.

| Pieza | Archivo |
|---|---|
| Pregunta, «Sí»/«Hoy no» y «Sentarme» sin cifras | `src/remote/hub.ts` (`callTable`, `/v1/sit`, `sitDown`) |
| Rellenar «¿Quién juega?» | `src/remote/sitting.ts`, `src/screens/setup.ts`, `src/screens/tarde.ts` |
| Guardar el móvil en el asiento y en la Tarde | `keepSeat` en `src/remote/phones.ts` (también lo usa el bingo) |
| Pantallas del móvil | `renderAsk` y `sit` en `movil/main.ts` |

## Cambiar de juego sin reconectar (22-12-2026)

Javi quiere conservar «¿Te sientas?», que salga al instante al cambiar de juego y que nadie tenga que reconectar.

- **Causa de la confusión.** Si la tele empezaba la partida antes de que alguien contestase (o con «Cada uno con su móvil» en No), ese móvil se quedaba con la pregunta o con un «ya tienes sitio» que no era verdad.
- **En la tele**, en «¿Quién juega?», una línea dice a quién se espera: «Contestando en su móvil: Mar y Lucía» (quien ya juega se ve en su asiento). Ocupa dos líneas como mucho y nunca se corta: si no caben los nombres, «Mar y 3 más». Si alguien no ha contestado al pulsar «¡A jugar!», la tele pregunta «Mar aún no ha contestado» con «Empezar ya» y «Esperar».
- **En el móvil**, la pregunta llega al momento (la consulta larga se contesta en cuanto la tele prepara juego) y vibra. Si la partida empieza sin él, ve «Parchís ha empezado sin tu móvil» (se juega con el mando o con otros móviles; sigue en la mesa) y se le vuelve a preguntar en el siguiente juego. Si la tele quita su asiento o la mesa está llena, ve «Esta vez no estás en…» con «Quiero jugar».
- **Reconexión sola.** Un móvil conocido que pierde su sesión vuelve solo a su asiento (o a la mesa) con `/v1/back`, sin ocupar el asiento que la tele llama para otro. Al volver la wifi o desbloquear, pregunta a la tele al momento. Si la app de la tele se cerró con móviles en la mesa, el servidor se abre al arrancar. Quien se levanta a propósito no vuelve solo.

## La mesa fija (23-12-2026)

Sustituye a «¿Te sientas?», «Hoy no», «Me levanto» y la mesa de 3 horas. Lo decidió Javi el 23-12 después de quedarse fuera de El mercadillo con el móvil en «Sigues en la mesa»: con seis personas, contestar en cada juego es buscar problemas.

- **El móvil se conecta una vez** (QR o cuatro cifras) y queda en la mesa. Cuando la tele prepara un juego (`callTable`), los móviles conectados aparecen solos en «¿Quién juega?» con su nombre, color y forma, y al empezar entran sin tocar nada. El móvil ya no pregunta ni tiene botón para irse.
- **Partidas guardadas.** Al seguir una, cada móvil vuelve solo a SU asiento: el que lleva su móvil o el de una persona con su mismo nombre. Nadie ocupa el asiento de otra persona. Una partida que se jugaba con el mando sigue con el mando, salvo que todas sus personas tengan su móvil en la mesa; el resumen lo dice («Esta partida se juega con el mando…»).
- **La tele manda.** OK sobre el asiento de un móvil: «Esta partida no juega» (sigue en la mesa; se le puede volver a sentar desde un asiento libre) o «Dar de baja de la mesa» (`dropPhone`: sale y la tele lo olvida; para volver, escanea como la primera vez). Si en el juego caben menos de los que hay, los que sobran quedan fuera de esa partida y se cambia desde la tele quién juega.
- **Un móvil nuevo.** OK sobre un asiento libre → «Móvil nuevo»: la tele enseña el código allí mismo, el móvil lo escanea, escribe su nombre y queda en la mesa (`addPhone` en `setup.ts`, con una sala de paso del hub). Los asientos salen siempre en el mismo orden, el de los colores.
- **Quitar a quien no está.** Un asiento libre ofrece «Quitar de la mesa a X» para cada móvil sin conexión (no tiene asiento donde darle de baja). Un móvil que manda una identidad no válida no queda en la mesa al acabar la partida, y los que hubiera guardados así se descartan al arrancar.
- **Sin conexión.** Un móvil que lleva más de 40 s sin preguntar no ocupa asiento; la tele dice «Sin conexión: …» y se puede empezar sin esperarle. En cuanto vuelve, entra solo (si la partida ya empezó, en la siguiente).
- **Entre sesiones.** La mesa (`mc.hub.carry`) se guarda en la tele y dura dos meses desde la última vez que se vio cada móvil. Había un fallo: al cerrar una partida se borraba junto con las sesiones viejas, así que nunca sobrevivía a cerrar la app. Al arrancar con mesa guardada, la tele abre el servidor y los móviles vuelven con la sesión que conservan.
- **Pasar de mando a móviles y al revés (pausa).** «Jugar con los móviles»: cada móvil va a su asiento y, para los que no tienen uno suyo, la tele pregunta «¿En qué asiento juega Ana?». Si alguna persona queda sin móvil se avisa antes («necesitará su móvil»). «Jugar con el mando» hace el camino contrario y es la salida si la tele se queda esperando el código de alguien que no tiene móvil. Una partida va entera con mando o entera con móviles.
- **Asientos puestos a mano** en «¿Quién juega?» (`picked`): un móvil que llega ya no los borra; solo se van los que la tele propuso por defecto.
- **Tras probar la 1.34.0 en la tele (23-12).** Un asiento prestado a un móvil con otro nombre guarda el suyo (`was`) y lo recupera al volver al mando; el móvil sigue en la mesa con su propio nombre. «Móvil nuevo» o sentar a un móvil de la mesa en un asiento libre no quita a nadie que ya se veía (`keepSeats`). Un móvil sentado que se queda sin conexión mientras se prepara la partida deja el asiento libre y sale en «Sin conexión» (tarda unos 45 s en notarse); al volver se sienta solo.
- **Límites.** El móvil guarda su sesión por dirección de la tele: si la tele cambia de IP, hay que escanear otra vez y la tele lo trata como un móvil nuevo. Por eso la tele necesita IP reservada en el router.

Pruebas: `tests/mesa-fija.test.ts`.
