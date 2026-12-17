# Dominó · Atriles privados por QR en la red de casa

**Propuesta para la segunda fase de La Mesa Camilla.** Documento de implementación sobre la rama de desarrollo de la PR 2. El modo aún no está disponible. Este cambio de documentación deja intactos el juego, los permisos y la red.

## 1. Qué verá la familia

Cuatro personas sentadas frente a la misma tele ven la cadena del dominó y el marcador. Carmen tiene sus siete fichas en el móvil. Antonio, su compañero, solo ve las suyas. Nadie necesita apartar la vista. Cuando Carmen coloca el 3–6, esa ficha pasa al centro de la tele y todos oyen el golpe. La siguiente persona recibe el turno.

- **La tele organiza la mesa.** Aloja la página, reparte, valida jugadas, mueve las fichas y guarda. El mando sigue controlando el inicio, las invitaciones, la pausa y el final.
- **El móvil es el atril.** Cámara para leer el QR y navegador para jugar. Sin instalar aplicación, crear cuentas ni introducir contraseñas. Cada persona pone su nombre desde el móvil.
- **La red es local.** No hace falta Internet, un dominio, un servidor externo ni una suscripción. La Xiaomi y los móviles necesitan poder comunicarse en la misma red. La tele puede estar por cable y los móviles por wifi. La wifi de invitados puede aislarlos aunque el nombre de la red coincida.
- **Una persona, un navegador privado.** Cada participante humano necesita un móvil o tableta para mantener separadas las manos. Las máquinas no ocupan dispositivos. Quien prefiera jugar sin móviles conserva las opciones actuales.

**Límite de privacidad.** El prototipo HTTP se dirige a una red doméstica de confianza. Separa las manos en las interfaces y en las respuestas del servidor. HTTP transmite los datos en claro y no protege frente a alguien que inspeccione o altere el tráfico. Esta información queda en la documentación técnica. En la red doméstica, el juego pasará directamente a la vinculación sin avisos sobre cifrado ni pantallas de aceptación en la tele o el móvil. Se mantienen la confirmación del asiento y los permisos propios del sistema y del navegador. Para redes públicas o adversarias habría que resolver además el transporte cifrado y la confianza del navegador. Evitar pedir que se ignoren avisos de certificados o se desactiven protecciones.

## 2. Entrega mínima y orden de trabajo

| Paso | Entrega que se puede probar | Criterio para avanzar |
| --- | --- | --- |
| A · Viabilidad | Android sirve una página local de prueba y dibuja su QR en la tele. Sin datos del juego | Un Android y un iPhone la abren con la salida a Internet del router desconectada |
| B · Dos atriles | Dos invitaciones independientes, confirmación por el mando, manos de ejemplo y reconexión | Ningún móvil recibe la otra mano. Revocar un asiento invalida su acceso anterior |
| C · Una mano real | Individual para dos personas, pozo, extremos, pase y cierre | El resultado coincide con las reglas locales usando la misma semilla y secuencia |
| D · La partida completa | Cuatro personas por parejas, máquinas opcionales, siguientes manos, diploma y reanudación | Funciona una partida de principio a fin sin mostrar fichas privadas en la tele |
| E · Ampliación | Doble nueve, hasta seis teléfonos y más pruebas de red | La caja supera las pruebas de rendimiento y desconexión del apartado 10 |

Hacer primero la prueba A en la Xiaomi real. Un simulador no permite saber si la cámara acepta el enlace local, si el sistema pregunta por permisos de red o si el router aísla los clientes. Si la página no abre, conservar el modo tradicional y resolver la conectividad antes de diseñar todas las pantallas.

## 3. Recorrido de las pantallas

### Televisión

