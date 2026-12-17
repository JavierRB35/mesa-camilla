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

## Cada juego con el móvil (versión 1.3.0)

Se activa con «Cada uno con su móvil» al preparar la partida. El Mentiroso es siempre con móvil y solo para personas.

| Juego | Qué hace el móvil |
|---|---|
| Bingo | Cartones propios; se tacha libre y se canta línea o bingo. |
| Dominó | Fichas privadas. Se toca una ficha y, si encaja por los dos lados, se elige la punta **Roja** o **Azul** (mismos colores y nombres que en la tele). En horizontal, dos columnas. |
| La Oca | Es el cubilete: botón para tirar. Por HTTP el navegador no deja leer el movimiento, así que no se agita. |
| Cuatro / tres en raya | Se toca la columna o la casilla. |
| Parchís | Tirar el dado y elegir la ficha de una lista con lo que hará cada movimiento. |
| Damas | Tablero girado hacia el jugador; ficha y destino; las capturas obligatorias se marcan. |
| El Mentiroso | Cubilete privado. Para anunciar: se dice en voz alta, se marca en el móvil con el selector, la tele lo enseña y quien lo dijo confirma o corrige. Quien recibe ve ¡Mentiroso!, Mirar y aceptar o Pasar a ciegas. |
| Sopa de letras | Todos a la vez, cada uno con la misma sopa en su móvil; se marca arrastrando el dedo (o tocando primera y última letra). Quien la encuentra antes se la lleva. En vertical la sopa se gira para que las letras se vean más grandes. |

Los juegos de turnos comparten `src/remote/phones.ts` (`PhoneTable`): asegura que cada asiento con persona tiene móvil, pausa si alguien se cae y deja cambiar de asiento.
