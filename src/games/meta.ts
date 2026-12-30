/** Datos de cada juego para preparar la mesa: nombre, asientos y variantes (con su frase). */
import type { GameId, VariantDef } from './types';

export interface GameMeta {
  id: GameId;
  name: string;
  min: number;
  max: number;
  /** Asientos con los que se abre la pantalla de jugadores. */
  start: number;
  blurb: string;
  variants: VariantDef[];
  /** Equipos fijos a partir de las variantes (o null). */
  teams?: (n: number, v: Record<string, string>) => number[][] | null;
  /** Comprobación de asientos (devuelve un aviso si no vale). */
  check?: (n: number, v: Record<string, string>, seats?: { kind: string }[]) => string | null;
  /** Solo personas (se juega con el móvil de cada uno). */
  humansOnly?: boolean;
  /** La máquina no juega, haya móviles o no. */
  noMachine?: boolean;
  /** Las personas juegan siempre con su móvil (la máquina puede rellenar asientos). */
  phones?: boolean;
  /** Grupo en el que sale en el inicio. */
  family: FamilyId;
  /** `false`: la partida rápida no cambia nada en este juego y no se ofrece la regla «Duración». */
  quick?: false;
  /** Lo que dice la regla «Duración» con la partida rápida, si no son unos 15 minutos. */
  quickHelp?: (v: Record<string, string>) => string;
}

/**
 * Grupos del inicio, en orden. Para un juego nuevo basta con ponerle su `family`; si no encaja en
 * ninguno, se añade aquí otro grupo. Todos caben a la vista: la rejilla se adapta al número de juegos.
 */
export type FamilyId = 'aventura' | 'todos' | 'tablero' | 'fichas' | 'cartas' | 'salon';
export const FAMILIES: { id: FamilyId; name: string }[] = [
  { id: 'aventura', name: 'La aventura' },
  { id: 'tablero', name: 'De tablero' },
  { id: 'fichas', name: 'Fichas y dados' },
  { id: 'cartas', name: 'Cartas' },
  { id: 'todos', name: 'Todos a una' },
  { id: 'salon', name: 'De salón' },
];

const SI_NO = [
  { value: 'si', label: 'Sí' },
  { value: 'no', label: 'No' },
];

const escenario = {
  key:'escena', label:'Escenario', help:'Elige el lugar o deja que la mesa te sorprenda.',
  options:[{value:'azar',label:'Al azar'},{value:'plaza',label:'La plaza'},{value:'cocina',label:'Cocina de pueblo'},{value:'tienda',label:'Ultramarinos'}], def:'azar',
};