1. En Dominó, ofrecer **«Cada uno con su móvil»** como opción explícita para la partida. Mantener el modo sin móviles como predeterminado. Configurar participantes y reglas antes de vincular los dispositivos. Para una sola persona, recomendar jugar contra la máquina.
2. Mostrar «Conecta el móvil a la wifi de casa» y la lista de asientos con nombre, color, forma y estado textual. Los estados son «Por conectar», «Esperando confirmación», «Listo», «Sin conexión» y «Máquina».
3. Enfocar el primer asiento humano pendiente. Mostrar **un QR por vez**, asociado únicamente a ese asiento, y un botón «Generar otro». Vincular primero al jugador 1 y, cuando se confirme su asiento, pasar al siguiente nombre. No repartir todavía.
4. Al recibir una solicitud, sustituir el QR por «¿Ves el mismo número en el móvil del jugador 1?» y cuatro cifras grandes que ambos comparan. Confirmar con OK sobre «Vincular» o elegir «Rechazar». Enfocar primero la opción reversible. Las cifras sirven para comparar, no otorgan acceso.
5. Con todas las personas vinculadas y sus nombres confirmados, ofrecer «Repartir». Mostrar cadena, últimos movimientos públicos, turno, extremos, puntos, número de fichas de cada asiento y cantidad del pozo. El espacio de la mano inferior puede indicar «Carmen está eligiendo en su móvil».
6. Atrás abre la pausa. Ofrecer «Seguir», «Reconectar a alguien», «Cambiar por máquina», «Guardar y salir» y «Abandonar». Los dos últimos respetan el flujo habitual. Al final se conserva el diploma.

**Presentación del QR.** En el lienzo de 1920 × 1080 comenzar con un cuadrado de unos 600 px, negro sobre blanco, margen blanco mínimo de cuatro módulos y módulos de tamaño entero. Evitar reflejos, logos, transparencias, bordes redondeados dentro del código y animaciones. Generar el QR localmente al abrir o renovar una invitación. Retirarlo al solicitar el asiento. Medir a uno y tres metros con dos cámaras distintas. Mantener los textos fuera del margen blanco y dentro de la zona segura del 5 %.

### Teléfono

**Nombre en el móvil para todos los juegos QR.** Antes de vincular, identificar el asiento por «Jugador 1», color y símbolo. Después de confirmar las cuatro cifras con el mando, preguntar en ese móvil «¿Cómo te llamas?». Cada persona escribe su nombre o apodo y pulsa «Listo». Ofrecer «Usar Jugador 1» como alternativa accesible. Mostrar el nombre confirmado en TV, turnos y resultados. Nunca pedir texto en la tele. Esta excepción al criterio general de no escribir se limita a la identificación desde el teléfono.

Propuesta de contrato: `POST /v1/name` con sesión aprobada, nombre y commandId. La sesión identifica el asiento. Solo en preparación y antes del reparto. Normalizar NFC, recortar, compactar espacios, conservar tildes y ñ, rechazar controles, texto vacío o más de 16 grafemas con ayuda local. Mostrar como texto literal. Resolver repetidos con distintivo de asiento visible también en voz. No usar el nombre como clave ni como autorización. Guardarlo solo con la mesa, restaurarlo al reconectar y evitar registros con nombres. Probar dos «José», «María José», el teclado abierto en vertical y una reconexión.

| Estado | Qué muestra | Acción principal |
| --- | --- | --- |
| Petición | Número y símbolo del asiento, cuatro cifras | «Comprueba el número en la tele» |
| Espera | Nombre, extremos, turno actual y fichas propias | Estudiar la mano. Ninguna jugada habilitada |
| Turno | «Te toca», extremos grandes y fichas válidas distinguibles por contorno | Tocar una ficha para seleccionarla |
| Selección | Ficha levantada y lado compatible | «Poner a la izquierda · 3» o «Poner a la derecha · 6». Si encaja por ambos lados, ofrecer los dos. Permitir cancelar |
| Sin jugada | Explicación breve | «Robar del pozo» o «Paso», según la única acción legal |
| Envío | «Colocando…» y controles temporalmente bloqueados | Esperar confirmación. El móvil no retira la ficha por su cuenta |
| Pausa o desconexión | «La mesa está en pausa» o «Recuperando tu asiento» | Mantener bloqueado el envío. Ocultar las caras mientras se recupera el estado |
| Fin de mano | Resultado y puntos del equipo, sin manos de otros jugadores | Esperar la siguiente mano que ordena la tele |

