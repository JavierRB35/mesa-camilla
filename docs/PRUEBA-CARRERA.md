# Prueba: la carrera de cacharros

Idea de Javi (27-12-2026): una carrera con objetos y **una sola cámara** para todos. Va en la misma aplicación aparte que [«España sin frenos»](PRUEBA-AUTOBUS.md). Los cacharros, los circuitos, los objetos y las reglas son nuestros.

## Cómo se juega

- De uno a ocho, **todos a la vez**, cada uno con su móvil. Los que falten hasta seis los lleva la máquina.
- El cacharro **acelera solo**. Se gira inclinando el móvil (o arrastrando el dedo) y **tocando la pantalla en cualquier sitio** se lanza lo que se lleve o, sin nada, se empuja.
- La cámara va con el primero. **Quien se sale por abajo de la pantalla pierde el tramo** y vuelve, por detrás, en el siguiente.
- Son cinco tramos, unos 20 segundos cada uno. Los tres primeros de cada tramo se llevan 3, 2 y 1 puntos, y el último tramo vale doble. Si solo queda uno en pista, el tramo es suyo.
- Echar a otro de la pista da **un punto** más, y una multa quita otro.
- Se empieza con una pulsación en la tele: tres, dos, uno y ya. Quien entra con la carrera empezada corre en la siguiente.
- Si un móvil se queda sin conexión o se sale de la página, la máquina conduce por él hasta que vuelve.

### Los empujones

- **Sin nada que lanzar, tocar es embestir** contra el que se tenga más a mano; si no hay nadie cerca, hacia donde se gira. Se puede cada 3 segundos.
- De lado gana quien se echa encima, y el otro sale despedido. Dos cacharros que se rozan apenas se mueven.
- Quien va por el borde y recibe un buen empujón **sale volando por encima de la valla**: pierde el tramo, y quien le ha empujado se lleva un punto. También vale con el abanico, la abuela o un desvío falso. Quien se sale solo, no salta la valla.
- De la embestida se le quita al otro **lo que llevara**, si uno va sin nada.
- Por detrás y con carrerilla, uno se lleva al otro por delante.
- A quien acaba de volver no se le puede echar durante dos segundos.

### Las trampas

| Trampa | Qué se gana |
| --- | --- |
| El atajo, detrás de la señal de prohibido | Se corre más y no hay estorbos. Hay tres en cada carrera |
| Tocar justo antes del «ya» | Se sale antes que los demás |
| El desvío falso, que sale de las cestas | Manda hacia la valla a quien venga detrás |

A veces **la Guardia Civil** lo ve: a la primera, una de cada tres; después, cada vez más. Llega en moto, quita un punto y lo que se lleve, y hace ir despacio un momento. Nadie baja de cero, y pagada la multa se empieza de nuevo. A quien meten en el atajo de un empujón no se le cuenta.

### Lo que sale de las cestas

Los de atrás reciben lo mejor: al primero nunca le salen la abuela ni la paella.

| Objeto | Qué hace |
| --- | --- |
| El porrón | Deja un charco detrás |
| El abanico | Aparta a los que están cerca y se lleva lo que venga por el aire |
| El botijo | Rueda hacia delante |
| La banderilla | Busca al que va delante y le deja el volante loco un momento |
| La abuela que barre | Sale delante del primero y barre de lado a lado |
| La paella voladora | Se vuela por encima de todos |
| El desvío falso | Trampa: manda a la valla a quien venga detrás |

Ningún golpe para del todo ni se encadena con otro: después de uno, hay un segundo largo en que no te toca nada.

### Los circuitos

| Circuito | Lo suyo |
| --- | --- |
| La feria | Coches de choque sueltos, farolillos, albero |
| El puerto nevado | Bolas de nieve, muñecos, placas de hielo |
| El pueblo en fiestas | Vacas, balas de paja, barro |
| La playa | Pelotas gigantes, castillos de arena, charcos |

Las curvas, las cestas y los estorbos cambian en cada carrera. Por sorteo no se repite circuito hasta que han salido los cuatro; también se puede fijar uno.

### En la pantalla

Arriba, una tira con todos por orden de puntos: su color, lo que llevan para lanzar y, en claro, quien está fuera. Solo se reordena al acabar un tramo. Abajo a la izquierda, el tramo y los avisos, lejos del centro, que es por donde se queda uno fuera.

En el móvil, el color de tu cacharro y lo que llevas, en grande. Vibra con los golpes y al coger algo. El único botón es «Centrar». Mientras se coge aire para volver a embestir, se ve apagado.

Con el mando: «Solo con las flechas». Izquierda y derecha giran, OK lanza o empuja y Atrás pone la pausa.

## Cómo está hecho

- `src/carrera/motor.ts`: la carrera sin dibujar nada. `pista.ts`: circuitos. `objetos.ts`: qué sale de las cestas. `rivales.ts`: cómo conduce la máquina, con reglas sencillas y tres niveles.
- `src/carrera/vista.ts`, `decorado.ts` y `cacharros.ts`: el dibujo, con la misma base que el autobús (`src/autobus/lienzo.ts`). El borde de abajo de la cámara (`CAMARA`) cae justo donde se queda uno fuera (`FUERA`): si se cambia una cosa, hay que mirar la otra.
- `src/carrera/pantalla.ts`: la tele. `movil/carrera.ts`: el móvil.
- `src/autobus/menu.ts` es «¿A qué jugamos?», y `moviles.ts` mantiene abierta la página de los móviles entre juegos.
- El móvil manda la posición unas 30 veces por segundo, y casi nada si no se mueve: pueden ser ocho a la vez.
- `tests/carrera.test.ts` corre carreras enteras. En las simuladas de seis duran de 86 a 105 segundos, y en cada una salen por la valla dos o tres.

## Sin comprobar

- La fluidez en la Xiaomi con los empujones y las trampas. Sin ellos (7929471): 0,55 % de fotogramas lentos en la feria y 0,42 % en el puerto nevado, a 1920×1080.
- Varias personas con móviles de verdad: si el giro resulta cómodo y si se distingue cada uno desde el sofá.
- Un iPhone.
