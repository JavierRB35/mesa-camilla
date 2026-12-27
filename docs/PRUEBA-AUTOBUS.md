# Prueba: conducir un autobús inclinando el móvil

Prueba pedida por Javi el 27-12-2026 para saber si el juego del autobús merece la pena. Hay un autobús, una carretera y un móvil. **No hay juego todavía**: ni pasajeros, ni obstáculos, ni puntos. Si no convence, se borra la rama y no queda nada.

## Leer la inclinación del móvil

Los navegadores solo la dan en páginas `https`. La tele sirve la suya por `http`, porque ninguna autoridad firma certificados para direcciones como `192.168.0.12`. Comprobado con Chrome 159: en `http://<dirección>` el aviso `deviceorientation` ni existe; en `https` con un certificado propio y el aviso aceptado, funciona.

| Salida | Qué le cuesta al jugador | Qué nos cuesta |
| --- | --- | --- |
| **Certificado propio de la tele** (elegida para la prueba) | Aceptar un aviso feo en cada móvil. Android: dos toques. iPhone: tres y un permiso. El navegador lo olvida pasado un tiempo y vuelve a salir | Nada fuera de la tele. Funciona sin Internet |
| Certificado válido con un dominio nuestro (`192-168-0-12.dominio`) | Nada | Un dominio y un servidor que renueve el certificado cada pocas semanas. Hace falta Internet, y hay routers que bloquean estos nombres. La clave va dentro de la app, así que la autoridad puede anularla |
| Página pública que hable con la tele por WebRTC | Nada, o un permiso | Una página en Internet y dos pestañas abiertas en el móvil. Frágil, sobre todo en iPhone |
| Opción oculta de Chrome (`chrome://flags`) | Tocar ajustes raros en cada móvil. En iPhone no existe | Nada |
| App propia para el móvil | Instalarla. En iPhone, pasar por la tienda | Otra app que mantener |
| **Volante y pedales en la pantalla** (siempre disponible) | Nada | Nada, pero no se inclina |

El QR abre la página normal, sin avisos. Desde ahí se elige: con los mandos en la pantalla se conduce ya; inclinando, la página explica primero el aviso que va a salir y qué tocar.

El certificado se crea en la tele la primera vez (`Certificado.java`), vale para su dirección y su clave no sale de ella.

## Cómo está hecho

- **Móvil** (`movil/volante.ts`): manda la posición del volante hasta 60 veces por segundo por una conexión que no se cierra. No usa WebSocket porque Safari no acepta bien los cifrados con un certificado propio.
- **Inclinación** (`src/autobus/inclinacion.ts`): se calcula desde «dónde está arriba», así que vale en los dos apaisados y aunque la página se gire sola. Al empezar se toma la postura de quien conduce como centro.
- **Tele** (`ServidorVolante.java`, `VolantePlugin.java`): puertos 8790 (`http`) y 8791 (`https`), distintos del 8787 de los juegos.
- **Dibujo** (`src/autobus/vista.ts`): WebGL sin texturas. Empieza a 1920 × 1080 y, si la tele no llega, baja a 1280 y a 960 de ancho. Al parar no dibuja nada.
- Sin tocar nada el autobús va de paseo (45 km/h): así no hay que sostener el móvil inclinado todo el rato.

La aplicación normal no cambia: todo esto solo entra al compilar con `MESA_PRUEBA=autobus`.

## Compilar

Sale una aplicación aparte, `app.mesacamilla.tv.autobus`, con el nombre «Prueba: autobus». Convive con La Mesa Camilla y no toca sus partidas.

```bash
export MESA_PRUEBA=autobus
npm ci && npm run build && npx cap sync android && (cd android && ./gradlew assembleRelease)
```

En GitHub, la rama `claude/prueba-autobus` la compila al lanzar el CI a mano y la deja sin firmar en `build-v<versión>-prueba-autobus`.

Para probar en el ordenador: `npm run dev` y abrir `http://localhost:5173/?autobus`.

## Probar en la tele

1. Abrir «Prueba: autobus» en la tele y escanear el QR con el móvil, en el mismo wifi.
2. Tocar «Conducir inclinando el móvil», leer lo que va a pasar y aceptar el aviso.
3. Sujetar el móvil tumbado y tocar la pantalla. Girar como un volante; adelante acelera, atrás frena.
4. A los dos minutos, tocar «Parar». La tele enseña las medidas (también salen por `adb logcat` con la palabra `AUTOBUS`).
5. Repetir con «Volante y pedales en la pantalla» para comparar.

Qué se espera para seguir adelante: 50 fotogramas por segundo o más, retraso del móvil por debajo de 60 ms y menos de 120 en los peores momentos. Y lo que no mide la tele: si apetece dar otra vuelta.

Al terminar: `adb uninstall app.mesacamilla.tv.autobus`.

## Sin comprobar

- La fluidez en la Xiaomi y el retraso con el wifi de casa.
- Un móvil de verdad. En iPhone, además, que Safari acepte el certificado y dé el permiso.
- Cuánto tarda cada navegador en volver a enseñar el aviso.