Diseñar primero en vertical a 360 × 640 CSS. Siete fichas en dos filas de cuatro y tres. Reservar 56 × 100 CSS o más por ficha y 56 CSS de alto para los botones. Para diez fichas o robos sucesivos, usar más filas con desplazamiento y mantener visibles los extremos y la acción. Probar también en horizontal, con aumento de texto, VoiceOver y TalkBack. Etiquetas como «Tres y seis, se puede jugar» y «Extremo izquierdo, tres». Mantener el zoom del navegador. No exigir arrastrar, gestos rápidos ni teclado.

## 4. Arquitectura y puntos del repositorio

```text
Navegadores de 2 a 6 personas
        │ HTTP local al mismo origen, recursos y mensajes por asiento
        ▼
Xiaomi · plugin nativo de Capacitor
        │ valida sesión y traduce credenciales a un asiento
        ▼
Controlador de partida TypeScript en la WebView
        │ valida turno y jugada, aplica reglas, guarda y emite vistas separadas
        ├── pantalla pública de la tele
        └── una vista privada distinta por asiento, enviada a través del plugin
```

| Archivo existente o propuesto | Responsabilidad |
| --- | --- |
| `android/app/src/main/java/app/mesacamilla/tv/MainActivity.java` | Registrar el nuevo `MesaLocalPlugin` siguiendo el patrón de `VozPlugin` y `ApkUpdaterPlugin` |
| `android/app/src/main/java/app/mesacamilla/tv/MesaLocalPlugin.java` y `MesaLocalServer.java` propuestos | Abrir y cerrar el servidor, servir una lista cerrada de recursos, emitir invitaciones, resolver sesiones y limitar conexiones. Trabajo de red fuera del hilo de interfaz |
| `android/app/build.gradle` y `android/variables.gradle` | Revisar compatibilidad de las dependencias con Android 11, mínimo 26, objetivo 35 y compilación 37 en esta revisión. Evaluar ZXing Core para crear el QR y una biblioteca HTTP mantenida compatible con Android. Fijar versiones y revisar licencias y tamaño |
| `android/app/src/main/AndroidManifest.xml` | Ya declara `INTERNET`, necesario para los sockets incluso sin salida a Internet. Para consultar la red con `ConnectivityManager` declarar `ACCESS_NETWORK_STATE`. Revisar los permisos de red local al subir SDK. La tele no necesita cámara |
| `src/core/mesaLocal.ts` propuesto | Contrato TypeScript del plugin, manejo de oyentes, parada y errores. La WebView llama al puente de Capacitor, sin cargar por HTTP la aplicación de la tele |
| `src/screens/setup.ts`, `src/games/meta.ts` | Elegir el modo, validar asientos y abrir la sala de vinculación. Los guardados antiguos sin el nuevo indicador conservan su comportamiento |
| `src/games/domino/rules.ts` y `ai.ts` | Mantener una sola implementación de reparto, jugadas legales, robos, cierre, puntos y decisiones de máquina |
| `src/games/domino/mesaLocal.ts` propuesto | Cola de órdenes, revisión, vistas públicas y privadas y pruebas puras. Separar el estado de conexión de `MState` |
| `src/games/domino/index.ts`, `src/games/base.ts` y `src/screens/pause.ts` | Adaptar `resume`, `doMove`, cambios de asiento, pausa y destrucción de la vista. Evitar que una mano privada pase al DOM de la tele |
| `src/main.ts` y `src/core/save.ts` | Tratar cambios de actividad y guardado. Persistir la partida y la modalidad, nunca claves de acceso ni invitaciones |
| `atril/` propuesto | HTML, CSS, JS y recursos locales mínimos. Compilar por separado a un directorio de recursos de Android, por ejemplo `assets/atril/`. Comprobar que la APK contiene los archivos incluso tras sincronizar Capacitor |

**Aislamiento.** Servir únicamente el pequeño cliente del atril y las rutas del protocolo. No exponer el directorio web de Capacitor, el almacenamiento, los archivos de la app, las herramientas de depuración ni el objeto `window.__mesa`. Los móviles no necesitan ni las reglas ni la lista completa de fichas. Para desarrollar en escritorio, inyectar un transporte simulado en el controlador.

