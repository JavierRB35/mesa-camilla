/**
 * Lo que toca dibujar. Con su artículo, para decirlo tal cual («Era una vaca»), y corto: en la
 * galería va debajo de cada dibujo. Fáciles: un solo objeto con una silueta que todos reconocen.
 * Difíciles: hacen falta más piezas o se confunden con otra cosa.
 */
export type Nivel = 'facil' | 'dificil';

const FACIL = `un árbol|una casa|un gato|un perro|un pez|una flor|el sol|la luna|una estrella|una nube|un coche|un barco|un avión|una bicicleta|un globo|una pelota|un paraguas|una silla|una mesa|una cama
una lámpara|una vela|una botella|una copa|una taza|un tenedor|una cuchara|un cuchillo|una llave|una puerta|una ventana|una escalera|un reloj|unas gafas|un sombrero|una bota|un calcetín|una camiseta|unos pantalones|un guante
una manzana|una pera|un plátano|unas uvas|una cereza|una sandía|una zanahoria|una seta|un helado|una tarta|una pizza|un huevo frito|una piruleta|un queso|un caracol|una serpiente|una araña|una mariposa|un pájaro|un pato
un conejo|una vaca|un cerdo|una oveja|un elefante|una jirafa|una tortuga|un pulpo|un cangrejo|un cactus|una montaña|una isla|un volcán|un arcoíris|un bigote|un fantasma|un robot|un cohete|un tren|un autobús
un camión|un tractor|un martillo|unas tijeras|un lápiz|un libro|una carta|un regalo|una corona|un anillo|un corazón|una guitarra|un tambor|una campana|una trompeta|una mano|un pie|una oreja|una nariz|un ojo
un diente|una calavera|un hueso|una bandera|un castillo|una iglesia|un puente|un faro|una hoguera|una cometa|un ratón|una abeja|un dado|un botón|un peine|un cepillo|una escoba|un cubo|una maceta|un ancla`;

const DIFICIL = `un molino|una paella|un jamón|unos churros|un porrón|un botijo|un abanico|unas castañuelas|un toro|una peineta|una tinaja|una sardina|una croqueta|un bocadillo|una tostada|una cafetera|una sartén|una olla|un tostador|un microondas
una lavadora|una nevera|una plancha|un ventilador|una aspiradora|un sofá|una mecedora|una bañera|un váter|una ducha|un grifo|un espejo|una almohada|una percha|un tendedero|una cremallera|una corbata|un cinturón|un bolso|una maleta
una mochila|una chancla|un bañador|una sombrilla|un flotador|una caracola|un delfín|una ballena|un tiburón|una medusa|una gamba|un cocodrilo|un camello|un canguro|un mono|un león|un pingüino|un búho|un murciélago|un erizo
una ardilla|un gallo|un pavo real|un burro|un dinosaurio|un dragón|una sirena|una bruja|un pirata|un payaso|un vampiro|una momia|un ángel|un marciano|un astronauta|un bombero|un cocinero|un futbolista|una bailarina|un torero
un helicóptero|un submarino|una moto|un patinete|un semáforo|una gasolinera|una ambulancia|una grúa|una noria|un tobogán|un columpio|un botiquín|una canoa|un velero|un paracaídas|un piano|un violín|un acordeón|un micrófono|unos auriculares
una bombilla|un enchufe|una linterna|un termómetro|una brújula|un telescopio|un imán|un candado|una tuerca|un taladro|un serrucho|una regadera|una carretilla|un turbante|un pozo|una colmena|una telaraña|un nido|una pirámide|un iglú
un cuadro|un sello|un mapa|un calendario|una calculadora|un disco|una hucha|una medalla|una diana|una raqueta|un patín|un trineo|un bolo|una canasta|una portería|un ajedrez|una baraja|un puzle|un yoyó|una peonza`;

const corta = (t: string): string[] => t.split(/[|\n]/).map((x) => x.trim()).filter(Boolean);
export const PALABRAS: Record<Nivel, string[]> = { facil: corta(FACIL), dificil: corta(DIFICIL) };

/** «una vaca» → «Vaca»: para los rótulos cortos. */
export function sinArticulo(p: string): string {
  const s = p.replace(/^(?:una?|unos|unas|el|la|los|las) /, '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** «Era una vaca», «Eran unas gafas». */
export function era(p: string): string {
  return `${/^(?:unos|unas|los|las) /.test(p) ? 'Eran' : 'Era'} ${p}`;
}

/**
 * Una palabra que no esté en `fuera` (las de esta partida) y, si se puede, que no haya salido hace
 * poco (`vistas`, de la más antigua a la más reciente). Si ya han salido todas, la más antigua.
 */
export function saca(nivel: Nivel | 'mezcla', fuera: string[], vistas: string[], rnd: () => number): string {
  const de = nivel === 'mezcla' ? (rnd() < 0.5 ? PALABRAS.facil : PALABRAS.dificil) : PALABRAS[nivel];
  const no = new Set(fuera);
  const libres = de.filter((p) => !no.has(p));
  const nuevas = libres.filter((p) => !vistas.includes(p));
  if (nuevas.length) return nuevas[Math.floor(rnd() * nuevas.length)];
  return libres.sort((a, b) => vistas.lastIndexOf(a) - vistas.lastIndexOf(b))[0];
}
