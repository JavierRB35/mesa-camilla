# Prueba: la carrera de cacharros

Idea de Javi (27-12-2026): una carrera con objetos y **una sola cámara** para todos. Va en la misma aplicación aparte que [el autobús](PRUEBA-AUTOBUS.md). Los cacharros, los circuitos, los objetos y las reglas son nuestros.

## Cómo se juega

- De uno a ocho, **todos a la vez**, cada uno con su móvil. Los que falten hasta seis los lleva la máquina.
- El cacharro **acelera solo**. Se gira inclinando el móvil (o arrastrando el dedo) y se lanza **tocando la pantalla en cualquier sitio**.
- La cámara va con el primero. **Quien se sale por abajo de la pantalla pierde el tramo** y vuelve, por detrás, en el siguiente.
- Son cinco tramos, unos 20 segundos cada uno. Los tres primeros de cada tramo se llevan 3, 2 y 1 puntos, y el último tramo vale doble. Si solo queda uno en pista, el tramo es suyo.
- Se empieza con una pulsación en la tele: tres, dos, uno y ya. Quien entra con la carrera empezada corre en la siguiente.
- Si un móvil se queda sin conexión o se sale de la página, la máquina conduce por él hasta que vuelve.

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

En el móvil, el color de tu cacharro y lo que llevas, en grande. Vibra con los golpes y al coger algo. El único botón es «Centrar».

Con el mando: «Solo con las flechas». Izquierda y derecha giran, OK lanza y Atrás pone la pausa.

## Cómo está hecho

- `src/carrera/motor.ts`: la carrera sin dibujar nada. `pista.ts`: circuitos. `objetos.ts`: qué sale de las cestas. `rivales.ts`: cómo conduce la máquina, con reglas sencillas y tres niveles.
- `src/carrera/vista.ts`, `decorado.ts` y `cacharros.ts`: el dibujo, con la misma base que el autobús (`src/autobus/lienzo.ts`). El borde de abajo de la cámara (`CAMARA`) cae justo donde se queda uno fuera (`FUERA`): si se cambia una cosa, hay que mirar la otra.
- `src/carrera/pantalla.ts`: la tele. `movil/carrera.ts`: el móvil.
- `src/autobus/menu.ts` es «¿A qué jugamos?», y `moviles.ts` mantiene abierta la página de los móviles entre juegos.
- El móvil manda la posición unas 30 veces por segundo, y casi nada si no se mueve: pueden ser ocho a la vez.
- `tests/carrera.test.ts` corre carreras enteras. En las simuladas duran de 95 a 103 segundos.

## Sin comprobar

- La fluidez en la Xiaomi.
- Varias personas con móviles de verdad: si el giro resulta cómodo y si se distingue cada uno desde el sofá.
- Un iPhone.