## 5. Arranque de la red local y vinculación

- Al entrar en esta modalidad, obtener una dirección IPv4 de la interfaz wifi o Ethernet elegida. Enlazar el servidor a esa dirección y a un puerto libre del sistema. No exigir que Android marque la conexión como validada para Internet. Si hay varias redes o una VPN, comprobar explícitamente cuál es accesible desde casa. Limitar la primera entrega a IPv4 y avisar si no está disponible.
- El QR contiene una URL local como `http://192.168.1.40:41827/#invitacion=...`. La dirección es ilustrativa. El host y puerto son los que devuelve la caja en esa sesión. No publicar puertos en el router. No depender de DNS, servicios de QR, descubrimiento multicast, CDN, fuentes externas o un servidor de desarrollo.
- El plugin genera una invitación aleatoria de al menos 128 bits con `SecureRandom`, de un uso, para una mesa y asiento concretos. Caducidad inicial propuesta de 120 segundos. Mostrar la opción de renovar sin un contador que se repinte constantemente.
- El navegador lee la invitación del fragmento, la retira de la barra y del historial actual con `history.replaceState` y la manda en el cuerpo de una petición. Reservar el asiento de forma atómica. Un segundo escaneo no puede apropiarse de la primera solicitud. Si se rechaza o caduca, generar otra invitación.
- Entregar una credencial **pendiente** con acceso exclusivo a consultar la decisión. Al confirmar desde la tele, habilitar una sesión nueva de alta entropía asociada a un único asiento. Invalidar la credencial pendiente tras el canje. No usar las cifras de comparación, el nombre o la IP como contraseña.
- Guardar la sesión en memoria o en `sessionStorage` de la pestaña para sobrevivir a una recarga. Asumir que el navegador puede perderla. No guardarla en la URL, en registros o en las partidas. Renovar la sesión al cambiar de móvil, limitarla a una conexión activa por asiento y revocarla al cerrar la mesa.
- La página y la API salen del mismo origen local. Usar peticiones relativas. Validar host y origen, denegar orígenes ajenos y evitar CORS abierto. Para datos privados usar `Cache-Control: no-store`, `Referrer-Policy: no-referrer` y una política de contenido restringida al mismo origen. Mostrar nombres mediante texto seguro. No depender de funciones del navegador exclusivas de HTTPS.

## 6. Contrato mínimo entre las tres piezas

### Puente de Capacitor

La tele invoca `start()` para obtener el origen local, `invite(seat)` para el QR, `decide(requestId, approve)`, `revoke(seat)`, `publish(publicView, privateViews)` y `stop()`. El plugin emite `joinRequested`, `command`, `connectionChanged` y `networkChanged`. Entregar al controlador la identidad resuelta por el plugin y un identificador de petición para responder. Nunca aceptar del navegador un asiento declarado como prueba de identidad.

Mantener en el plugin únicamente la última vista pública y una copia ya filtrada por asiento. Al publicar una revisión, sustituir el conjunto completo de forma atómica. No mezclar el tablero de una revisión con la mano de otra. No cruzar el puente por cada fotograma ni por cada consulta sin cambios.

### Rutas propuestas para la primera versión

Empezar con HTTP local y espera larga de cambios. Evita otro servicio y permite probar con navegadores corrientes. El servidor debe poder atender órdenes aunque seis peticiones estén esperando. Si se usa un servidor bloqueante, reservar capacidad independiente para órdenes y desconexiones. Evaluar WebSocket únicamente si la medición aconseja cambiar el transporte.

