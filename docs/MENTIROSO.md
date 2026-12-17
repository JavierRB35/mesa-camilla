# El Mentiroso · Reglamento familiar y guía de producción

**Estado** — Diseño para desarrollo. El juego usa un único cubilete compartido, cinco dados de póquer y un móvil privado por persona. La televisión hace de mesa y árbitro. El interés está en observar qué dados se muestran, recordar los que se vuelven a ocultar y decidir a quién creer.

**Orden de trabajo** — Seguir [la hoja de ruta de Javi](https://github.com/JavierRB35/mesa-camilla/issues/10). Validar primero el bingo QR con él en la Xiaomi. Mantener el alcance de los seis juegos. Planificar El Mentiroso como séptimo juego sobre esa conexión, sin convertirlo en condición para probar el bingo. Esta guía no habilita puertos ni cambia la APK.

[Maqueta audiovisual de referencia](./Mentiroso.html) · Descargar el archivo y abrirlo en un navegador moderno. Las cinco escenas son instantáneas de la mesa y del móvil. Las escenas 3 y 4 son alternativas desde la 2. La maqueta se abre con las instrucciones. Las escenas ilustran la fase previa y posterior al pase. El simulador inferior deja elegir las 117 declaraciones de apertura, corregir, confirmar y probar una acusación. Es independiente de las escenas superiores. En una ronda ya empezada solo se ofrecen anuncios superiores al último. Usar los botones inferiores para escuchar los efectos. Es una lámina de trabajo con datos ficticios y audio sintético, sin comunicación entre dispositivos. No enviar este HTML al móvil real porque contiene la mano completa.

**Lectura rápida** — La primera parte define qué puede hacer cada persona. La segunda especifica interacción, implementación y privacidad. La tercera describe arte, sonido, mediciones y condiciones de entrega. Las decisiones propuestas están identificadas para que nadie las confunda con reglas confirmadas por Javi.

## Propuesta prioritaria para Javi · registrar solo al dudar

**Esta es la primera interacción que se debe prototipar.** Es una propuesta, aún por elegir con Javi. Las otras opciones de arbitraje descritas después permiten comparar alternativas. No implementar tres modalidades a la vez.

- Se anuncia de viva voz y se pulsa «Pasar». El receptor elige «Me lo creo», «¡Mentiroso!» o «Pasar a ciegas». Si acepta o pasa a ciegas, cero toques de registro. Cada persona controla que se supere lo dicho. No hay reconocimiento de voz.
- Solo al acusar, la Xiaomi congela los cinco dados, bloquea la mirada y pide a **quien hizo la declaración** que indique lo que dijo. La persona acusada aún podría modificar su relato, así que el receptor debe confirmar la frase antes de mostrar los dados. No enviar de nuevo la mano al declarante. Mantener el reto bloqueado hasta resolverlo.
- Comprimir las 117 combinaciones en **seis familias**: Pareja, Doble pareja, Trío, Full, Póquer y Repóquer. Al tocar Full se elige valor del trío y valor de la pareja. Deducir automáticamente mayor o menor. Para doble pareja ordenar internamente las dos caras, independientemente de cuál se toque primero. Dar dos filas de caras grandes 9, 10, J, Q, K, A en una rejilla 3 × 2 por paso. Titular cada paso «¿De qué valor?», «¿Qué apoyo?» o «¿Qué pareja?». Mostrar una migaja editable con la elección anterior. Evitar listas largas. Solo dos o tres elecciones para describir la jugada, más la confirmación de lo oído.
- Ejemplos: Pareja → K. Trío → K → J. Full → 10 → 9 produce full mayor. Full → K → A produce full menor. Póquer → Q → A. Repóquer → J. Al completar, publicar automáticamente la frase provisional en la TV. El receptor pulsa «Eso dijo · destapar» o «Corregir». Si hay discrepancia, repetir la selección sin levantar el cubilete. El anfitrión puede pausar. No permitir cancelar la acusación para mirar.
- Con la frase aceptada, resolver coincidencia exacta y letra automáticamente. La excepción sigue siendo el anuncio de cinco ases, con botón de máximo y comprobación inmediata. En esta propuesta el selector permite todo el vocabulario, incluso jugadas imposibles. No existe registro de la declaración anterior con el que comprobar subidas. Nunca inventarlo.
- Para esta variante, reemplazar las órdenes de anuncio ordinario de 2.3 por pasar, retar, proponer la frase del reto, solicitar corrección y confirmar lo oído. Atar cada mensaje al ID de reto, versión y rol. Persistir las fases de reto y confirmación sin revelar. Probar desconexión del declarante, corrección, confirmación antigua, doble toque y veredicto único.
- La maqueta adjunta es un banco de prueba del selector. El flujo propuesto se distingue del registro previo en que el selector se abre después del reto. Mostrar antes de jugar «Quien recibe decide. Si hay reto, registrad lo dicho antes de destapar».

### Ejemplo de Javi · dos reyes a la vista y tres dados ocultos

Paco enseña K y K. Dice «Repóquer de reyes». Cuando haya que registrar esa frase basta tocar **Repóquer → K**. El selector crea la declaración K K K K K sin tocar los dados reales. No hay que arrastrar ni seleccionar dados del cubilete. Si Carmen acepta, recibe los dos reyes y los mismos tres ocultos. Si acusa, se confirma lo dicho antes de revelar. Con K K K bajo el cubilete pierde Carmen. Con K J 9 pierde Paco. También puede decir «Repóquer de damas» con dos K visibles. El selector admite **Repóquer → Q** y la familia puede descubrir el farol.

**Caso especial.** Si dice «Repóquer de ases», usar el botón de máximo al anunciar y resolver inmediatamente, incluso con dos reyes visibles. No cabe aceptarlo y seguir subiendo. La previsualización del selector es una representación del anuncio, nunca un editor de las caras reales.

## Alternativas de interfaz para comparar

**Opción sin registro · voz libre con arbitraje de la mesa.** Quien recibe pulsa «¡Mentiroso!» o «Me lo creo». No rellenar formularios en cada turno. Conservar «Pasar a ciegas» como tercera vía. El emisor dice en voz alta cualquier jugada y en su móvil pulsa «Pasar». El receptor decide antes de ver los dados. La Xiaomi sabe lo que salió y no conoce lo pronunciado.

| Momento | Acción humana | Respuesta de la Xiaomi |
| --- | --- | --- |
| Anunciar | Decirlo en voz alta y tocar «Pasar» | Congelar dados, cambiar el turno y mostrar «Paco ha pasado el cubilete». No inventar el anuncio |
| Aceptar | Carmen pulsa «Me lo creo» | Registrar la aceptación irreversible y enseñar solo a Carmen el interior. Puede conservar o tirar los cinco dentro |
| Pasar sin mirar | Carmen dice una jugada superior y pulsa «Pasar a ciegas» | Transferir los mismos dados sin mostrar las caras privadas |
| Acusar | Carmen pulsa «¡Mentiroso!» | Enseñar a todos las cinco caras y la jugada real calculada con apoyo, incluso si es «Sin combinación» |
| Resolver | La mesa compara lo oído con lo visto. El anfitrión elige con el mando «Era verdad · letra para Carmen» o «Era mentira · letra para Paco» | Mostrar a quién se asignará la letra y pedir OK antes de guardar. Sin selección automática, sin cobrar dos veces |
| Máximo | Quien lo anuncia pulsa «Repóquer de ases · destapar» en vez de pasar | Aquí sí se conoce la declaración. Comprobarla automáticamente y aplicar el punto 9 de la sección 1.3 |

En este modo la familia vigila que cada nueva declaración suba. Si alguien no oyó, pedir que se repita antes de aceptar. La TV nunca muestra como hechos declaraciones desconocidas. Si falla el sonido, mantener la indicación de turno. Omitir estadísticas de faroles aceptados. La máquina no puede valorar declaraciones orales, así que reservar esta modalidad para personas. Si hay discusión, dejar en pausa antes de cargar una letra.

**Alternativa de arbitraje automático, si Javi la prefiere.** El emisor registra el anuncio con botones y el receptor sigue decidiendo en persona. El resto de esta guía y la maqueta desarrollan esa opción con detalle. En voz libre sustituir las declaraciones digitales, el control automático de subida y la resolución automática ordinaria por la tabla anterior. Compartir todas las demás reglas. No construir dos versiones completas antes de probar cuál resulta cómoda.

Para voz libre, sustituir el paso 3 de la ayuda por «Di una jugada superior y pulsa Pasar. Puedes mentir». El selector inferior de la maqueta sirve para comparar el coste del registro. En el motor de voz libre añadir órdenes de pasar sin valores, declarar máximo y resolver por mando. Guardar una fase de veredicto pendiente tras revelar. No añadir la letra hasta confirmar la decisión. Al reanudar, recuperar esa fase sin alterar los dados. Probar ambos veredictos, doble OK y desconexión durante el veredicto.

## 1. Reglamento familiar

### 1.1 Cómo se explica en la mesa

> «Hay cinco dados para todos. Antes de mirar, decide si te crees lo que te han dicho. Si miras, aceptas. Puedes sacar dados, guardar los que te pasaron o volver a tirar cada uno una vez. Al pasar el cubilete, tienes que anunciar algo superior. Puedes mentir. Si te pillan, recibes una letra. Si decías exactamente la verdad, la recibe quien te acusó. Pierde quien complete MENTIROSO».

El valor de las caras aumenta en el orden **9, 10, J, Q, K, A**. Para leerlas en español usar nueve, diez, jota, dama, rey y as. No añadir comodines, escaleras, sumas de dados de varios jugadores ni apuestas monetarias.

### 1.2 Escala de declaraciones

| De menor a mayor | Qué se declara | Ejemplo real | Qué cuenta al comparar |
| --- | --- | --- | --- |
| Pareja | Valor repetido dos veces | K K A J 9 | K. Sin apoyo |
| Doble pareja | Dos parejas distintas | K K J J 9 | Primero K, luego J. Sin apoyo |
| Trío | Tres iguales y apoyo | K K K J 9 | K y la mayor de las otras dos, J |
| Full menor | Trío inferior a la pareja | J J J K K | Trío J, pareja K |
| Full mayor | Trío superior a la pareja | K K K J J | Trío K, pareja J |
| Póquer | Cuatro iguales y apoyo | Q Q Q Q A | Q y el quinto dado A |
| Repóquer | Cinco iguales | K K K K K | K |

**Coincidencia exacta.** Clasificar los cinco dados completos antes de comparar. Declarar una pareja de reyes teniendo dos parejas es mentira. Declarar trío de reyes con dama teniendo apoyo de as también lo es. Un full nunca vale como trío. Para pareja y doble pareja se ignoran los dados sueltos. El orden físico de los dados no importa.

**Todo full mayor supera a cualquier full menor, confirmado por Javi.** Como criterio de desempate propuesto dentro de una misma clase, comparar de forma lexicográfica familia, valor principal y segundo valor si existe. En doble pareja ordenar las caras de mayor a menor. En full se compara primero la clase menor/mayor, después el trío y luego la pareja. Así, trío de reyes con as supera al de reyes con dama. Un full mayor de dieces y nueves supera a un full menor de reyes y ases. Mostrar siempre los dos valores del full. Enseñar esta prioridad en la ayuda con ambos ejemplos.

**Javi admite los anuncios imposibles, incluso por definición.** La lista de opciones depende exclusivamente del último anuncio y del vocabulario de jugadas. Admitir incluso «repóquer de ases» con un rey visible. Nunca avisar de que es imposible, sugerir el mejor farol, cambiar el tono del botón según la verdad o completar el anuncio desde los dados. Evitar categorías incoherentes como un full con dos caras iguales. En tríos, aceptar como farol cualquier apoyo de cara distinta del trío, aun si matemáticamente no pudiera ser el mayor de los dos dados restantes.

### 1.3 Ronda y manipulación

1. **Apertura habitual confirmada por Javi.** La opción principal es «Tirar los cinco dentro». El jugador mira los cinco en privado y puede sacar a la vista ninguno, uno, dos, tres o cuatro, juntos o por etapas. Los dados que salen conservan exactamente su valor. Siempre queda al menos uno oculto. Se puede anunciar y pasar directamente con los cinco tapados. Ofrecer también «2 fuera · 3 dentro» y «Elegir reparto» con un mínimo de un dado bajo el cubilete. **Convención de inicio propuesta** para 2–6 personas: sortear la primera salida. Las siguientes corresponden a quien recibió la última letra. La tirada inicial gasta la posibilidad de tirar cada dado en ese turno. Ver el resultado propio está permitido. Si hay cinco caras distintas no existe combinación reconocida, de modo que tocará inventarla. El primer anuncio puede ser cualquiera de la escala.
2. **Recibir.** Mostrar en TV y móvil quién declaró, la frase exacta, las caras públicas y cuántos dados están tapados. Los dados bajo el cubilete siguen siendo los mismos que dejó la persona anterior. No tirarlos de nuevo al pasar.
3. **Acusar sin mirar.** «¡Mentiroso!» destapa públicamente los cinco originales y resuelve. La persona que acusa no puede manipularlos antes.
4. **Me lo creo.** El árbitro registra la aceptación de forma irreversible antes de enviar el primer valor oculto. Desaparece la posibilidad de acusar incluso si se retrocede, se bloquea el móvil o se cambia de teléfono. La mesa continúa mostrando exclusivamente lo público.
5. **Manipular.** Conservar cualquier dado. Sacar a la vista un dado oculto sin tirarlo. Volver a guardar un dado visible si el jugador actual aún no lo ha tirado. Cambiar visibilidad sin tirar conserva la cara y el derecho a tirar. Si se tira, elegir fuera o dentro antes de conocer el resultado. Una vez tirado no se vuelve a tirar en ese turno. Un dado tirado dentro se puede enseñar, pero después no se puede volver a ocultar sin infringir la regla. Un dado tirado fuera permanece visible. Se permiten tandas sucesivas con dados distintos. Mantener entre uno y cinco bajo el cubilete durante la preparación y al pasar. Si una selección deja cero dentro, conservar el estado y explicar «Deja al menos un dado dentro». La revelación final muestra todos.
   - **Renovar los cinco al recibir, confirmado por Javi.** Después de mirar y aceptar, el receptor puede descartar de hecho toda la tirada recibida, aunque el anterior le haya mentido. Ofrecer «Tirar los cinco dentro» siempre que los cinco sigan disponibles en el turno actual, independientemente de cuántos estaban a la vista. Esta acción mete los visibles en el cubilete y vuelve a tirar los cinco juntos una sola vez. No exige ocultarlos uno por uno. Se diferencia de «Guardar» porque genera cinco resultados nuevos, que por azar pueden repetir valores anteriores. El móvil activo los ve y la TV muestra «Cinco dentro». Después podrá sacar de cero a cuatro sin volver a tirar y pasar. Si ya tiró uno o más, ofrecer únicamente la tirada de los que aún estén disponibles. Mirar, mostrar o guardar dados heredados sin tirarlos no consume esa opción.
   - El motor atiende esta acción como `rollIn` de los cinco IDs en fase `accepted`. No llamar a `open`, no borrar la declaración anterior, no cambiar de ronda ni recuperar el derecho a acusar. Aplicar el cambio en una sola operación, sin exponer los nuevos valores al ocultar los antiguos. El resultado previo permanece aceptado aunque fuese mentira.
6. **Pasar tras mirar.** Puede pasar sin modificar los dados. Declarar algo estrictamente superior a lo recibido, sea verdad o mentira. Se compara contra lo anunciado, nunca contra el resultado real.
7. **Pasar a ciegas.** Sin consultar ni tocar los dados, abrir el selector de declaración y aumentar la anterior. Al confirmar, pasar exactamente las mismas caras y posiciones públicas. Cancelar el borrador devuelve a la decisión inicial sin mostrar información. Nadie obtiene por accidente una previsualización del interior.
8. **Cambio de jugador.** El nuevo asiento recibe el derecho a tirar cada dado una vez. Mantener las caras y la visibilidad. Revocar el acceso privado al anterior. Limpiar selección, borradores y vistas prerenderizadas del móvil saliente.
9. **Repóquer de ases.** Al confirmar el máximo no hay turno de respuesta. Destapar siempre. Si los cinco son ases, pierde el siguiente en el orden de juego. En caso contrario pierde quien lo anunció. No mostrar un botón de acusación inútil.

### 1.4 Resultado y marcador

| Situación | Recibe la letra |
| --- | --- |
| Acusación y coincidencia exacta | Quien acusó |
| Acusación y cualquier discrepancia, incluido el apoyo | Quien declaró |
| Repóquer máximo auténtico | Siguiente asiento |
| Repóquer máximo falso | Quien declaró |

Incrementar solo un contador por ronda. Dibujar los estados **M → ME → MEN → MENT → MENTI → MENTIR → MENTIRO → MENTIROS → MENTIROSO**. El primer jugador que llega a nueve pierde la partida. Nadie queda eliminado antes. Terminar antes de abrir otra ronda. Con tres o más jugadores, los demás han sobrevivido. No inventar un ganador único por desempate. El botón «Revancha» conserva los asientos, pone todos los contadores a cero y crea otra partida.

### 1.5 Guion de referencia para arte y programación

**Primera ronda, escena 0.** Paco pulsa «Tirar los cinco dentro». La TV muestra un cubilete y «Cinco dentro». En el móvil aparecen K K K J 9. Selecciona los dos primeros reyes y pulsa «Mostrar 2». La televisión descubre esos mismos reyes. Puede mostrar además la jota y el nueve, dejando el tercer rey tapado. También puede detenerse tras los dos reyes, anunciar por ejemplo «Trío de reyes con jota» y pasar. Comprobar que la semilla no avanza al mostrar ni al pasar. Para que el jugador distinga entre sacar y volver a tirar, indicar «Mostrar» en cada dado tapado aunque ya esté gastado. No deshabilitar toda la pieza al gastar la tirada.

**Otra ronda, escenas 1 a 4.**

Ana anunció doble pareja de damas y jotas. Paco miró y dejó dos K a la vista. Bajo el cubilete hay K, J y 9. Su combinación real es trío de reyes con jota. Paco anuncia «Póquer de reyes con as». Carmen recibe.

- Si acusa, aparecen K K K J 9. La mesa dice «Paco dijo póquer de reyes con as. Hay trío de reyes con jota». Paco pasa de ME a MEN y abre la siguiente ronda.
- Si mira, su móvil conoce K J 9 y la tele conserva los dos reyes. Ya no puede acusar. Puede volver a tirar la J a la vista y después el 9 dentro. No puede volver a tirar ninguno de esos dos. El anuncio debe superar el póquer de reyes con as.
- Otra opción al mirar es «Tirar los cinco dentro». Carmen acaba de descubrir el farol, pero ya lo aceptó. Los dos K visibles desaparecen y vuelve a tirar los cinco en privado. Supongamos que obtiene A A A A 9. Puede sacar tres ases, guardar los otros dos dados dentro y anunciar «Póquer de ases con nueve». Si la acusan ahora, gana la comprobación porque coincide exactamente.
- Si pasa a ciegas con «Póquer de ases con nueve», el siguiente recibe exactamente esos mismos dados. El selector lo permite aunque ya se vean dos reyes.
- Si Carmen dice «Repóquer de ases», el árbitro revela de inmediato y la letra le corresponde a ella. La mentira anterior de Paco quedó aceptada.

## 2. Experiencia en TV y móvil

### 2.0 Pantalla inicial obligatoria · Cómo jugar

Mostrar al abrir El Mentiroso antes de la primera tirada, con el botón «Entendido» enfocado. OK o clic para seguir, sin temporizador. Conservar «Cómo jugar» en la pausa. En una reanudación, volver al estado guardado. Ofrecer debajo «Ver jugadas» para abrir la escala con ejemplos, sin obligar a recorrerla. La misma explicación se puede consultar desde el móvil sin pausar a los demás.

> **El Mentiroso · Cómo jugar**
>
> 1. **Antes de mirar**, acusa o acepta. También puedes pasar a ciegas.
> 2. **Si miras, aceptas.** Puedes tirar cada dado una vez y dejar de uno a cinco ocultos.
> 3. **Di una jugada superior en voz alta.** Márcala en el móvil, comprueba la tele y confirma desde el móvil. Puedes mentir.
> 4. **Al destapar, cuenta la jugada exacta.** Si era cierta, pierde quien acusó. Si era falsa, quien habló.
> 5. **Cada fallo añade una letra.** Pierde quien complete MENTIROSO.
>
> **Entendido** · Ver jugadas

En el primer turno añadir solo «Puedes tirar los cinco dentro y mostrar hasta cuatro». Al recibir, «Si no te sirve ninguno, mira y vuelve a tirar los cinco dentro». En la escala de jugadas destacar que todo full mayor vence a todo full menor y que el repóquer de ases se descubre automáticamente. Con voz activada leer el texto una vez y detener la locución al continuar.

### 2.1 Nombres, asientos y recuperación

**Nombre en el móvil para todos los juegos QR.** Antes de vincular, identificar el asiento por «Jugador 1», color y símbolo. Después de confirmar las cuatro cifras con el mando, preguntar en ese móvil «¿Cómo te llamas?». Cada persona escribe su nombre o apodo y pulsa «Listo». Ofrecer «Usar Jugador 1» como alternativa accesible. Mostrar el nombre confirmado en TV, turnos y resultados. Nunca pedir texto en la tele. Esta excepción al criterio general de no escribir se limita a la identificación desde el teléfono.

Contrato propuesto con `POST /v1/name` con sesión aprobada, nombre y commandId. La sesión identifica el asiento. Solo en preparación y antes del reparto. Normalizar NFC, recortar, compactar espacios, conservar tildes y ñ, rechazar controles, texto vacío o más de 16 grafemas con ayuda local. Mostrar como texto literal. Resolver repetidos con distintivo de asiento visible también en voz. No usar el nombre como clave ni como autorización. Guardarlo solo con la mesa, restaurarlo al reconectar y evitar registros con nombres. Probar dos «José», «María José», el teclado abierto en vertical y una reconexión.

Aplicar al piloto de bingo y al resto del modo QR. Sin cuenta ni instalación. Cada asiento recibe una invitación individual de un uso. La TV muestra un solo QR cada vez. Si la cámara apunta al asiento equivocado, rechazar la vinculación y emitir otra invitación. Al sustituir un teléfono invalidar su acceso anterior y conservar nombre, letras y estado de mirada. Consultar [la guía de red de la PR 7](https://github.com/JavierRB35/mesa-camilla/pull/7). El prototipo HTTP se limita a la red doméstica de confianza, con sus límites explicados en documentación técnica. Sin pantalla de aviso de cifrado en el juego. Respetar permisos del sistema.

### 2.2 Pantallas y acciones

| Momento | TV y mando | Móvil activo | Resto de móviles |
| --- | --- | --- | --- |
| Preparar | Asientos y QR. Confirmar coincidencia con OK | Introducir nombre tras aprobación | Nombre y espera |
| Abrir | Anunciar a quién le toca | «Tirar los cinco dentro», mirar, sacar de 0 a 4 y anunciar | «Abre Carmen» |
| Recibir | Anuncio anterior y mesa estable | «Mirar y aceptar», «¡Mentiroso!», «Pasar a ciegas» | Resumen público |
| Manipular | Solo cambios públicos confirmados | Selección, zona, acción y dados gastados | Última declaración |
| Declarar | Mantener el anuncio anterior | Familia, cara, segundo valor y frase completa | Sin borradores |
| Resolver | Anuncio, realidad, letra y turno siguiente | Misma conclusión y sin controles de tirada | Misma conclusión |
| Pausa | Seguir, reconectar, guardar y salir | Valores tapados y controles inactivos | Espera |
| Final | Marcador, diploma y revancha | Resultado y resumen | Igual |

**Teléfono a 360 × 640 CSS.** Cabecera con nombre y turno, anuncio recibido en dos líneas, dados en 3 + 2 con identidad estable, barra de acciones accesible con el pulgar. Reservar 56 CSS px de alto para controles, 8–12 de separación, 18–20 para texto, 28–32 para estado y 40–48 para caras. En horizontal o con texto aumentado, permitir desplazamiento vertical. Evitar que una barra fija tape contenido o teclado. Conservar zoom. Etiquetar cada dado con posición, cara si se conoce, visibilidad y disponibilidad. Ejemplo «Dado 3, jota, oculto para los demás, ya tirado». Antes de mirar, solo «Dado oculto» sin atributos con el valor.

**Acciones deliberadas.** Separar «¡Mentiroso!» de «Mirar y aceptar». Desactivar dobles toques durante el envío. El jugador selecciona uno o varios dados, escoge «Tirar dentro», «Tirar fuera», «Mostrar» o «Guardar». Mostrar «Tirar 2 fuera» antes de ejecutar. Deshacer solo borradores. Ninguna acción pública ni revelación es reversible. No exigir arrastrar, agitar el móvil, usar el micrófono o leer deprisa.

**Voz humana y registro del anuncio.** En casa se declara de viva voz. El sistema conoce los dados pero carece de información sobre lo pronunciado. Propuesta de interacción pendiente de validar con Javi, sin escucha ni reconocimiento de voz:

1. Paco dice en voz alta «Póquer de reyes con as». Marca en su móvil Póquer → K → A. La aplicación no intenta deducirlo de la mano. Puede preparar esos valores en privado antes de hablar.
2. «Mostrar anuncio» envía la declaración propuesta, nunca las caras privadas. La TV muestra «Paco propone · Póquer de reyes con as» y una representación inequívoca de lo declarado en un recuadro separado del tapete real. La familia comprueba de oído la correspondencia, no la veracidad. No leer la declaración en voz sintética encima de quien habla. Este anuncio pendiente es público y se diferencia del borrador privado.
3. Si alguien advierte un error, Paco pulsa «Corregir» antes de entregar. Se retira la propuesta y se conserva la tirada. Desde la primera propuesta pública se bloquean toda manipulación y cualquier nueva mirada de ese turno. Si pasó a ciegas sigue sin acceso a las caras. Quien recibe aún no puede mirar ni acusar. Enviar «Corregir» nunca reabre el derecho a impugnar la declaración anterior.
4. Si coincide, Paco pulsa «Confirmar y pasar» desde su móvil. Queda vinculada exactamente la versión que vio la mesa. Desde entonces la declaración registrada manda, sin correcciones retroactivas. Si es el máximo el botón dirá «Confirmar y destapar» y se revela en ese instante, nunca en la previsualización. El servidor comprueba la coincidencia con los dados solo al resolver. Sin confirmación no hay turno siguiente, penalización ni revelación.
5. Ejemplo: Paco dice «con as», marca dama por error y Carmen lo señala. Corrige el apoyo a as y confirma. Si los dados reales son K K K K Q, pierde Paco cuando Carmen acusa. Si son K K K K A, pierde Carmen. La aplicación no puede detectar discrepancias entre la voz y la pantalla por sí sola. El grupo valida lo anunciado y la Xiaomi valida los dados.

**Selector de faroles.** Elegir la categoría y después las caras. Usar valores grandes con forma de dado y nombre pronunciable. Filtrar solo las declaraciones que no superen la anterior por rango. En full mostrar «Tres reyes y dos jotas». En las parejas no pedir apoyo. La pantalla de comprobación termina en «Confirmar y pasar». El foco inicial nunca debe autorizar una acción irreversible con el OK que cerró otra pantalla. No hay temporizador.

**Mando.** Flechas, OK, Atrás y ratón para toda acción pública, también en pausa y diploma. El mando no accede a las caras tapadas de nadie. Si falta un móvil, explicar cómo recuperar el asiento. Los seis modos locales siguen funcionando. No improvisar un fallback que enseñe los dados secretos en TV.

### 2.3 Modelo técnico propuesto

Integrar sobre la rama de desarrollo de #2 y el transporte común de #10. Revisar la versión vigente al empezar. En esta base, añadir el identificador a `GameId`, `src/games/registry.ts`, `src/games/meta.ts` y los mapas exhaustivos de colores, ambiente, tarjetas, reglas y guardado. Incorporar `src/games/mentiroso/rules.ts` para el motor puro y `index.ts` para la vista según `src/games/base.ts`. Dar al nuevo juego una miniatura sin datos de partida. En inicio con siete títulos conservar el ancho legible de las tarjetas y usar carrusel horizontal con foco visible y desplazamiento hasta la séptima. No comprimir las seis existentes.

```ts
type Face = '9' | '10' | 'J' | 'Q' | 'K' | 'A'
type Die = { id: number, face: Face, visible: boolean, rolled: boolean }
type Claim = { kind: 'pair'|'twoPairs'|'three'|'lowFull'|'highFull'|'four'|'five',
               main: Face, secondary?: Face }
type Phase = 'open'|'receive'|'accepted'|'reveal'|'finished'
type Command =
  | { op: 'open', outside: number }
  | { op: 'look'|'challenge' }
  | { op: 'expose'|'hide'|'rollIn'|'rollOut', ids: number[] }
  | { op: 'propose', blind: boolean, claim: Claim }
  | { op: 'correct'|'confirm', proposalId: string }
```

- El estado autoritativo conserva versión de esquema, partida, ronda, turno, fase, asiento activo, declarante y anuncio anterior, cinco dados de ID estable, semilla/estado del generador, letras por asiento y último resultado. La pausa es independiente. Guardar la aceptación antes de entregar la vista secreta. La fase de borrador de un farol nunca necesita conocer las caras.
- Abrir solo desde `open`. Aceptar `look`, `challenge` o declaración a ciegas solo en `receive`. Tras `look`, únicamente `accepted`. Una tirada de apertura desemboca en `accepted` sin declaración anterior. Enviar declaración ordinaria solo desde esa fase. Guardar además el subestado de propuesta con identificador, autor, vía ciega o aceptada, declaración y versión. Desde la primera publicación fijar los dados. Permitir solo corregir o confirmar la propuesta vigente de su autor y, tras retirar, volver a proponer por la misma vía. Si se reconecta, restaurar ese paso sin permitir nuevos lanzamientos. Rechazar confirmaciones de una versión retirada. Resolver el máximo en la misma transición que confirma el anuncio. El estado `reveal` ya tiene la letra asignada. Volver desde pausa o reiniciar la vista nunca repite el cargo.
- Sobre de orden con identificador de partida, ronda, turno, revisión y `commandId`. Derivar asiento de la sesión. En cola serializada, reconocer reintentos idénticos antes de validar revisión. Rechazar otro contenido con el mismo identificador. Validar todas las IDs distintas, conocidas y permitidas antes de consumir azar. Si una falla, no mover nada. Persistir resultado y acuse antes de publicar. Mantener la última resolución identificada por partida y ronda para evitar duplicados tras reinicio.
- `classify` agrupa por frecuencia y después por rango descendente. Para cinco distintos devuelve ausencia de jugada. `compare` usa las claves de 1.2. `matches` exige identidad exacta de categoría y valores significativos. La entrada remota nunca trae el resultado de un dado. La máquina, si se incorpora más adelante, solo tiene acceso a la misma proyección que un humano.
- **Vistas separadas por lista de campos permitidos.** La pública incluye nombres, letras, turno, anuncio confirmado, número tapado y dados visibles. Una cara guardada de nuevo deja de estar en la respuesta pública, aunque los rivales puedan recordarla. El receptor en fase inicial y quien pasa sin mirar reciben exclusivamente la proyección pública. Solo el asiento activo autorizado recibe el interior tras aceptar. Al destapar se publica la mano resuelta. No filtrar semilla, historial privado, estado completo, comandos internos o resultados futuros en DOM, audio, texto accesible, perfiles, miniaturas, consola o respuestas HTTP.
- Limpiar la pantalla privada al pasar, perder visibilidad o perder sesión. Al retornar, volver a consultar el estado antes de dibujar. Si falta el móvil activo, pausar y permitir revincular sin volver a tirar. Al restaurar una partida tras cerrar el servidor, renovar sesiones. Nunca guardar las credenciales junto a la mesa. Los cambios de red no cuentan como acusación ni derrota.
- Mantener `src/core/save.ts` compatible con partidas antiguas. No mostrar la mano en el resumen de «Seguir jugando». Quitar oyentes, temporizadores, referencias a imágenes y sonidos propios del juego al salir. Los nombres se tratan como datos, incluidos en la síntesis de voz sin interpretar etiquetas.

## 3. Dirección artística · Una sobremesa de domingo

**Imagen clave.** Sobre una mesa de nogal, dos reyes de marfil enmarcan un cubilete de cuero cosido. La luz cae de arriba a la izquierda. Se lee primero «Paco dijo póquer de reyes con as», después los dos reyes y por último las letras de cada persona. Si la decoración atrae la vista antes que la declaración, reducir su contraste. El momento de espectáculo es levantar el cubilete y contrastar el farol con la realidad.

### 3.1 Plano de pantalla

Coordenadas propuestas sobre lienzo 1920 × 1080. Mantener el escalado existente de `#stage` y comprobar dimensiones efectivas con WebView. El área segura va de x 96 a 1824 y de y 54 a 1026. Dentro de ella reservar aire para el foco ampliado.

| Elemento | x, y · ancho × alto | Tratamiento |
| --- | --- | --- |
| Fondo | 0, 0 · 1920 × 1080 | Madera, canto de latón y fieltro en una imagen |
| Cabecera | 108, 68 · 1704 × 124 | Título y ronda a la izquierda. Turno con símbolo y nombre a la derecha |
| Declaración | 108, 210 · 1070 × 218 | Quién habló en 38–40 px. Jugada en 56–64 px, máximo dos líneas |
| Zona de dados | 108, 440 · 1070 × 374 | Cubilete centrado. Al revelar, cinco dados de 178 px con separación de 24 px |
| Estado | 108, 838 · 1070 × 160 | Cantidad oculta o explicación del fallo, hasta dos líneas de 40–44 px |
| Marcador | 1220, 210 · 588 × 796 | Título y seis filas. Símbolo, nombre y nueve posiciones fijas |
| Diálogo de pausa | Centro de la zona segura | Tarjeta opaca de papel, foco inicial en Seguir, retorno al control anterior |

- Usar Lora local en título de 64–72 px y Atkinson Hyperlegible local para el resto. Mantener mínimo de 36 px en TV, caras de dados mayores de 56 px. Nombre largo en línea propia y letras debajo en las seis filas si falta espacio. Colocar nueve huecos de ancho estable. Evitar desplazamiento automático. Añadir una marca de turno por forma y texto además del color.
- En la referencia de 960 × 540 CSS y DPR 2, verificar que cada control de TV alcance 56 CSS px reales tras escalar. Reservar 112 unidades de lienzo por dimensión como mínimo con factor 0,5. Foco dorado de 6 unidades y ampliación del 8 % sin recortar. Resolver recorridos con flechas y probar extremos con Atrás. Contraste objetivo de 4,5:1 para texto y 3:1 para límites activos. Medir sobre el peor tramo de la textura.
- Composición con 0 visibles: cubilete grande y «Cinco dentro». Con 1–2: dados a ambos lados o al lado izquierdo. Con 3–4: grupos equilibrados y cubilete de 260 px, dados de 158–166 px, nunca amontonados. Al revelar, sustituir el cubilete por los dados restantes, conservando el orden relativo de los públicos. En movimiento reducido hacer corte directo. La mesa se mantiene quieta hasta el siguiente cambio.
- Para un fallo de apoyo, separar visualmente el grupo principal del apoyo con un hueco. Marcar solo el valor discrepante con filete y texto «Se anunció dama. Salió as». Para otra categoría escribir ambas completas. Si se acierta, «Era verdad. Carmen recibe la E». La pausa de lectura termina con OK de la mesa. Sin penalizar una lectura lenta.

### 3.2 Materiales y archivos que debe entregar arte

| Pieza | Receta reproducible | Control a tres metros |
| --- | --- | --- |
| Nogal | Base #452317, veta longitudinal ancha #784126, canto interior #29150E y filete dorado de 3 px. Esquinas exteriores de 38–48 px | Reconocer un borde cálido sin rayas que parpadeen |
| Tapete | Verde #104339 con luz amplia #246754 hacia el tercio superior izquierdo y borde #062922. Microfibra de muy bajo contraste ya integrada. Puntada marfil mate discontinua | El texto claro y el dado recortan incluso con brillo de TV reducido |
| Cubilete | Silueta troncocónica boca abajo, base ancha y elipse superior cerrada. Cuero #77321D, reflejo ancho #BD6834 a un tercio, sombra #34120F al otro lado. Doble costura, bandas de latón, rombo grabado con M. Sombra de contacto corta y oscura | Volumen reconocible sin brillo animado. Nunca insinuar las caras bajo el borde |
| Dados | Marfil #FFF5D9, canto miel #C8A069. Radio del 16 % del lado, bisel del 4 %, línea interior fina y único reflejo mate arriba a la izquierda. Bajo relieve de J Q K A. 9 subrayado, 10 con cifra completa. Tinta #351F19 o granate #8C241D | Mantener letras derechas, distinguir J de 9, Q de 10 y K de A en escala de grises |
| Marcador | Pizarra #092D27, nombre #FFF4DA, letra nueva #FFDA87 con sello. Huecos vacíos como puntos. Símbolo de identidad heredado del juego | La última letra es legible sin que toda la fila destelle |
| Botones | Crema con canto inferior de 4–6 px y radio de 16–22 px. Acción de acusar en burdeos con texto marfil. Acción de mirar en ámbar con texto oscuro. Iconos acompañados de verbos | Distinguir las acciones aunque se quite todo color |

**Inventario recomendado.** Un fondo sin textos WebP de 1920 × 1080, un cubilete recortado con sombra en 512 × 512 y seis caras de 256 × 256 con alfa. Añadir un reverso neutro si el móvil lo necesita. Compartir las caras en mesa, selector, ayuda y tutorial. Conservar fuentes vectoriales separadas, licencia y procedencia por recurso. Si se adapta `bakeImg` de `src/ui/bake.ts`, crear una imagen por variante y reutilizar. Comprobar qué partes de #9 están integradas antes de usar `materials.ts`. Mantener nombres, cifras del turno y declaraciones como texto accesible.

La maqueta utiliza estilos de navegador para explicar el material. En la Xiaomi convertir las capas decorativas en imágenes estáticas al compilar. Evitar crear un lienzo del tamaño de la pantalla en cada turno. Preparar las imágenes pequeñas antes del primer lanzamiento. Si la carga falla, mantener la cara tipográfica sobre un cuadrado de marfil y la cantidad oculta escrita.

### 3.3 Guion de movimiento y sonido sincronizado

Tiempos de referencia en velocidad normal, contados desde que la TV **confirma** el evento. Animar solo los elementos indicados. Los tiempos se ajustan a las opciones tranquila y rápida con máximo de 900 ms por animación. El resultado existe antes de empezar. Saltar la presentación o volver del segundo plano deja el mismo estado.

| Evento | Imagen | Sonido |
| --- | --- | --- |
| Lanzar fuera | 0–270 ms, pequeño desplazamiento de 28 px y giro de hasta 12°. A 350 ms se asienta. Una caída suave | Dos golpes secos cercanos y un tercero más leve. Coincidir con el apoyo sobre el tapete |
| Lanzar dentro | Balanceo único de 4° y regreso en 320 ms. Exterior opaco | Traqueteo amortiguado de 300–470 ms. Igual para cualquier cara |
| Mostrar o guardar | Traslación local de 250 ms. Descubrir solo la cara autorizada y dejar estable | Roce breve de paño o cuero. Sin anuncio de valor privado |
| Pasar | Cubilete avanza 18 px y vuelve en 300 ms. Cambia la marca de turno | Fricción de cuero y golpe grave corto. Leer la declaración pública después del roce |
| Acusar o máximo | 0–180 ms, sostener el silencio. 180–450 ms, elevar el cubilete 52 px y retirarlo. 450–680 ms, asentar los dados. A 780 ms, mostrar veredicto | Aspiración de cuero al levantar y dos contactos suaves. Voz cuando ya se leen las caras |
| Letra | Tras el veredicto, llega solo la letra nueva del 108 al 100 % en 260 ms | Sello de goma de 140–220 ms con pequeña resonancia de madera |
| Final | Diploma inmóvil con los nueve caracteres, nombre y opción de revancha | Cadencia opcional de tres notas, una sola vez. No superponer a la lectura |

**Movimiento mínimo.** Cortar a la pose final con texto y foco estables. Suprimir balanceo, zoom, esperas teatrales y movimientos de entrada. Mantener la preferencia de sonido independiente. No hacer depender el cambio de turno de un evento de fin de animación ni de la respuesta del sintetizador.

## 4. Dirección de sonido · Que se oiga el material

**Objetivo.** Que al cerrar los ojos se pueda distinguir el dado que cae sobre fieltro del que queda bajo el cuero. La referencia es una mesa cercana en una sala tranquila. No hace falta un fondo constante. Dar espacio a la conversación real. En móviles, silencio por defecto para evitar seis ecos del mismo lanzamiento.

### 4.1 Producción y mezcla

1. Reutilizar `src/core/audio.ts` y su único AudioContext. Prototipar con los efectos existentes de dados, golpe, deslizamiento y sello. Para el acabado final grabar, si es posible, dados de resina, cubilete de cuero y un tapete sobre madera. Micrófono a unos 20–30 cm, sala seca, pistas limpias a 48 kHz y 24 bits para edición. Alternativa sintética en la maqueta. Nada de recursos remotos.
2. Exportar muestras mono breves en OGG compatible con el WebView probado. Conservar originales y licencia fuera del paquete de ejecución. Dejar 3–5 ms de entrada sin cortar el golpe y fundido final de 12–25 ms para evitar clics. Seleccionar dos o tres variantes por material sin repetir la misma seguida. La selección de audio usa su propio contador y nunca consume el azar de los dados.
3. Diseñar la caída exterior con cuerpo en 250–500 Hz, ataque corto en 1–3 kHz y cola mate. Interior con agudos recortados y roce entre 400–950 Hz. Sello con cuerpo de 160–260 Hz y golpe medio para altavoces pequeños. Evitar depender de subgraves o agudos extremos. Probar a volumen de conversación y también en mono.
4. Objetivos iniciales, pendientes de ajuste en la tele: dejar picos individuales de efectos alrededor de −9 dBFS y picos de la mezcla de referencia por debajo de −1 dBTP. Comparar con TTS real porque Android lo mezcla fuera de Web Audio. Durante la voz, bajar ambiente unos 14 dB con el `duck` existente, y si hay música reducirla o detenerla. Reservar espacio entre golpe y palabra. No encadenar dos narraciones. Decodificar una vez, reutilizar buffers y limitar a tres voces cortas de efecto a la vez.
5. Conservar controles de efectos, ambiente, música, voz y voces claras. Música desactivada de partida. Respetar silencio, pérdida de foco de audio y suspensión. Cancelar colas al salir o descartar eventos antiguos. Si falta un recurso, usar un efecto sintético corto o continuar en silencio. No repetir efectos al reconectar ni al reproducir una vista ya aceptada.
6. Propuesta de inversión: priorizar dados dentro/fuera y cuero. Después ajustar el sello. Dejar la música para el final. Un banco de 12 muestras mono de 0,5 s a 48 kHz ocupa unos 1,1 MiB decodificado a float32. Medir consumo real con buffers, mezclador y resto de juegos.

### 4.2 Voz y humor

Usar `src/core/voice.ts` y `VozPlugin` con voz española local de Android cuando esté disponible. La pantalla siempre contiene la misma información. Expandir las abreviaturas antes de hablar. Pronunciar «tres reyes y dos jotas» en lugar de deletrear. Probar nombres con tildes y la ñ. Si el dispositivo carece de voz instalada, el juego sigue sin conexión.

| Contexto | Texto sugerido |
| --- | --- |
| Turno | «Carmen, te toca. Paco ha dicho póquer de reyes con as». |
| Paso a ciegas | «¡Y sin levantar el cubilete!» |
| Verdad comprobada | «Esta vez era verdad. La letra se la lleva Carmen». |
| Fallo pequeño | «¡Por un apoyo! Era jota, no dama». |
| Farol descubierto | «¡Qué bien sonaba mientras estaba tapado!» |
| Máximo | «Repóquer de ases. Vamos a verlo». |
| Última letra | «Paco ha completado Mentiroso. ¿Otra partida?» |

Solo se comenta lo ya conocido por todos. Nunca usar un timbre, un patrón de golpes, una vibración o una pausa distinta según la veracidad antes de destapar. Aplicar el ajuste de humor existente. Con frecuencia baja, como máximo una ocurrencia cada tres rondas. No repetir la última ni burlarse de edad, vista, oído o destreza. En el diploma se pueden añadir «Mejor farol», «Detective de la mesa» y «A ciegas» únicamente con datos registrados. Un farol colado es una declaración falsa aceptada por el siguiente. Una acusación correcta suma a detective. Registrar contadores, sin publicar manos no reveladas.

## 5. Presupuesto Xiaomi y comprobaciones

Fuente: [encargo técnico del repositorio](./ENCARGO.md), sección 2. Perfil objetivo MiTV-AFKR0, Android 11, Amlogic S905X4 de cuatro Cortex-A55, Mali-G31, 2 GB de RAM y unos 700 MB libres según la referencia. Anotar versión efectiva del WebView, memoria y resolución al probar. La experiencia previa de unos 19 ms por redibujo completo en Enigma no es una medición de El Mentiroso.

- 1080p a 60 Hz. Presupuesto de trabajo aproximado de 16 ms. En reposo, menos de 50 fotogramas en diez segundos. En movimiento, mínimo de 55 fps entregados y ningún intervalo superior a 100 ms. Mantener el objetivo a 1080p. Medir con el servidor QR activo.
- Un fondo RGBA 1920 × 1080 cuesta 7,91 MiB, el cubilete 1 MiB y seis caras 1,5 MiB. Total de referencia 10,41 MiB para una copia decodificada de esos recursos. El compositor, copias, fuentes, pantalla, APK y cachés añaden consumo. No presentar esa cifra como RAM del juego. No retener dos fondos, seis copias de una mesa ni un atlas por jugador.
- Mover solo capas pequeñas mediante transform y opacity. Activar will-change justo antes y retirarlo también al interrumpir. Cero filtros de desenfoque, ruido procedural o sombras calculadas en vivo. Nada de vídeos, confeti, iluminación animada, física 3D continua o bucles de repintado cuando la mesa espera. Red local por cambios de revisión como en #7. Un latido de red sin novedades no reconstruye el DOM ni inicia animaciones.
- Si se excede el presupuesto, localizar primero repintados completos, decodificación durante el turno y reconstrucción del marcador. Después reducir capas simultáneas, quitar adornos y usar pose fija. Proteger legibilidad, foco, caras y tiempo de entrada. Comparar siempre el mismo escenario antes y después.

### 5.1 Receta de medición

Con un dispositivo de prueba autorizado y conectado por ADB, seleccionar su serial si hay varios. Registrar versión, navegador, cantidad de clientes, nivel de audio y temperatura aproximada. Ejecutar por separado al menos tres veces el reposo, tirada, paso, destape y entrega de letra.

```bash
adb shell dumpsys gfxinfo app.mesacamilla.tv reset
# Dejar la pantalla inmóvil 10 segundos
adb shell dumpsys gfxinfo app.mesacamilla.tv
adb shell dumpsys gfxinfo app.mesacamilla.tv reset
# Provocar un destape y recoger los datos al terminar
adb shell dumpsys gfxinfo app.mesacamilla.tv framestats > mentiroso-destape.txt
adb shell dumpsys meminfo app.mesacamilla.tv
```

En framestats usar el intervalo de movimiento real de la ventana activa, filas válidas con Flags cero y marcas INTENDED_VSYNC en nanosegundos. Calcular fps como (n−1) × 10⁹ / (última−primera), con n ≥ 2. Informar también el mayor salto entre marcas en ms. Separar silencios y poses estáticas previstos, documentar el intervalo elegido y conservar trazas. En caso de duda contrastar la presentación real con Perfetto o FrameTimeline si el sistema lo permite. El percentil de duración de gfxinfo por sí solo no representa la fluidez entregada en este equipo.

| Ensayo | Reposo/10 s | fps activos | Hueco máximo | Memoria inicial/final | Audio, foco e incidencias |
| --- | --- | --- | --- | --- | --- |
| 2 móviles, primer lanzamiento en frío | pendiente | pendiente | pendiente | pendiente | pendiente |
| 6 móviles, revelar máximo y sellar | pendiente | pendiente | pendiente | pendiente | pendiente |
| 30 min, 10 entradas y salidas, reanudar | pendiente | pendiente | pendiente | pendiente | pendiente |

Cronometrar también el tiempo desde la pulsación hasta el acuse en el mismo teléfono, separado del tiempo teatral. Registrar mediana y p95 sobre 30 órdenes. Usar vídeo de prueba solo si es necesario para verificar sincronía y sin grabar QR, manos ni datos personales reales. Probar la TV a tres metros, de día y de noche, a volumen bajo, en silencio y con texto ampliado.

## 6. Pruebas y entrega al desarrollador

### 6.1 Oráculo para el motor

Enumerar las 6⁵ = 7.776 tiradas ordenadas, independientes y equiprobables. Las cifras siguientes se calcularon por enumeración de las caras según la clasificación descrita. Deben coincidir incluso al permutar la posición de los dados.

| Clase | Tiradas | Declaraciones verdaderas distintas |
| --- | ---: | ---: |
| Sin jugada | 720 | 0 |
| Pareja | 3.600 | 6 |
| Doble pareja | 1.800 | 15 |
| Trío con apoyo | 1.200 | 24 |
| Full menor | 150 | 15 |
| Full mayor | 150 | 15 |
| Póquer con apoyo | 150 | 30 |
| Repóquer | 6 | 6 |
| Total | 7.776 | 111 |

Al permitir todos los apoyos de cara distinta en tríos, hay 117 anuncios seleccionables en apertura. Seis no pueden resultar verdaderos porque el apoyo sería la menor cara disponible y el otro dado tendría que ser todavía menor y distinto. Ejemplo: K K K con apoyo 9. Mantener separada esta prueba de las 111 declaraciones que sí pueden darse. Ninguna incompatibilidad con las caras a la vista elimina una opción del selector.

### 6.2 Casos de aceptación

| Preparación y acción | Resultado observable |
| --- | --- |
| K K K A 9, anuncia trío K con Q | Mentira aunque el apoyo sea superior |
| K K J J 9, anuncia doble J y K | Verdad tras normalizar el orden |
| K K K J J, anuncia trío K con J | Mentira, hay full mayor |
| 9 10 J Q K, anuncia pareja de 9 | Permitido, pierde si le acusan |
| Un K visible, anuncia cinco A | Declaración permitida, se revela y pierde el declarante |
| Cinco A y máximo anunciado | Mostrar siempre los cinco y cargar al siguiente |
| Abrir con cinco dentro y mostrar de cero a cuatro | Probar las 31 selecciones válidas de IDs. Misma cara, sin repetir tirada. Rechazar sacar los cinco sin exponer ninguno más |
| Proponer máximo, corregir y recibir acuse tardío de la primera versión | Solo la confirmación vigente entrega turno o revela. Probar también el camino a ciegas sin fugas |
| Recibir de 1 a 5 ocultos, mirar y tirar los cinco dentro | Repetir con cada reparto. Consumir cinco resultados y ocultar todos. Conservar turno, anuncio, ronda y letras. Intentar acusar y repetir la tirada debe fallar |
| Tras renovar los cinco, exhibir cuatro y pasar | Mismas cuatro caras nuevas. Un dado sigue oculto. Exigir superar el anuncio anterior. Al siguiente le quedan cinco tiradas individuales disponibles |
| Mostrar, guardar y tirar un dado heredado | La cara solo cambia al tirar. Permitir el primer lanzamiento |
| Tirar dentro, mostrar y volver a guardar | Rechazar el último paso. Mantenerlo visible |
| Tirada con un ID repetido o gastado | Rechazar el lote entero sin consumir azar |
| Mirar, recargar, intentar acusar | El servidor mantiene la aceptación y rechaza la acusación |
| Pasar a ciegas e inspeccionar respuesta y accesibilidad | Ningún valor cubierto ni cambio de dado |
| Última letra y reintento tras pérdida del acuse | Una letra, un diploma, ninguna ronda adicional |
| Dos nombres iguales, ñ, apodos largos y cambio de teléfono | Asientos diferenciados y privados, foco y turno conservados |
| Pausar mientras se revela, reanudar tras cierre | Sin otra letra, otro sonido ni nueva tirada |
| Sala sin salida a Internet y TTS ausente | Funciona el juego completo con textos y efectos disponibles |

### 6.3 Orden de construcción tras la prueba común

1. Implementar motor puro y enumeración. Añadir pruebas sobre los casos anteriores, guardado y migración. Documentar convenciones pendientes de contraste familiar.
2. Conectar vistas filtradas y móvil sobre el transporte común ya aprobado. Probar tres navegadores independientes, incluido uno sin vincular. Verificar turno a ciegas y restauración antes del acabado.
3. Integrar vista TV, tarjeta, tutorial y marcador. Producir fondo, cubilete y seis caras. Validar visualmente en Xiaomi antes de añadir movimiento.
4. Introducir muestras, narración y animaciones una a una. Comparar medidas con la versión estática. Hacer una partida completa con seis móviles y terminar por la novena letra.
5. Ejecutar `npm test`, `npm run build` y el flujo Android indicado en `CLAUDE.md`. Acompañar la PR de implementación con capturas TV y móvil de datos ficticios, muestras con procedencia, tabla de mediciones, incidencias y enlace a la versión de prueba. Mantener firma y distribución en el proceso habitual del proyecto.

**Hecho significa** poder explicar por qué se perdió cada ronda, comprobar el juego a ciegas sin fugas, distinguir todos los dados desde el sofá, terminar con sonido desactivado y acreditar los objetivos en el dispositivo real. Esta documentación y la maqueta no acreditan todavía esas pruebas.