export const GAMES: GameMeta[] = [
  {
    id: 'aventura',
    quick: false,
    family: 'aventura',
    name: 'El robo de los 52 domingos',
    min: 1,
    max: 6,
    start: 2,
    blurb: 'Una aventura de misterio en ocho capítulos. Para uno o para toda la familia.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'El móvil es el mando, y cada uno tiene una parte de los datos: hay que contárselos en voz alta.', options: SI_NO, def: 'no' },
    ],
    noMachine: true,
    check: (_n, _v, seats) => (seats?.some((s) => s.kind === 'maquina') ? 'En la aventura solo juegan personas.' : null),
  },
  {
    id: 'parchis',
    family: 'tablero',
    name: 'Parchís',
    min: 2,
    max: 6,
    start: 4,
    blurb: 'De 4 o de 6. El juego estrella.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Cada uno tira el dado desde su móvil y elige allí qué ficha mueve. Sin instalar nada.', options: SI_NO, def: 'no' },
      { key: 'tablero', label: 'Tablero', help: 'El de 6 es un hexágono para 5 o 6 jugadores.', options: [{ value: '4', label: 'De 4' }, { value: '6', label: 'De 6' }], def: '4', when: (n) => n <= 4 },
      { key: 'parejas', label: 'Por parejas', help: 'Colores enfrentados juegan juntos; al acabar, mueves las del compañero.', options: SI_NO, def: 'no', when: (n) => n === 4 || n === 6 },
      { key: 'dados', label: 'Dados', help: 'Con dos: se mueven dos fichas o una con la suma; se sale con un 5 o sumando 5.', options: [{ value: '1', label: 'Uno' }, { value: '2', label: 'Dos' }], def: '1' },
      { key: 'seisSiete', label: 'El 6 cuenta 7', help: 'Cuando ya no te quedan fichas en casa.', options: SI_NO, def: 'si' },
      { key: 'tresSeises', label: 'Tres seises', help: 'Castigo al sacar tres seises seguidos.', options: [{ value: 'casa', label: 'Ficha a casa' }, { value: 'turno', label: 'Pierde el turno' }], def: 'casa' },
      { key: 'meta', label: 'Entrada en meta', help: 'Con rebote, lo que sobra se cuenta hacia atrás.', options: [{ value: 'exacta', label: 'Cuenta exacta' }, { value: 'rebote', label: 'Rebote' }], def: 'exacta' },
      { key: 'abrirBarrera', label: 'Abrir barrera con un 6', help: 'Quien tiene barrera y saca un 6 debe abrirla.', options: [{ value: 'si', label: 'Obligatorio' }, { value: 'no', label: 'Libre' }], def: 'si' },
      { key: 'seguroBarrera', label: 'Dos colores en un seguro', help: 'Si dos fichas distintas en un seguro cierran el paso.', options: [{ value: 'no', label: 'No hacen barrera' }, { value: 'si', label: 'Hacen barrera' }], def: 'no' },
      { key: 'premios', label: 'Premios de 20 y 10', help: 'Al comer se cuentan 20; al meter en meta, 10.', options: SI_NO, def: 'si' },
    ],
    teams: (n, v) => (v.parejas === 'si' && (n === 4 || n === 6) ? Array.from({ length: n / 2 }, (_, i) => [i, i + n / 2]) : null),
  },
  {
    id: 'oca',
    family: 'tablero',
    name: 'La Oca',
    min: 2,
    max: 6,
    start: 3,
    blurb: 'De oca a oca. Pura suerte.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'El móvil es el cubilete: cada uno tira desde el suyo y la ficha avanza en la tele. Sin instalar nada.', options: SI_NO, def: 'no' },
      { key: 'equipos', label: 'Equipos', help: 'Varios comparten ficha y tiran por turnos.', options: [{ value: 'no', label: 'Cada uno la suya' }, { value: '2', label: 'Equipos de 2' }, { value: '3', label: 'Equipos de 3' }], def: 'no', when: (n) => n >= 4 },
      { key: 'fichas', label: 'Fichas', help: 'Con varias, eliges cuál mueves. Dos tuyas en la misma casilla hacen barrera: los demás no pasan, rebotan y cuentan hacia atrás. Gana quien las lleva todas al jardín.', options: [{ value: '1', label: 'Una' }, { value: '2', label: 'Dos' }, { value: '3', label: 'Tres' }, { value: '4', label: 'Cuatro' }], def: '1' },
      { key: 'mover', label: 'Mover la ficha', help: 'Tras tirar, la tele enseña en qué casilla caes y tú mueves la ficha. O que ande sola.', options: [{ value: 'yo', label: 'La mueves tú' }, { value: 'sola', label: 'Anda sola' }], def: 'yo' },
      { key: 'dados', label: 'Dados', help: 'Se avanza la suma de los dados.', options: [{ value: '2', label: 'Dos' }, { value: '1', label: 'Uno' }], def: '2' },
      { key: 'primera', label: 'Primera tirada', help: 'Con 6 + 3 a la 26 y con 5 + 4 a la 53.', options: [{ value: 'no', label: 'Normal' }, { value: 'si', label: '6+3 y 5+4' }], def: 'no' },
      { key: 'pozo', label: 'Pozo', help: 'Cuánto se queda quien cae en el pozo.', options: [{ value: 'rescate', label: 'Hasta que le rescaten' }, { value: '2', label: '2 turnos' }], def: 'rescate' },
      { key: 'carcel', label: 'Cárcel', help: 'Turnos sin tirar en la cárcel.', options: [{ value: '2', label: '2 turnos' }, { value: '3', label: '3 turnos' }, { value: 'rescate', label: 'Hasta que le rescaten' }], def: '2' },
      { key: 'posada', label: 'Posada', help: 'Turnos sin tirar en la posada.', options: [{ value: '1', label: '1 turno' }, { value: '2', label: '2 turnos' }], def: '1' },
      { key: 'muerte', label: 'Muerte', help: 'Adónde vuelve quien cae en la calavera.', options: [{ value: 'uno', label: 'A la casilla 1' }, { value: 'oca', label: 'A la última oca' }], def: 'uno' },
      { key: 'llegada', label: 'Llegada a la 63', help: 'Con rebote, lo que sobra se cuenta hacia atrás.', options: [{ value: 'rebote', label: 'Con rebote' }, { value: 'pasar', label: 'Basta con llegar' }], def: 'rebote' },
      { key: 'puentes', label: 'Puentes', help: 'Adónde lleva cada puente.', options: [{ value: 'ida', label: 'Del 6 al 12 y del 12 al 6' }, { value: 'doce', label: 'Los dos al 12' }], def: 'ida' },
    ],
    teams: (n, v) => {
      const k = Number(v.equipos);
      if (!k || n < 4) return null;
      const t: number[][] = [];
      for (let i = 0; i < n; i += k) t.push(Array.from({ length: Math.min(k, n - i) }, (_, j) => i + j));
      return t;
    },
  },
  {
    id: 'hotel',
    family: 'tablero',
    name: 'Pensión completa',
    min: 2,
    max: 6,
    start: 4,
    blurb: 'Compra pueblos, levanta hoteles y cobra por noches.',
    quickHelp: (v) => (v.partida === 'uno' ? 'La recta final empieza antes, en la ronda 7. Una media hora si sois cuatro.' : 'Dos vueltas. Unos 25 minutos si sois cuatro.'),
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'El móvil es el mando y guarda los sobres de las subastas. El tablero se ve en la tele. Sin instalar nada.', options: SI_NO, def: 'si' },
      { key: 'partida', label: 'Cómo acaba', help: 'Por vueltas: corta, gana quien más tenga. Hasta que quede uno: larga, unos 50 minutos con cuatro y una hora y cuarto con seis.', options: [{ value: 'vueltas', label: 'Por vueltas' }, { value: 'uno', label: 'Hasta que quede uno' }], def: 'vueltas' },
      { key: 'vueltas', label: 'Vueltas', help: 'La partida acaba cuando alguien completa estas vueltas y termina la ronda. Con tres, unos 40 minutos si sois cuatro.', options: [{ value: '3', label: 'Tres' }, { value: '2', label: 'Dos' }, { value: '4', label: 'Cuatro' }], def: '3', when: (_n, v) => v.partida !== 'uno' },
      { key: 'lecciones', label: 'Explicar cada cosa', help: 'El narrador explica cada cosa cuando le pasa a alguien, hasta que esa persona pulsa «Ya lo sé». Con No, no explica nada. Se recuerda.', options: SI_NO, def: 'si', keep: true },
      { key: 'crudo', label: 'Capitalismo descarnado', help: 'Subastas de tus pueblos, si te gusta la puja, obras con becarios que a veces se caen, préstamos, Hacienda y sobres al inspector.', options: SI_NO, def: 'si' },
      { key: 'corrupcion', label: 'Corrupción inmobiliaria', help: 'Sobres al concejal, soplos, un aeropuerto sin aviones, tarjetas opacas y cuñados. Todo inventado. Alarga la partida unos minutos.', options: SI_NO, def: 'si' },
      { key: 'socios', label: 'Sociedades', help: 'Si duermes en el hotel de otro, puedes proponerle comprar la mitad: obras y noches, a medias.', options: SI_NO, def: 'si', when: (n) => n >= 5 },
      { key: 'retos', label: 'Retos en la mesa', help: 'De vez en cuando, todos imitáis algo y votáis al mejor. Hacen falta tres personas.', options: SI_NO, def: 'si', when: (n) => n >= 3 },
    ],
  },
  {
    id: 'damas',
    family: 'tablero',
    name: 'Damas',
    min: 2,
    max: 6,
    start: 2,
    blurb: 'Damas españolas, con dama larga.',
    variants: [
      { key: 'modo', label: 'Con más de dos', help: 'Equipos que se turnan cada jugada, o el ganador sigue y el que pierde cede el sitio.', options: [{ value: 'rey', label: 'Rey de la mesa' }, { value: 'equipos', label: 'Dos equipos' }], def: 'rey', when: (n) => n > 2 },
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Cada uno ve el tablero en su móvil, con sus fichas abajo, y mueve desde ahí. Sin instalar nada.', options: SI_NO, def: 'no' },
      { key: 'dama', label: 'Dama', help: 'La larga corre toda la diagonal; la corta, de una en una.', options: [{ value: 'larga', label: 'Larga' }, { value: 'corta', label: 'Corta' }], def: 'larga' },
      { key: 'tablero', label: 'Tablero', help: 'Internacional: 10 × 10, 20 fichas, el peón también come hacia atrás.', options: [{ value: '8', label: '8 × 8' }, { value: '10', label: 'Internacional' }], def: '8' },
      { key: 'captura', label: 'Captura', help: 'Hay que comer siempre; libre: no hace falta la que más come (para niños).', options: [{ value: 'maxima', label: 'La que más come' }, { value: 'libre', label: 'Libre' }], def: 'maxima' },
      { key: 'formas', label: 'Fichas', help: 'Con las formas de los jugadores, o de boj y nogal.', options: [{ value: 'no', label: 'Boj y nogal' }, { value: 'si', label: 'Formas de jugador' }], def: 'no' },
    ],
  },
  {
    id: 'domino',
    family: 'fichas',
    name: 'Dominó',
    min: 2,
    max: 6,
    start: 4,
    blurb: 'Solo, en pareja o con toda la familia.',
    variants: [
      { key: 'modo', label: 'Modalidad', help: 'Parejas (4), individual (2 a 4) o doble nueve (4 a 6).', options: [{ value: 'parejas', label: 'Por parejas' }, { value: 'individual', label: 'Individual' }, { value: 'nueve', label: 'Doble nueve' }], def: 'parejas' },
      { key: 'parejasNueve', label: 'Doble nueve por parejas', help: 'Con 4 o 6, por parejas enfrentadas.', options: SI_NO, def: 'si', when: (n, v) => v.modo === 'nueve' && (n === 4 || n === 6) },
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Cada persona ve sus fichas solo en su móvil y juega desde ahí. La mesa se ve en la tele. Sin instalar nada.', options: SI_NO, def: 'no' },
      { key: 'vista', label: 'Fichas', help: 'La cortinilla oculta la mano hasta pulsar OK. Los demás deben apartar la vista.', options: [{ value: 'abierta', label: 'A la vista' }, { value: 'cortinilla', label: 'Cortinilla' }], def: 'abierta', when: (_n, v) => v.movil !== 'si' },
      { key: 'meta', label: 'Puntos para ganar', help: 'La partida rápida va a 50.', options: [{ value: '100', label: '100' }, { value: '150', label: '150' }, { value: '50', label: '50' }], def: '100' },
      { key: 'cierrePropias', label: 'Contar las propias en el cierre', help: 'En el cierre, sumar también las fichas de la pareja ganadora.', options: SI_NO, def: 'si' },
    ],
    teams: (n, v) => {
      if (v.modo === 'parejas' && n === 4) return [[0, 2], [1, 3]];
      if (v.modo === 'nueve' && v.parejasNueve !== 'no' && n === 6) return [[0, 3], [1, 4], [2, 5]];
      if (v.modo === 'nueve' && v.parejasNueve !== 'no' && n === 4) return [[0, 2], [1, 3]];
      return null;
    },
    check: (n, v) => {
      if (v.modo === 'parejas' && n !== 4) return 'Por parejas hacen falta 4 jugadores. Cambia la modalidad o los asientos.';
      if (v.modo === 'individual' && n > 4) return 'Individual con pozo es de 2 a 4 jugadores.';
      if (v.modo === 'nueve' && n < 4) return 'El doble nueve es de 4 a 6 jugadores.';
      return null;
    },
  },
  {
    id: 'raya',
    family: 'tablero',
    name: 'Cuatro en raya',
    min: 2,
    max: 6,
    start: 2,
    blurb: 'Y el tres en raya de aperitivo.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Toca una columna o casilla en el móvil, mira la selección en la tele y confirma con el botón central. Sin instalar nada.', options: SI_NO, def: 'no' },
      { key: 'modo', label: 'Juego', help: 'Grande para tres: 9 × 7 con tres colores.', options: [{ value: 'cuatro', label: 'Cuatro en raya' }, { value: 'tres', label: 'Tres en raya' }, { value: 'cinco', label: 'Cinco en raya' }, { value: 'grande', label: 'Grande para tres' }], def: 'cuatro' },
      { key: 'reparto', label: 'Con más de dos', help: 'Todos contra todos, equipos que se turnan, o el ganador sigue.', options: [{ value: 'liguilla', label: 'Liguilla' }, { value: 'rey', label: 'Rey de la mesa' }, { value: 'equipos', label: 'Equipos' }], def: 'liguilla', when: (n, v) => n > 2 && !(v.modo === 'grande' && n === 3) },
    ],
  },
  {
    id: 'bingo',
    family: 'salon',
    name: 'Bingo',
    min: 2,
    max: 6,
    start: 4,
    blurb: 'Línea y bingo, con cantos de la abuela.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Cada persona tiene su cartón en el móvil: escanea su código, tacha y canta. Sin instalar nada.', options: SI_NO, def: 'no' },
      { key: 'cartones', label: 'Cartones por jugador', help: 'Uno o dos cartones cada uno.', options: [{ value: '1', label: 'Uno' }, { value: '2', label: 'Dos' }], def: '1' },
      { key: 'premios', label: 'Premios', help: 'Primero línea y al final bingo (cartón completo).', options: [{ value: 'linea-bingo', label: 'Línea y bingo' }, { value: 'linea-dos-bingo', label: 'Línea, dos líneas y bingo' }], def: 'linea-bingo' },
      { key: 'marcar', label: 'Marcar', help: 'Con OK, el foco salta a cada cartón que tiene el número.', options: [{ value: 'auto', label: 'Automático' }, { value: 'ok', label: 'Con OK' }], def: 'auto', when: (_n, v) => v.movil !== 'si' },
      { key: 'cantor', label: 'Cantor', help: 'Automático: saca una bola cada 8 s (OK lo pausa).', options: [{ value: 'manual', label: 'Por turnos' }, { value: 'auto', label: 'Automático' }], def: 'manual', when: (_n, v) => v.movil !== 'si' },
      { key: 'cantos', label: 'Cantos de la abuela', help: '«La niña bonita», «los dos patitos»…', options: SI_NO, def: 'si' },
      { key: 'prendas', label: 'Prendas de sobremesa', help: 'Quien no gane, friega los platos… o canta.', options: SI_NO, def: 'si' },
    ],
  },
  {
    id: 'flota',
    quick: false,
    family: 'tablero',
    name: 'Hundir la flota',
    min: 2,
    max: 2,
    start: 2,
    blurb: 'Agua, tocado y hundido. Con el móvil, cada uno esconde su flota.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Cada uno coloca y ve su flota en su móvil y dispara desde ahí. Hace falta si juegan dos personas.', options: SI_NO, def: 'si' },
      { key: 'repetir', label: 'Repetir al acertar', help: 'Quien toca o hunde un barco vuelve a disparar.', options: SI_NO, def: 'si' },
      { key: 'tocar', label: 'Barcos que se tocan', help: 'Si se pueden poner barcos pegados. Lo normal es que no.', options: SI_NO, def: 'no' },
    ],
    check: (_n, v, seats) => {
      const people = (seats ?? []).filter((s) => s.kind === 'persona').length;
      if (people === 0) return 'Tiene que jugar al menos una persona.';
      if (people === 2 && v.movil !== 'si') return 'Entre dos personas, cada uno necesita su móvil para esconder su flota. Activa «Cada uno con su móvil».';
      return null;
    },
  },
  {
    id: 'mentiroso',
    quick: false,
    family: 'fichas',
    name: 'El Mentiroso',
    min: 2,
    max: 6,
    start: 3,
    blurb: 'Dados de póquer, un cubilete y mucha cara. Con el móvil de cada uno.',
    variants: [],
    humansOnly: true,
  },
  {
    id: 'poker',
    quick: false,
    family: 'fichas',
    name: 'Póker de dados',
    min: 2,
    max: 6,
    start: 3,
    blurb: 'Cinco dados y tres tiradas: gana la mejor jugada.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'El móvil es el cubilete: cada uno tira y aparta sus dados desde el suyo. Sin instalar nada.', options: SI_NO, def: 'no' },
      { key: 'manos', label: 'Manos para ganar', help: 'Gana la partida quien llegue antes a estas manos.', options: [{ value: '3', label: '3 manos' }, { value: '5', label: '5 manos' }, { value: '7', label: '7 manos' }], def: '3' },
      { key: 'tiradas', label: 'Tiradas por turno', help: 'Con dos, la partida va más rápida.', options: [{ value: '3', label: 'Tres' }, { value: '2', label: 'Dos' }], def: '3' },
    ],
  },
  {
    id: 'escoba',
    family: 'cartas',
    name: 'Escoba',
    min: 2,
    max: 4,
    start: 2,
    blurb: 'Suma 15 con la mesa y llévatela. Con baraja española.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Cada uno ve sus cartas solo en su móvil y juega desde ahí. La mesa se ve en la tele. Sin instalar nada.', options: SI_NO, def: 'no' },
      { key: 'vista', label: 'Cartas', help: 'La cortinilla oculta la mano hasta pulsar OK. Los demás deben apartar la vista.', options: [{ value: 'abierta', label: 'A la vista' }, { value: 'cortinilla', label: 'Cortinilla' }], def: 'abierta', when: (_n, v) => v.movil !== 'si' },
      { key: 'parejas', label: 'Por parejas', help: 'Con 4, por parejas enfrentadas.', options: SI_NO, def: 'si', when: (n) => n === 4 },
      { key: 'meta', label: 'Puntos para ganar', help: 'La partida corta va a 15.', options: [{ value: '15', label: '15' }, { value: '21', label: '21' }], def: '15' },
      { key: 'sietes', label: 'Contar los sietes', help: 'Un punto más para quien junte más sietes.', options: SI_NO, def: 'si' },
    ],
  },
  {
    id: 'cinquillo',
    family: 'cartas',
    name: 'Cinquillo',
    min: 3,
    max: 5,
    start: 4,
    blurb: 'Del cinco hacia arriba y hacia abajo. El primero sin cartas gana.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Cada uno ve sus cartas solo en su móvil y juega desde ahí. Las filas se ven en la tele. Sin instalar nada.', options: SI_NO, def: 'no' },
      { key: 'vista', label: 'Cartas', help: 'La cortinilla oculta la mano hasta pulsar OK. Los demás deben apartar la vista.', options: [{ value: 'abierta', label: 'A la vista' }, { value: 'cortinilla', label: 'Cortinilla' }], def: 'abierta', when: (_n, v) => v.movil !== 'si' },
      { key: 'rondas', label: 'Rondas para ganar', help: 'Gana la partida quien gane antes estas rondas.', options: [{ value: '3', label: '3 rondas' }, { value: '1', label: '1 ronda' }, { value: '5', label: '5 rondas' }], def: '3' },
    ],
  },
  {
    id: 'siete',
    family: 'cartas',
    name: 'Siete y media',
    min: 2,
    max: 6,
    start: 4,
    blurb: 'Acércate a siete y media sin pasarte. Con garbanzos.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Cada uno ve su carta tapada en su móvil y pide desde ahí. La mesa se ve en la tele. Sin instalar nada.', options: SI_NO, def: 'no' },
      { key: 'banca', label: 'Banca', help: 'La mesa lleva siempre la banca, o la banca pasa a quien gana con siete y media de dos cartas.', options: [{ value: 'mesa', label: 'La lleva la mesa' }, { value: 'pasa', label: 'Pasa de mano' }], def: 'mesa' },
      { key: 'garbanzos', label: 'Garbanzos', help: 'Los que tiene cada uno al empezar. Son de mentira.', options: [{ value: '20', label: '20' }, { value: '40', label: '40' }], def: '20' },
      { key: 'manos', label: 'Manos', help: 'Al acabar, gana quien tenga más garbanzos.', options: [{ value: '8', label: '8 manos' }, { value: '5', label: '5 manos' }, { value: '12', label: '12 manos' }], def: '8' },
    ],
  },
  {
    id: 'burro',
    family: 'cartas',
    name: 'El Burro',
    min: 3,
    max: 6,
    start: 4,
    blurb: 'Junta cuatro iguales y pulsa «¡Burro!». El último, burro.',
    phones: true,
    variants: [
      { key: 'partida', label: 'Partida', help: 'Larga: hasta completar B-U-R-R-O. Corta: todos empiezan ya con B-U.', options: [{ value: 'larga', label: 'Larga' }, { value: 'corta', label: 'Corta' }], def: 'larga' },
    ],
  },
  {
    id: 'pocha',
    family: 'cartas',
    name: 'La Pocha',
    min: 3,
    max: 6,
    start: 4,
    blurb: 'Di cuántas bazas harás y acierta. Sube y baja una carta cada ronda.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Cada uno ve sus cartas solo en su móvil y pide y juega desde ahí. La mesa se ve en la tele. Sin instalar nada.', options: SI_NO, def: 'no' },
      { key: 'vista', label: 'Cartas', help: 'La cortinilla oculta la mano hasta pulsar OK. Los demás deben apartar la vista.', options: [{ value: 'abierta', label: 'A la vista' }, { value: 'cortinilla', label: 'Cortinilla' }], def: 'cortinilla', when: (_n, v) => v.movil !== 'si' },
      { key: 'rondas', label: 'Rondas', help: 'Sube de una carta hasta el máximo y vuelve a bajar, o solo sube.', options: [{ value: 'subebaja', label: 'Sube y baja' }, { value: 'sube', label: 'Solo sube' }], def: 'subebaja' },
      { key: 'cuadrar', label: 'Que no cuadre', help: 'El último en pedir no puede hacer que la suma de lo pedido sea igual a las cartas de la ronda.', options: SI_NO, def: 'si' },
      { key: 'montar', label: 'Montar', help: 'Además de asistir al palo, hay que ganar la baza si se puede y, sin el palo, fallar con triunfo.', options: SI_NO, def: 'no' },
    ],
  },
  {
    id: 'chinchon',
    family: 'cartas',
    name: 'Chinchón',
    min: 2,
    max: 4,
    start: 3,
    blurb: 'Tríos y escaleras. Cierra antes que nadie.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Cada uno ve sus cartas solo en su móvil y juega desde ahí. La mesa se ve en la tele. Sin instalar nada.', options: SI_NO, def: 'no' },
      { key: 'vista', label: 'Cartas', help: 'La cortinilla oculta la mano hasta pulsar OK. Los demás deben apartar la vista.', options: [{ value: 'abierta', label: 'A la vista' }, { value: 'cortinilla', label: 'Cortinilla' }], def: 'abierta', when: (_n, v) => v.movil !== 'si' },
      { key: 'limite', label: 'Límite de puntos', help: 'Quien pase de aquí queda fuera.', options: [{ value: '100', label: '100' }, { value: '50', label: '50' }], def: '100' },
      { key: 'comodines', label: 'Con comodines', help: 'Dos comodines que valen por cualquier carta. Sueltos suman 25.', options: SI_NO, def: 'no' },
      { key: 'reenganche', label: 'Reenganche', help: 'Quien queda fuera vuelve una vez, con los puntos del que va peor.', options: SI_NO, def: 'si' },
    ],
  },
  {
    id: 'tute',
    family: 'cartas',
    name: 'Tute y Brisca',
    min: 2,
    max: 4,
    start: 2,
    blurb: 'Bazas, triunfo y cantes. A dos o por parejas.',
    variants: [
      { key: 'modo', label: 'Juego', help: 'Tute: se asiste y se canta. Brisca: tres cartas y se tira cualquiera.', options: [{ value: 'tute', label: 'Tute' }, { value: 'brisca', label: 'Brisca' }], def: 'tute' },
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Cada uno ve sus cartas solo en su móvil y juega desde ahí. La mesa se ve en la tele. Sin instalar nada.', options: SI_NO, def: 'no' },
      { key: 'vista', label: 'Cartas', help: 'La cortinilla oculta la mano hasta pulsar OK. Los demás deben apartar la vista.', options: [{ value: 'abierta', label: 'A la vista' }, { value: 'cortinilla', label: 'Cortinilla' }], def: 'abierta', when: (_n, v) => v.movil !== 'si' },
      { key: 'manos', label: 'Partida', help: 'Gana quien gane antes estas manos.', options: [{ value: '2', label: 'A 2 manos' }, { value: '1', label: 'A 1 mano' }, { value: '3', label: 'A 3 manos' }], def: '2' },
    ],
    check: (n) => (n === 3 ? 'Se juega a dos, o a cuatro por parejas (los de enfrente van juntos).' : null),
    teams: (n) => (n === 4 ? [[0, 2], [1, 3]] : null),
  },
  {
    id: 'chinas',
    quick: false,
    family: 'tablero',
    name: 'Damas chinas',
    min: 2,
    max: 6,
    start: 2,
    blurb: 'Saltos encadenados por la estrella.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'El móvil hace de mando: eliges ficha y destino y la tele lo señala. Sin instalar nada.', options: SI_NO, def: 'no' },
    ],
    check: (n) => (n === 5 ? 'Se juega a 2, 3, 4 o 6: con 5 una punta se quedaría sin rival enfrente.' : null),
  },
  {
    id: 'tarta',
    quick: false,
    family: 'salon',
    name: 'La tarta del saber',
    min: 2,
    max: 6,
    start: 4,
    blurb: 'Preguntas para todos a la vez. Con el móvil de cada uno.',
    variants: [
      { key: 'partida', label: 'Partida', help: 'Corta: gana quien tenga más porciones al acabar las preguntas. Completa: las seis porciones y una pregunta final.', options: [{ value: '20', label: 'Corta (20 preguntas)' }, { value: '12', label: 'Muy corta (12)' }, { value: 'completa', label: 'Tarta completa' }], def: '20' },
      { key: 'nivel', label: 'Preguntas', help: 'Los peques pueden jugar con dos respuestas en vez de cuatro: cada uno lo elige en su móvil.', options: [{ value: 'mezcla', label: 'Mezcladas' }, { value: 'facil', label: 'Fáciles' }, { value: 'dificil', label: 'Difíciles' }], def: 'mezcla' },
    ],
    humansOnly: true,
  },
  {
    id: 'ciegas',
    family: 'salon',
    name: 'A ciegas',
    min: 3,
    max: 6,
    start: 4,
    blurb: 'Dibuja sin ver lo que haces y que lo adivinen.',
    quickHelp: (v) => (v.modo === 'ciegas' ? 'Una sola ronda a ciegas. Unos 4 minutos si sois cuatro.' : v.modo === 'loco' ? 'Un turno del lápiz loco para cada uno. Unos 4 minutos si sois cuatro.' : 'Una ronda a ciegas y el lápiz loco. Unos 7 minutos si sois cuatro.'),
    variants: [
      { key: 'modo', label: 'Modalidad', help: 'A ciegas: no ves tu dibujo. El lápiz loco: lo ves en la tele, pero no te obedece.', options: [{ value: 'todo', label: 'Las dos' }, { value: 'ciegas', label: 'Solo a ciegas' }, { value: 'loco', label: 'Solo el lápiz loco' }], def: 'todo' },
      { key: 'rondas', label: 'Rondas', help: 'Dibujos que hace cada uno. Con «Las dos», uno más con el lápiz loco.', options: [{ value: '3', label: 'Tres' }, { value: '2', label: 'Dos' }, { value: '1', label: 'Una' }], def: '3' },
      { key: 'nivel', label: 'Objetos', help: 'Fáciles: una casa, un gato, un paraguas. Difíciles: un botijo, una lavadora, un pirata.', options: [{ value: 'mezcla', label: 'Mezclados' }, { value: 'facil', label: 'Fáciles' }, { value: 'dificil', label: 'Difíciles' }], def: 'mezcla' },
      { key: 'tiempo', label: 'Tiempo para dibujar', help: 'Para dibujar a ciegas. Si todos acaban antes, no hace falta esperar.', options: [{ value: '45', label: '45 segundos' }, { value: '30', label: '30 segundos' }, { value: '60', label: '60 segundos' }], def: '45', when: (_n, v) => v.modo !== 'loco' },
    ],
    humansOnly: true,
  },
  {
    id: 'aeropuerto',
    family: 'salon',
    name: 'Última llamada',
    min: 2,
    max: 6,
    start: 4,
    blurb: 'Llevad un aeropuerto entre todos y a gritos.',
    quickHelp: () => 'Tres turnos de minuto y medio. Unos 7 minutos.',
    variants: [
      { key: 'dificultad', label: 'Dificultad', help: 'Tranquilo: más tiempo y avisos claros. Caos: menos tiempo y casi todo son pistas.', options: [{ value: 'normal', label: 'Normal' }, { value: 'tranquilo', label: 'Tranquilo' }, { value: 'caos', label: 'Caos' }], def: 'normal' },
      { key: 'jornada', label: 'Jornada', help: 'Cinco turnos de dos minutos son un cuarto de hora. Tres, unos nueve minutos.', options: [{ value: 'entera', label: 'Cinco turnos' }, { value: 'media', label: 'Tres turnos' }], def: 'entera' },
    ],
    humansOnly: true,
  },
  {
    id: 'ahorcado',
    family: 'salon',
    name: 'Ahorcado',
    min: 1,
    max: 6,
    start: 3,
    blurb: 'Letra a letra, antes de que se complete la figura.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Cada uno elige su letra en un abecedario grande en su móvil. Sin instalar nada.', options: SI_NO, def: 'no' },
      { key: 'modo', label: 'Modo', help: 'Por turnos con puntos, o todos a una contra la figura.', options: [{ value: 'turnos', label: 'Por turnos' }, { value: 'juntos', label: 'Todos a una' }], def: 'turnos' },
      { key: 'fallos', label: 'Fallos', help: 'Cuántos fallos completan la figura.', options: ['6', '8', '10'].map((value) => ({ value, label: `${value} fallos` })), def: '8' },
      { key: 'tema', label: 'Tema', help: 'De qué son las palabras.', options: [{ value: 'variado', label: 'Variado' }, { value: 'comida', label: 'Comida' }, { value: 'animales', label: 'Animales' }, { value: 'casa', label: 'La casa' }, { value: 'pueblos', label: 'Fiestas y pueblo' }, { value: 'oficios', label: 'Oficios' }, { value: 'viaje', label: 'España' }, { value: 'mar', label: 'El mar' }], def: 'variado' },
      { key: 'largo', label: 'Palabras', help: 'Cortas (hasta 5 letras), largas (7 o más) o de todo.', options: [{ value: 'todas', label: 'De todo' }, { value: 'corta', label: 'Cortas' }, { value: 'larga', label: 'Largas' }], def: 'todas' },
      { key: 'palabras', label: 'Partida', help: 'Cuántas palabras tiene la partida.', options: ['3', '5', '8'].map((value) => ({ value, label: `${value} palabras` })), def: '5' },
    ],
  },
  {
    id: 'impostor',
    family: 'salon',
    name: 'El Impostor',
    min: 3,
    max: 6,
    start: 4,
    blurb: 'Todos saben la palabra menos uno. ¿Quién disimula?',
    humansOnly: true,
    variants: [
      { key: 'rondas', label: 'Rondas', help: 'Gana quien tenga más puntos al acabar.', options: [{ value: '5', label: '5' }, { value: '3', label: '3' }, { value: '8', label: '8' }], def: '5' },
      { key: 'vueltas', label: 'Vueltas de pistas', help: 'Cuántas pistas dice cada uno antes de votar.', options: [{ value: '1', label: 'Una' }, { value: '2', label: 'Dos' }], def: '1' },
    ],
  },
  {
    id: 'partidas',
    quick: false,
    family: 'todos', name: 'Palabras partidas', min: 1, max: 6, start: 4,
    blurb: 'Une dos fragmentos para formar una palabra de la lista.',
    variants: [{ key: 'movil', label: 'Cada uno con su móvil', help: 'Todos a la vez desde el móvil o por turnos con el mando.', options: SI_NO, def: 'no' }],
  },
  {
    id: 'mercado',
    quick: false,
    family: 'todos', name: 'El mercadillo', min: 1, max: 6, start: 4,
    blurb: 'Encuentra los objetos de la lista y toca cada uno.',
    variants: [escenario, { key: 'movil', label: 'Cada uno con su móvil', help: 'Todos a la vez desde el móvil o por turnos con el mando.', options: SI_NO, def: 'no' }],
  },
  {
    id: 'diferencias',
    quick: false,
    family: 'todos', name: 'Las siete diferencias', min: 1, max: 6, start: 4,
    blurb: 'Compara los dos dibujos. Toca cualquier lado de cada pareja diferente.',
    variants: [escenario, { key: 'movil', label: 'Cada uno con su móvil', help: 'Todos a la vez desde el móvil o por turnos con el mando.', options: SI_NO, def: 'no' }],
  },
  {
    id: 'cuenta', family: 'todos', name: 'La cuenta de la vieja', min: 1, max: 6, start: 4,
    blurb: 'Toca dos números que sumen lo que pide la tele.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Todos a la vez desde el móvil o por turnos con el mando.', options: SI_NO, def: 'no' },
      { key: 'nivel', label: 'Cuentas', help: 'Fácil: sumar 10, 12 o 15 con 10 números. Media: 20 a 40 con 16. Difícil: 50, 75 o 100 con 20.', options: [{ value: 'facil', label: 'Fáciles' }, { value: 'media', label: 'Medias' }, { value: 'dificil', label: 'Difíciles' }], def: 'facil' },
      { key: 'rondas', label: 'Campeonato', help: 'Varias rondas seguidas; gana quien más sume al final.', options: [{ value: '1', label: 'Una ronda' }, { value: '3', label: '3 rondas' }, { value: '5', label: '5 rondas' }], def: '1' },
      { key: 'oro', label: 'Pareja de oro', help: 'En cada ronda hay una pareja escondida que vale 3 puntos.', options: SI_NO, def: 'si' },
    ],
  },
  {
    id: 'oveja', family: 'todos', name: 'Cada oveja con su pareja', min: 1, max: 6, start: 4,
    blurb: 'Toca los dos dibujos iguales. Alguno está suelto.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Todos a la vez desde el móvil o por turnos con el mando.', options: SI_NO, def: 'no' },
      { key: 'nivel', label: 'Tablero', help: 'Pequeño: 5 parejas y 2 sueltos. Mediano: 6 parejas y 4 sueltos. Grande: 8 parejas y 4 sueltos.', options: [{ value: 'facil', label: 'Pequeño' }, { value: 'media', label: 'Mediano' }, { value: 'dificil', label: 'Grande' }], def: 'media' },
      { key: 'rondas', label: 'Campeonato', help: 'Varias rondas seguidas; gana quien más sume al final.', options: [{ value: '1', label: 'Una ronda' }, { value: '3', label: '3 rondas' }, { value: '5', label: '5 rondas' }], def: '1' },
      { key: 'oro', label: 'Pareja de oro', help: 'En cada ronda hay una pareja escondida que vale 3 puntos.', options: SI_NO, def: 'si' },
    ],
  },
  {
    id: 'entendedor', family: 'todos', name: 'A buen entendedor', min: 1, max: 6, start: 4,
    blurb: 'Une el principio de cada refrán con su final.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Todos a la vez desde el móvil o por turnos con el mando.', options: SI_NO, def: 'no' },
      { key: 'nivel', label: 'Refranes', help: 'Cuántos refranes hay en cada tablero.', options: [{ value: 'facil', label: 'Cuatro' }, { value: 'media', label: 'Seis' }, { value: 'dificil', label: 'Siete' }], def: 'media' },
      { key: 'rondas', label: 'Campeonato', help: 'Varias rondas seguidas, sin repetir refranes; gana quien más sume al final.', options: [{ value: '1', label: 'Una ronda' }, { value: '3', label: '3 rondas' }, { value: '5', label: '5 rondas' }], def: '1' },
      { key: 'oro', label: 'Refrán de oro', help: 'En cada ronda hay un refrán escondido que vale 3 puntos.', options: SI_NO, def: 'si' },
    ],
  },
  {
    id: 'veo', family: 'todos', name: 'Veo, veo', min: 1, max: 6, start: 4,
    blurb: 'La tele dice una letra; busca en los estantes las cosas que empiezan por ella.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Todos a la vez desde el móvil o por turnos con el mando.', options: SI_NO, def: 'no' },
      { key: 'nivel', label: 'Estantes', help: 'Cuántas cosas hay a la vista.', options: [{ value: 'facil', label: 'Pocos (16)' }, { value: 'media', label: 'Bastantes (25)' }, { value: 'dificil', label: 'Muchos (36)' }], def: 'media' },
      { key: 'rondas', label: 'Campeonato', help: 'Varias rondas seguidas, cada una con otra letra; gana quien más sume al final.', options: [{ value: '1', label: 'Una ronda' }, { value: '3', label: '3 rondas' }, { value: '5', label: '5 rondas' }], def: '1' },
      { key: 'oro', label: 'Cosa de oro', help: 'En cada ronda hay una cosa escondida que vale 3 puntos.', options: SI_NO, def: 'si' },
    ],
  },
  {
    id: 'cambio', family: 'todos', name: '¿Qué ha cambiado?', min: 1, max: 6, start: 4,
    blurb: 'Mira bien la estantería; cuando todos lo tengan, cambian unas cosas. ¿Cuáles?',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Todos a la vez desde el móvil o por turnos con el mando.', options: SI_NO, def: 'no' },
      { key: 'nivel', label: 'Estantería', help: 'Cuántas cosas hay que recordar y cuántas cambian.', options: [{ value: 'facil', label: 'Pequeña (9, 2 cambios)' }, { value: 'media', label: 'Mediana (16, 3 cambios)' }, { value: 'dificil', label: 'Grande (25, 4 cambios)' }], def: 'media' },
      { key: 'rondas', label: 'Campeonato', help: 'Varias rondas seguidas, con otra estantería; gana quien más sume al final.', options: [{ value: '1', label: 'Una ronda' }, { value: '3', label: '3 rondas' }, { value: '5', label: '5 rondas' }], def: '1' },
      { key: 'oro', label: 'Cambio de oro', help: 'En cada ronda hay un cambio escondido que vale 3 puntos.', options: SI_NO, def: 'si' },
    ],
  },
  {
    id: 'intruso', family: 'todos', name: 'El intruso', min: 1, max: 6, start: 4,
    blurb: 'Filas de cuatro dibujos: en cada una sobra uno. ¿Cuál?',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Todos a la vez desde el móvil o por turnos con el mando.', options: SI_NO, def: 'no' },
      { key: 'nivel', label: 'Filas', help: 'Cuántas filas hay y lo rebuscadas que son.', options: [{ value: 'facil', label: 'Pocas y claras (3)' }, { value: 'media', label: 'Bastantes (4)' }, { value: 'dificil', label: 'Muchas y pensadas (5)' }], def: 'media' },
      { key: 'rondas', label: 'Campeonato', help: 'Varias rondas seguidas, con filas nuevas; gana quien más sume al final.', options: [{ value: '1', label: 'Una ronda' }, { value: '3', label: '3 rondas' }, { value: '5', label: '5 rondas' }], def: '1' },
      { key: 'oro', label: 'Intruso de oro', help: 'En cada ronda hay un intruso escondido que vale 3 puntos.', options: SI_NO, def: 'si' },
    ],
  },
  {
    id: 'tinta', family: 'todos', name: 'Al pie de la letra', min: 1, max: 6, start: 4,
    blurb: 'Palabras de colores escritas con otra tinta: toca la tinta pedida, no lo que dice.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Todos a la vez desde el móvil o por turnos con el mando.', options: SI_NO, def: 'no' },
      { key: 'tipo', label: 'Se juega con', help: 'Colores: se mira la tinta. Figuras: se mira el dibujo; mejor si alguien confunde los colores.', options: [{ value: 'colores', label: 'Colores' }, { value: 'formas', label: 'Figuras' }], def: 'colores' },
      { key: 'nivel', label: 'Fichas', help: 'Cuántas fichas hay en el tablero.', options: [{ value: 'facil', label: 'Pocas (12)' }, { value: 'media', label: 'Bastantes (16)' }, { value: 'dificil', label: 'Muchas (20)' }], def: 'media' },
      { key: 'rondas', label: 'Campeonato', help: 'Varias rondas seguidas, cada una pidiendo otra cosa; gana quien más sume al final.', options: [{ value: '1', label: 'Una ronda' }, { value: '3', label: '3 rondas' }, { value: '5', label: '5 rondas' }], def: '1' },
      { key: 'oro', label: 'Ficha de oro', help: 'En cada ronda hay una ficha escondida que vale 3 puntos.', options: SI_NO, def: 'si' },
    ],
  },
  {
    id: 'sopa',
    quick: false,
    family: 'todos',
    name: 'Sopa de letras',
    min: 1,
    max: 6,
    start: 2,
    blurb: 'Palabras escondidas, nunca la misma sopa.',
    variants: [
      { key: 'movil', label: 'Cada uno con su móvil', help: 'Todos a la vez, cada uno busca en su móvil y marca con el dedo. Sin instalar nada.', options: SI_NO, def: 'no' },
      { key: 'nivel', label: 'Dificultad', help: 'Fácil: 10 × 8 y en horizontal o vertical. Difícil: 16 × 12 y también al revés.', options: [{ value: 'facil', label: 'Fácil' }, { value: 'media', label: 'Media' }, { value: 'dificil', label: 'Difícil' }], def: 'facil' },
      { key: 'rondas', label: 'Campeonato', help: 'Acumula puntos en varias sopas seguidas.', options: ['1','3','5'].map(value => ({ value, label: value + (value === '1' ? ' sopa' : ' sopas') })), def:'1' },
      { key: 'oro', label: 'Palabra de oro', help: 'La palabra con estrella vale el triple.', options: SI_NO, def:'no' },
      { key: 'tema', label: 'Tema', help: 'De qué son las palabras escondidas.', options: [{ value: 'variado', label: 'Variado' }, { value: 'comida', label: 'Comida' }, { value: 'animales', label: 'Animales' }, { value: 'casa', label: 'La casa' }, { value: 'pueblos', label: 'Fiestas y pueblo' }, { value: 'oficios', label: 'Oficios' }, {value:'viaje',label:'España'}, {value:'mar',label:'El mar'}], def: 'variado' },
    ],
  },
];

/** Juegos en los que un asiento no puede ser de la máquina. */
export const sinMaquina = (id: GameId): boolean => !!(meta(id).humansOnly || meta(id).noMachine);
export function meta(id: GameId): GameMeta {
  return GAMES.find((g) => g.id === id)!;
}

export function defaultVariants(id: GameId): Record<string, string> {
  return Object.fromEntries(meta(id).variants.map((v) => [v.key, v.def]));
}