| Ruta | Petición y respuesta |
| --- | --- |
| `GET /` y recursos permitidos | Página vacía de datos privados. El cliente no recibe fichas antes de confirmar el asiento |
| `POST /v1/join` | Invitación en el cuerpo. Devuelve identificador de solicitud, credencial pendiente, cifras de comparación y nombre del asiento |
| `POST /v1/claim` | Credencial pendiente. La respuesta 202 indica espera, 200 entrega la sesión tras la confirmación y 410 exige un QR nuevo |
| `GET /v1/view` | Con sesión activa, devuelve una vista completa filtrada. Sirve para entrar, recargar o recuperarse de una revisión antigua |
| `GET /v1/view?after=17` | Si ya existe una revisión posterior, devolverla. Si no, esperar hasta 20 s y responder 204 sin cambios. Mantener una sola espera pendiente por móvil |
| `POST /v1/move` | Sesión activa, revisión, identificador único de orden y una jugada. Devuelve la revisión aceptada o un error con acción recuperable |
| `POST /v1/leave` | Revocar la sesión propia y dejar el asiento pendiente. No eliminar la partida |

Enviar las credenciales en la cabecera `Authorization`. Aceptar solo las rutas, métodos y tipos de contenido definidos. Limitar tamaño, tiempo y frecuencia de peticiones. El navegador no solicita la mano de un asiento concreto. El servidor la elige siempre a partir de la sesión.

### Dos vistas y una orden

Ejemplo ilustrativo de información pública en una partida individual. Los índices empiezan en cero. Las fichas públicas están orientadas de izquierda a derecha.

```json
{
  "revision": 17,
  "phase": "play",
  "turn": 0,
  "ends": [3, 6],
  "line": [{"a": 3, "b": 6, "by": 1}],
  "counts": [7, 6],
  "poolCount": 14,
  "scores": [0, 0],
  "paused": false
}
```

La vista de Carmen puede añadir este bloque. En `rules.ts`, la ficha 13 representa el uno y tres, y la ficha 0 es el doble blanco. En este ejemplo solo encaja el 1–3 por la izquierda.

```json
{
  "me": 0,
  "hand": [0, 1, 2, 4, 5, 11, 13],
  "legal": [{"t": "play", "tile": 13, "end": "L"}]
}
```

Al confirmar, el móvil envía únicamente la intención de jugar.

```json
{
  "revision": 17,
  "commandId": "27",
  "move": {"t": "play", "tile": 13, "end": "L"}
}
```

Para robar o pasar, `move` vale `{"t":"draw"}` o `{"t":"pass"}`. El identificador de orden puede ser un contador por sesión que sobrevive a la recarga de la pestaña. Guardar la orden pendiente hasta confirmar su resultado. Si se pierde la sesión, pedir una vista nueva antes de volver a actuar.

**Privacidad por construcción.** Crear objetos nuevos mediante una lista explícita de campos. La vista pública puede incluir además nombres, identidades, equipos, meta y resultado de la mano. Incluir en la privada solo una copia de `hands[seat]` y las opciones de ese jugador. Enviar `legal: []` si no es su turno, falta alguien, hay pausa o está resolviéndose otra acción. No enviar `MState`, `SavedTable`, otras manos, contenidos del pozo, semilla, historial de deshacer, perfiles ni recursos de depuración. Ocultar campos con CSS dejaría accesibles sus datos.

## 7. Una sola autoridad para cada jugada

En `src/games/domino/rules.ts`, `legalMoves` calcula las acciones disponibles y `apply` aplica una acción. **No llamar a `apply` con el cuerpo recibido directamente.** El flujo propuesto es el siguiente.

1. El plugin comprueba la sesión y entrega una orden tipada al controlador de esa mesa. Rechazar tipos inesperados, valores fuera de rango y campos no permitidos. Admitir la ficha 0 y los extremos con cero.
2. En una cola serializada, comprobar si ya se aceptó ese `commandId` en la sesión. Si el contenido coincide, devolver el mismo acuse aunque el turno haya avanzado. Si se reutiliza el identificador con una jugada diferente, rechazarlo. Mantener una memoria acotada de acuses.
3. Verificar mesa y sesión vigentes, revisión actual, fase `play`, asiento humano en turno, ausencia de pausa y de otra resolución pendiente. Ante una revisión antigua devolver 409 y consultar la vista actual.
4. Encontrar una acción exactamente equivalente dentro de `legalMoves(state)`. En una ficha deben coincidir tipo, valor y extremo. Para robar o pasar debe coincidir el tipo con la acción legal del momento. Usar la acción canónica encontrada. Si no existe, devolver 422 sin avanzar.
5. Aplicar una vez. Guardar el resultado con el mecanismo local, registrar el acuse, avanzar la revisión y publicar las vistas nuevas. La animación consume el cambio ya decidido. Separar el cálculo y la confirmación del efecto visual actual de `DominoView.doMove` para que una desconexión a mitad del recorrido no duplique la acción.
6. Si el turno sigue siendo del mismo jugador tras robar, su móvil recibe la nueva ficha. Los demás solo observan el recuento y la disminución del pozo. Si la máquina debe jugar, programar su decisión una sola vez. Al terminar la mano, una única orden de la tele llama a `nextHand`.

