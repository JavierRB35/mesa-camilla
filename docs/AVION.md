# El mundo sin paracaídas

Idea de Javi (28-12-2026): con la misma mecánica del autobús, un avión que recoge y lleva pasajeros por el mundo, con despegues, aterrizajes, GPS, niebla, vientos, vuelos tranquilos, secuestros y situaciones que den risa y nervios. Está en el inicio, en «Al volante».

## Cómo se juega

- De uno a ocho, **por turnos**, cada uno con su móvil; o uno solo con las flechas del mando y OK.
- Un turno es un viaje: despegar, volar a una ciudad, aterrizar, dejar y recoger gente, y otra vez. Dura unos tres minutos. En la sala se puede elegir «Directo», de minuto y medio.
- **Inclinando el móvil**: a los lados gira, tirando hacia uno sube y empujando baja. **Con el dedo**: se arrastra por un cuadro, y el avión va hacia ahí. En la sala se puede poner al revés.
- **Un solo botón**, enorme, que hace lo que toque: pirueta en pleno vuelo, sacar las ruedas al llegar, frenar en la pista o arrancar un motor calado. Si no toca nada, no hace nada.
- El GPS lleva **de aro en aro**. Los amarillos son la ruta y los verdes, la bajada.

### Los puntos

| Qué | Puntos |
| --- | --- |
| Pasar por un aro | 1 |
| Pasajero que llega | 1, y otro si llega contento |
| Aterrizaje «de mantequilla» | 3 |
| Buen aterrizaje | 1 |
| Resolver un secuestro | 3 |
| Resolver otro lío de a bordo | 2; si sale mal, −1 |
| Bebé a bordo y aterrizaje suave | 3; con golpe, 1 |
| Un golpe contra lo que sea | −1 |
| Aterrizar de panza | −2 |

**Aquí no se estrella nadie.** Contra un tejado, el monte o el agua, el avión da un bote. Si se acaba la pista sin haberla tocado, da otra vuelta, y a la tercera aterriza Puri.

### Lo que pasa por el camino

En cada tramo pasan dos cosas. La de fuera es la misma para todos los de la ronda; la de dentro cambia.

- **Fuera**: gansos, globos, tormenta, niebla, viento de lado o calma. En la calma asoma una avioneta con pancarta, un ovni o una ballena.
- **Dentro**: cuatro jubilados que quieren ir a Benidorm (aros morados), la tuna (hay que bailar, a un lado y a otro), el niño que quiere montaña rusa, la cabra que cambia los mandos, el loro que pone aros rosas falsos, la sopa que no se puede derramar, un motor calado y un parto.
- **En la pista** se cruza alguien de allí: el panadero en París, un camello en El Cairo, un taxi en Nueva York. Si se le da, sale volando y cae de pie.

Los secuestros son **siempre en broma**: jubilados y tuna, sin armas ni nada que recuerde a sucesos de verdad. No salen en los tramos de Nueva York.

Habla solo **Puri**, la sobrecargo. Sus frases salen por barajas: no se repite ninguna hasta que han salido todas.

### Los que miran

Desde su móvil mandan gansos, una nube negra, viento o el loro. Tardan en recargar, más cuantos más miran. No valen en la pista ni al aterrizar.

### La ayuda

- **Mucha**: el avión sigue la ruta, saca las ruedas y frena. Sin tocar nada, llega.
- **Poca** (la de serie): se vuela de verdad. Al bajar lleva un poco hacia la pista, y si hay un monte delante levanta algo el morro.
- **Nada**: no se endereza al soltar.

Si el móvil se queda sin conexión, el avión va solo hasta que vuelve.

## Cómo está hecho

| Fichero (`src/avion/`) | Qué tiene |
| --- | --- |
| `vuelo.ts` | Cómo vuela y cómo rueda. Funciones puras |
| `viaje.ts` | El turno: fases, sucesos, golpes, puntos y pasajeros. Sin dibujo. También `piloto`, el que usan las pruebas |
| `frases.ts` | Todo lo que dice Puri y lo que se lee |
| `ciudades.ts`, `mundo.ts` | Las doce ciudades, los viajes, el terreno, la ruta y los aros |
| `trozos.ts`, `obra.ts`, `obrero.ts` | El mundo se construye por cuadros de 400 m en un trabajador aparte |
| `monumentos.ts`, `bichos.ts`, `aparato.ts` | Los dibujos, hechos con código |
| `vista.ts`, `escena.ts` | La cámara y el dibujo; lo que se ve suelto |
| `pantalla.ts`, `avion.css` | La sala, los turnos y lo que se lee encima |

En el móvil, `movil/avion.ts`. Usa la misma página que el autobús y la carrera.

**Para añadir una ciudad**: una entrada en `CIUDADES`, su sitio en `SITUA`, el paisaje del camino en `CAMINOS` y un viaje en `VIAJES`. Los datos que cuenta Puri tienen que ser ciertos.

## Qué falta

- Probarlo con móviles de verdad, también iPhone, y con varias personas.
- Que Javi diga cómo se vuela y qué nombre le pone.

## Medido en la Xiaomi

Con la 1.50.1, en dos viajes enteros: entre 0,84 % y 3,18 % de fotogramas lentos por tramo. Lo peor, el último tramo a Nueva York y la llegada a El Cairo. Memoria, de 153 a 182 MB. En reposo, 0 fotogramas. Con la 1.50.3: entre 0,53 % y 2,09 %, y de 167 a 174 MB.