Avanzar la revisión también cuando cambie la capacidad de jugar, por ejemplo al pausar, reanudar, reconectar, cambiar de asiento o dejar de estar ocupado. **El número de turno por sí solo no basta** porque un robo puede conservar el turno. Una orden repetida o atrasada no debe poder alterar el estado dos veces.

| Respuesta | Acción del móvil |
| --- | --- |
| 401 o 410 | Ocultar mano y pedir al anfitrión otro QR |
| 403 | Mantener bloqueado el envío. El asiento no está autorizado para esa acción |
| 409 | Descartar la previsualización, volver a leer la vista y mostrar el turno actual |
| 422 | Mostrar «Esa ficha ya no se puede poner» y refrescar las opciones |
| 429 o fallo de transporte | Espaciar reintentos. Para una orden de resultado incierto, conservar el identificador original |

## 8. Evitar filtraciones en la televisión

Comprobar el flujo completo, incluidos los caminos de error. Al activar los atriles, `DominoView.resume` debe pasar a la espera remota antes de la rama local que llama a `showHand`, `previewTile` o permite elegir el extremo. El mando no selecciona fichas privadas. La pantalla solo presenta la jugada confirmada.

- Eliminar del DOM público las caras de las manos, ayudas estratégicas, previsualizaciones, textos accesibles y controles de robar o pasar antes de la decisión. No leer por voz las fichas del jugador ni la ficha recién robada.
- La miniatura de «Seguir jugando» muestra la cadena pública. Evitar manos en el resumen, ayudas de pausa, telemetría y registros. La copia local completa sigue siendo necesaria para reanudar y debe permanecer en la caja.
- Desactivar Deshacer en la primera versión remota y explicarlo al configurar la partida. Una persona podría haber visto ya una ficha robada. Cancelar antes de confirmar sí es seguro.
- Si se pasa a una máquina, invalidar primero la sesión y sus órdenes pendientes. Si se vuelve a una persona, exigir nueva vinculación. Revisar los temporizadores anteriores para que una máquina no juegue por el nuevo titular.

## 9. Pausas, desconexiones y final

| Incidencia | Conducta propuesta |
| --- | --- |
| Móvil bloqueado o pestaña en segundo plano | Ocultar la mano al recibir `visibilitychange`. Al volver, consultar la vista completa antes de permitir acciones. No confiar en que el navegador mantenga el proceso activo |
| Pérdida temporal de wifi | Mostrar «Reconectando». Reintentar tras 1, 2, 4 y hasta 10 s con pequeña variación. Tras una espera sin contacto, dejar en pausa la mesa y conservar las fichas |
| Recarga o cambio de móvil | Reutilizar la sesión válida de la pestaña. Si se perdió, generar otra invitación desde la tele solo para ese asiento y revocar la anterior. Conservar la mano existente |
| Se pierde la respuesta de una jugada | Solicitar la vista y recuperar el acuse con el mismo identificador. No repetir el robo ni volver a animar la ficha |
| La tele entra en segundo plano | Pausar, guardar y cerrar el servidor y los oyentes si deja de estar activa. Al volver, revisar la red y solicitar una vinculación nueva si se cerró la sesión |
| Cambia la IP, se reinicia la caja o se restaura un guardado | Iniciar una sesión de red distinta, invalidar invitaciones anteriores y volver a vincular sin repartir de nuevo. Restaurar el último estado confirmado |
| Una persona se marcha | Ofrecer reconectar, sustituir por máquina con confirmación o guardar. Nunca revelar automáticamente la mano en la tele |
| Fin de partida o salida | Cerrar las esperas, mostrar el final, limpiar manos y credenciales, detener el servidor y liberar el puerto. Descartar eventos tardíos dirigidos a la vista anterior |

Si la cámara no abre el QR, mostrar «Comprueba que estás en la wifi de casa y que no es la de invitados». Permitir renovar el código, comprobar el permiso de red local del navegador cuando corresponda y volver a la preparación. El modo sin móviles siempre debe quedar disponible. La comprobación de actualizaciones que ya hace la aplicación es independiente de la partida. Su fallo no debe bloquear el servidor ni el inicio.

## 10. Pruebas que deben acompañar a la implementación

### Automatizadas

- [ ] Probar la proyección pública y cada proyección privada con manos distintas. Comprobar las listas exactas de campos y que cada cliente recibe únicamente su mano. Repetir al robar y al reanudar.
- [ ] Cubrir invitación caducada, dos escaneos simultáneos, rechazo, revocación, reconexión y cierre. Una credencial pendiente nunca debe poder leer una mano.
- [ ] Verificar extremo equivocado, ficha ajena, ficha inexistente, doble blanco, extremos iguales, paso improcedente y jugada fuera de turno. Estado y puntuación permanecen iguales tras un rechazo.
- [ ] Probar repetición del mismo mensaje, dos móviles enviando a la vez, doble toque con identificadores distintos, robo repetido y revisión antigua después de una pausa.
- [ ] Reproducir con semillas fijas una partida local y la misma partida remota. Comparar cadena, mano de cada uno, pozo, turno y puntos en cada paso.
- [ ] Comprobar con dos contextos de navegador independientes y un tercero sin vincular qué datos recorren la red. Inspeccionar también DOM, etiquetas accesibles, voz, historial y registros.
- [ ] Ejecutar `npm test`, `npm run build` y el proceso Android del proyecto. Verificar que la APK contiene los recursos del atril y que ninguno se descarga de Internet.

### Prueba de salón en la Xiaomi MiTV-AFKR0

1. Arrancar sin salida a Internet desde antes de abrir la aplicación. Mantener el router encendido y desactivar los datos móviles durante la prueba. Usar al menos un iPhone con Safari y un Android con Chrome. Anotar versiones y avisos reales.
2. Vincular dos personas, luego cuatro y finalmente seis en doble nueve. Repetir con la tele por Ethernet. Comprobar que un móvil sin confirmar solo ve la espera y que la tele nunca revela la mano.
3. Bloquear un móvil, cerrar una pestaña, cambiar de dispositivo, pausar al robar, desconectar la wifi, volver a abrir la app y reanudar una partida guardada. Verificar que quedan las mismas fichas y no hay acciones duplicadas.
4. Medir con `adb shell dumpsys gfxinfo app.mesacamilla.tv framestats` siguiendo la especificación del proyecto. En reposo buscar menos de 50 fotogramas en 10 s y en movimiento al menos 55 fps sin huecos de más de 100 ms. Medir la respuesta de red aparte del tiempo de animación. Como objetivo inicial, comprobar un acuse en menos de 250 ms en el percentil 95 de una red doméstica estable.
5. Comparar memoria y conexiones con 0, 2, 4 y 6 móviles. Repetir diez aperturas y cierres. En la Xiaomi de 2 GB y Mali-G31 evitar vídeo, capturas del tablero, animaciones permanentes, sondeos rápidos y transferencias del estado entero en cada fotograma.
6. Cerrar la mesa. Confirmar que el enlace anterior ya no permite unirse, el puerto se ha liberado y una partida tradicional sigue funcionando sin red.

**Condición para publicar.** Reservar el modo tras una opción de desarrollo hasta superar la prueba sin Internet, el aislamiento de manos, la recuperación de sesión y las mediciones físicas. Registrar en la PR de implementación modelos, versiones, número de clientes, resultado de cada prueba y limitaciones observadas. Esta guía describe el plan y no aporta mediciones de un servidor implementado.
