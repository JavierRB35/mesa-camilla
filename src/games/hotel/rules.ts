/**
 * Pensión completa, el juego de los hoteles. Dieciséis pueblos de España en 36 casillas: se compran
 * parcelas, se levantan hoteles de hasta cuatro estrellas y se cobra a quien se quede a dormir.
 * Dos partidas: la corta, por vueltas, y la larga (`laps` a 0), hasta que quede uno.
 * En la larga, quien se arruina pasa a ser inspector: sigue tirando los dados, le pasa algo en el
 * hotel donde cae y dicta sentencia: sube el precio, lo baja o, si es grave, lo cierra.
 * «Capitalismo descarnado» (`raw`): cada uno subasta sus pueblos cuando quiere, hay obras con becarios que
 * a veces se caen, Hacienda pregunta cuánto llevas y al inspector se le puede ofrecer una mordida.
 * Quien cae en el pueblo de otro tira un dado: son las noches que se queda, y las paga una a una (`perNight`).
 * Al pasar por la Salida se compran entradas en las casillas de sucesos: allí también se duerme (`gates`).
 * Para que nadie tenga la partida ganada por acabar el hotel más caro: la moda y el mantenimiento (`vogue`).
 * Para reírse: bromas a quien se duerme la siesta, votaciones para todos y postales que meten a otro.
 *
 * Todo son funciones puras: `act` recibe el estado, quién juega y qué hace, y devuelve otro estado
 * (o una frase que explica por qué no se puede). `log` cuenta, paso a paso, lo que acaba de pasar:
 * la tele lo anima y lo relata.
 */
import { Rng } from '../../core/rng';

export type Kind = 'p' | 'i';
/** Categoría del pueblo: sencillo, con encanto o de lujo. */
export type Rank = 0 | 1 | 2;
export const RANKS = ['Sencillo', 'Con encanto', 'De lujo'];
export interface Town {
  name: string;
  price: number;
  /** Playa (temporada alta en verano) o interior (en invierno). */
  kind: Kind;
  rank: Rank;
}

/** Tres categorías; dentro de cada una, los precios se parecen. */
export const TOWNS: Town[] = [
  { name: 'Combarro', price: 200, kind: 'p', rank: 0 },
  { name: 'Cudillero', price: 200, kind: 'p', rank: 0 },
  { name: 'Hondarribia', price: 320, kind: 'p', rank: 1 },
  { name: 'Aínsa', price: 180, kind: 'i', rank: 0 },
  { name: 'Cadaqués', price: 460, kind: 'p', rank: 2 },
  { name: 'Sóller', price: 440, kind: 'p', rank: 2 },
  { name: 'Albarracín', price: 300, kind: 'i', rank: 1 },
  { name: 'Benidorm', price: 480, kind: 'p', rank: 2 },
  { name: 'Consuegra', price: 180, kind: 'i', rank: 0 },
  { name: 'Cazorla', price: 280, kind: 'i', rank: 1 },
  { name: 'Marbella', price: 500, kind: 'p', rank: 2 },
  { name: 'Ronda', price: 440, kind: 'i', rank: 2 },
  { name: 'Haría', price: 320, kind: 'p', rank: 1 },
  { name: 'Trujillo', price: 280, kind: 'i', rank: 1 },
  { name: 'Pedraza', price: 300, kind: 'i', rank: 1 },
  { name: 'Sanabria', price: 180, kind: 'i', rank: 0 },
];
export const NT = TOWNS.length;

/**
 * Rutas: con dos pueblos de la misma, sus noches cuestan un 25 % más; con la ruta entera, un
 * 50 % más. Dan un motivo para elegir qué se compra, para pujar y para hacer tratos.
 */
export interface Route {
  name: string;
  towns: number[];
}
export const ROUTES: Route[] = [
  { name: 'Ruta del Norte', towns: [0, 1, 2] },
  { name: 'Ruta del Campo', towns: [3, 6, 9, 11] },
  { name: 'Ruta del Mediterráneo', towns: [4, 7, 10] },
  { name: 'Ruta de las Islas', towns: [5, 12] },
  { name: 'Ruta de los Castillos', towns: [8, 13, 14, 15] },
];
export const ROUTE_SOME = 25;
export const ROUTE_ALL = 50;
/** Ruta de cada pueblo (número de `ROUTES`). */
export const routeOf = TOWNS.map((_, t) => ROUTES.findIndex((r) => r.towns.includes(t)));

/** S salida, P postal, E suceso, I tasa turística, F feria, B autobús, L lotería, Z siesta; un número, un pueblo. */
export type Square = number | 'S' | 'P' | 'E' | 'I' | 'F' | 'B' | 'L' | 'Z';
export const SQUARES: Square[] = ['S', 0, 0, 'P', 1, 1, 'E', 2, 'I', 3, 3, 'F', 4, 4, 5, 'P', 6, 6, 'E', 7, 7, 'B', 8, 9, 'L', 10, 10, 'Z', 11, 12, 'P', 13, 'E', 14, 15, 15];
export const NC = SQUARES.length;

/**
 * Entradas: en cada casilla de sucesos (menos el autobús, que se lleva el coche a otro sitio) cabe una, de
 * cualquiera de los dos pueblos de antes o los dos de después. Así cada una la quieren varios.
 */
export const DOORS: Record<number, number[]> = Object.fromEntries(
  SQUARES.flatMap((q, at) => {
    if (typeof q === 'number' || q === 'S' || q === 'B') return [];
    const side = (dir: 1 | -1): number[] => {
      const out: number[] = [];
      for (let k = 1; out.length < 2; k++) {
        const t = SQUARES[(at + dir * k + NC) % NC];
        if (typeof t === 'number' && !out.includes(t)) out.push(t);
      }
      return out;
    };
    return [[at, [...side(-1).reverse(), ...side(1)]]];
  }),
);
export const DOOR_SQUARES = Object.keys(DOORS).map(Number);
/** Cómo se llama cada casilla de sucesos, con su artículo; y entre qué pueblos está, que hay varias iguales. */
export const PLACES: Record<Exclude<Square, number>, string> = { S: 'la Salida', P: 'la postal', E: 'el suceso', I: 'la tasa', F: 'la feria', B: 'el autobús', L: 'la lotería', Z: 'la siesta' };
export const placeOf = (at: number): string => PLACES[SQUARES[at] as Exclude<Square, number>] ?? '';
export const between = (at: number): string => `entre ${TOWNS[DOORS[at][1]].name} y ${TOWNS[DOORS[at][2]].name}`;
/** Entradas que puede tener un pueblo, y lo que cuesta cada una (en parte de la parcela). */
export const MAX_DOORS = 2;
const DOOR = 0.5;

export const START_CASH = 2000;
export const SALARY = 300;
/** Lo que cobra de más por la Salida quien va último, para que no se escape nadie. */
export const HELP = 200;
/** Lo mismo cuando se juega con entradas: se paga más a menudo y los hoteles terminados cobran más. Medido con partidas simuladas. */
export const START_DOORS = 8000;
export const SALARY_DOORS = 1200;
/** Con las noches caras (las partidas nuevas): más dinero, para que se note lo que cuesta dormir sin arruinar a media mesa. */
export const START_DEAR = 12_000;
export const SALARY_DEAR = 2400;
export const MAX_STARS = 4;
/** Desde estas estrellas el hotel tiene piscina (ola de calor). */
export const POOL_STARS = 3;
/** En partidas de antes, sin reloj, la temporada cambia cada tantas rondas. */
export const SEASON_ROUNDS = 3;
/**
 * Con reloj, la temporada dura estos minutos de juego (pedido por Javi: por tiempo y no por turnos). Se avisa
 * cuando queda poco y cambia al empezar un turno, nunca a mitad de una jugada ni antes de que hayan tirado todos.
 */
export const SEASON_MS = 5 * 60_000;
export const WARN_MS = 60_000;
/** Tiempo raro (el «clima cambiático»): inviernos calurosos y veranos lluviosos. Nunca dos seguidos: sale una de cada cuatro. */
const ODD = 1 / 3;
/** Lo que cobra un pueblo en temporada alta y en baja: el triple una que otra. */
export const PEAK = 1.5;
export const QUIET = 0.5;
/**
 * Partida larga: hasta la recta final se juega como en la corta. Desde esta ronda (con partida
 * rápida, la otra) las noches suben tres cuartos más en cada ronda, la Salida deja de pagar y quien no
 * puede pagar, cae. Así nadie cae pronto y las caídas vienen seguidas (medido con partidas simuladas).
 */
export const RISE_FROM = 13;
export const RISE_FROM_QUICK = 7;
export const RISE = 0.75;
/**
 * Lo que le pasa al inspector en el hotel donde cae, al azar. Subir o bajar lo decide él; lo gordo del
 * suceso marca cuánto (en tanto por ciento) y los graves dejan cerrar. La sentencia se queda puesta en
 * ese hotel hasta la inspección siguiente.
 */
export interface Stay {
  text: string;
  pct: 25 | 50 | 75;
  good?: true;
  grave?: true;
}
/** En la partida corta, hasta esta ronda no se arruina nadie: se friegan platos. Así nadie se pasa la partida de inspector. */
export const SAFE_ROUNDS = 5;
/** Un hotel cerrado no se puede volver a cerrar hasta tantas rondas después de abrir. */
export const CLOSE_REST = 2;
export const STAYS: Stay[] = [
  { text: 'Una mosca en la sopa', pct: 25 },
  { text: 'Una cucaracha en el armario', pct: 50, grave: true },
  { text: 'Una ardilla en la lámpara', pct: 25 },
  { text: 'De la ducha solo sale agua helada', pct: 25 },
  { text: 'La almohada es una toalla doblada', pct: 25 },
  { text: 'Un muelle del colchón con muy mala idea', pct: 50 },
  { text: 'Un gallo canta a las cinco, debajo de la ventana', pct: 25 },
  { text: 'El ascensor se para con la tuna dentro', pct: 50 },
  { text: 'El desayuno es la cena de ayer', pct: 25 },
  { text: 'Una paella con chorizo, guisantes y piña', pct: 50, grave: true },
  { text: 'Un jabalí se come el bufé', pct: 75, grave: true },
  { text: 'El vecino de arriba ensaya con la tuba', pct: 25 },
  { text: 'Se hunde la cama en plena siesta', pct: 75, grave: true },
  { text: 'Un pulpo en el bidé', pct: 50, grave: true },
  { text: 'Las vistas al mar son un póster', pct: 25 },
  { text: 'El botones pierde la maleta y la lleva puesta', pct: 50 },
  { text: 'Un servicio exquisito', pct: 50, good: true },
  { text: 'Una croqueta de otro planeta', pct: 25, good: true },
  { text: 'Las toallas, dobladas como cisnes', pct: 25, good: true },
  { text: 'Unas sábanas de las que no se sale', pct: 50, good: true },
  { text: 'La abuela del hotel sirve tres platos y repite', pct: 25, good: true },
  { text: 'El desayuno llega a la cama con violinista', pct: 75, good: true },
  { text: 'El conserje se sabe hasta el nombre del perro', pct: 25, good: true },
  { text: 'Una tortilla que hace llorar', pct: 50, good: true },
  { text: 'Chocolate con churros a medianoche', pct: 25, good: true },
  { text: 'Una bañera con espuma para seis', pct: 50, good: true },
  { text: 'Le dan la suite por error y nadie lo arregla', pct: 75, good: true },
  { text: 'No ronca nadie en toda la planta', pct: 25, good: true },
  { text: 'El minibar es gratis, comprobado tres veces', pct: 25, good: true },
  { text: 'La orquesta toca su canción en la cena', pct: 50, good: true },
  { text: 'El gato del hotel duerme a sus pies', pct: 25, good: true },
  { text: 'Dos horas de siesta sin una sola moto', pct: 50, good: true },
  { text: 'Una gaviota se lleva su bocadillo', pct: 25 },
  { text: 'El loro repite todo lo que dice por teléfono', pct: 50 },
  { text: 'Obras a las siete, en su cuarto', pct: 75, grave: true },
  { text: 'Una boda baila la conga por su pasillo', pct: 50 },
  { text: 'Se va con tres táperes de la abuela', pct: 50, good: true },
  { text: 'Le ponen su nombre a una croqueta', pct: 75, good: true },
  { text: 'El socorrista le aplaude al tirarse de bomba', pct: 25, good: true },
  { text: 'En la verbena le piden otra canción', pct: 25, good: true },
];
/** La última sentencia de un hotel: de quién, por qué suceso (número de `STAYS`) y cuánto cambia el precio (con signo). */
export interface Verdict {
  by: number;
  stay: number;
  pct: number;
}
export const SUITCASE = 100;
/** «¿Quién ha sido?»: lo que paga el más señalado a cada uno que le ha señalado. */
export const BLAME = 50;
/** Reto en la mesa: lo que se lleva el más votado. */
export const PRIZE = 100;
/** Desde cuántas personas hay votaciones. */
export const VOTERS = 3;
/** Lo que se le puede poner en el coche a quien se duerme (el dibujo y el nombre, en `gracias.ts`). */
export const PROPS = 8;
export const WEDDING_MIN = 50;
export const WEDDING_MAX = 400;
export const PER_STAR = 20;
export const STAR_NAMES = ['Parcela', 'Pensión', 'Hostal', 'Hotel', 'Gran Hotel'];
/** Lo que vale la noche, en parte de la parcela, según las estrellas. En partidas guardadas de antes de las entradas. */
const NIGHT = [0.1, 0.25, 0.5, 0.8, 1.2];
/** Ahora las primeras estrellas dan poco y la última pega el salto; con el hotel terminado, el lujo se paga. */
const SHAPE = [0.07, 0.17, 0.3, 0.5, 1];
const FULL: Record<Rank, number> = { 0: 1.3, 1: 1.65, 2: 2 };
/** Las de ahora: a Javi le parecían baratas. El hotel terminado cobra un 50 % más que antes y, con pocas estrellas, unas tres veces más. */
const SHAPE_DEAR = [0.15, 0.28, 0.42, 0.6, 1];
const FULL_DEAR: Record<Rank, number> = { 0: 1.95, 1: 2.5, 2: 3 };
/** Lo que se cobra al pasar por la Salida. */
export const salary = (s: { gates?: number[]; dear?: true; perNight?: boolean }): number => (s.dear ? SALARY_DEAR : s.gates ? SALARY_DOORS : SALARY * scale(s));
/**
 * Con el dado de las noches se paga de media tres veces y media lo de antes: los precios no se tocan y hay el
 * triple de dinero en todo lo que no son pueblos ni obras (lo eligió Javi). Medido con partidas simuladas.
 */
export const PLENTY = 3;
/** Por cuánto se multiplica el dinero que se cobra o se paga fuera de las noches: 1 en partidas guardadas de antes. */
export const scale = (s: { perNight?: boolean }): number => (s.perNight ? PLENTY : 1);
/** Con qué se mide si una cuenta es grande (acercar el mapa, lluvia de monedas, frase de susto). */
export const bigness = (s: { perNight?: boolean; dear?: true }): number => scale(s) * (s.dear ? 1.6 : 1);
/** Noches que se queda uno de media con un dado, y las del puente, que son siempre las mismas. */
export const MEAN_NIGHTS = 3.5;
export const BRIDGE_NIGHTS = 3;

export interface Postcard {
  text: string;
  k: number;
  /** Con otro («{otro}» en el texto) o con todos los demás: `k` es lo que le dan a quien la saca (negativo: lo que da). */
  who?: 'otro' | 'todos';
  /** Los dos coches se cambian el sitio. */
  swap?: true;
}
/** Postales: una sorpresa para quien cae, que a veces salpica a otro. Las nuevas, al final: las partidas guardadas van por número. */
export const POSTCARDS: Postcard[] = [
  { text: 'Se te ha colado una boda en el comedor', k: 150 },
  { text: 'Un autocar de jubilados pide menú del día', k: 120 },
  { text: 'Sales en el telediario haciendo una paella', k: 100 },
  { text: 'Tu tía te manda un sobre «para un café»', k: 50 },
  { text: 'Encuentras un billete en el pantalón de la playa', k: 50 },
  { text: 'Un cliente deja una propina de otra época', k: 80 },
  { text: 'Alquilas la azotea para ver los fuegos', k: 100 },
  { text: 'Ganas el concurso de croquetas del pueblo', k: 120 },
  { text: 'Se ha roto la caldera en plena ducha', k: -100 },
  { text: 'El loro de recepción ha insultado a un inspector', k: -50 },
  { text: 'Los niños del 3 han vaciado el bufé', k: -50 },
  { text: 'Alguien se ha llevado todas las toallas', k: -80 },
  { text: 'La orquesta pide la cena aparte', k: -50 },
  { text: 'Hay que pintar la fachada antes de las fiestas', k: -100 },
  { text: 'Recuerdos desde Benidorm. Y nada más', k: 0 },
  { text: 'La vecina te cuenta su viaje entero', k: 0 },
  { text: 'Tu loro ha insultado a {otro} delante de todo el comedor', k: -60, who: 'otro' },
  { text: 'Le vendes a {otro} una excursión a un mirador que está en obras', k: 60, who: 'otro' },
  { text: 'Es tu cumpleaños y pasas la gorra', k: 20, who: 'todos' },
  { text: 'Pierdes al futbolín y pagas una ronda de horchata', k: -20, who: 'todos' },
  { text: 'Te llevas sin querer el coche de {otro}. Os cambiáis el sitio', k: 0, who: 'otro', swap: true },
  { text: 'Con los ronquidos de {otro} no ha dormido ni el conserje', k: 50, who: 'otro' },
  { text: 'Una gaviota te roba el bocadillo', k: -20 },
  { text: 'Le juraste a {otro} que la playa estaba «a cinco minutos»', k: -50, who: 'otro' },
  { text: 'Te duermes en la tumbona y {otro} te cobra la sombra', k: -40, who: 'otro' },
  { text: 'Un turista te confunde con un famoso y paga por la foto', k: 70 },
  { text: 'Pillas a {otro} llenando el táper en el bufé', k: 60, who: 'otro' },
  { text: 'Apuestas a que el agua no está fría. Está fría', k: -30 },
];

export type EventKind = 'maleta' | 'puente' | 'boda' | 'ola' | 'culpa' | 'reto' | 'noticia' | 'hacienda' | 'aeropuerto' | 'testaferro' | 'costas' | 'amnistia';
/**
 * Corrupción inmobiliaria (se quita en las reglas). El concejal de Urbanismo da una estrella por un sobre: esto
 * por ciento de lo que vale. Con `BUSTED` o menos en el dado sale en el periódico: ni estrella ni sobre, y multa.
 */
export const ENVELOPE = 40;
export const BUSTED = 1;
/** El soplo: estrellas de regalo si era verdad, y cuántas veces de cada cien lo es. */
export const SCOOP_STARS = 2;
export const SCOOP_TRUE = 65;
/** Aeropuerto sin aviones: lo que pone cada uno, y la ronda desde la que sale seguro al cambiar la temporada. */
export const AIRPORT = 300;
export const AIRPORT_ROUND = 7;
/** Tarjeta opaca: si le pillan paga tantas veces la estancia. */
export const TRIPLE = 3;
/** A nombre del cuñado: lo que se ahorra (por ciento de lo pagado por el pueblo). Con `KEEPS` o menos se queda las noches hasta que acabe la ronda siguiente. */
export const FRONT = 20;
export const KEEPS = 2;
/** Ley de Costas: la mordida, por ciento de una estrella. Con `COAST` o menos en el dado la cogen y derriban igual. */
export const COAST_BRIBE = 40;
export const COAST = 2;
/** De estos tres sucesos salen dos en cada partida. */
export const PLOT_ODDS = 0.4;
export const PLOTS = ['testaferro', 'costas', 'amnistia'] as const;
export interface Dirty {
  /** El soplo de esta temporada: a quién se lo han dado, de qué pueblo y si es verdad. */
  tip: { seat: number; town: number; real: boolean } | null;
  /** Sucesos que aún pueden salir en esta partida, y si ya ha salido el aeropuerto. */
  plots: EventKind[];
  airport: boolean;
  /** Quién se queda el dinero del aeropuerto y cuánto hay, mientras se vota. */
  pot?: { seat: number; k: number };
  /** Quién ha gastado ya su tarjeta opaca. */
  card: boolean[];
  /** Temporada en la que cada uno ha visto ya al concejal (-1: nunca): recibe una vez por temporada. */
  met: number[];
  /** El pueblo que se ha quedado un cuñado, y hasta qué ronda. */
  front: { town: number; until: number } | null;
  /** Lo que cada uno le ha escondido a Hacienda y las multas que ha pagado, desde la última amnistía. */
  hid: number[];
  fined: number[];
}
/** Hacienda se lleva esto (en tanto por ciento) de lo que declara cada uno. A quien inspecciona y ha mentido, `FINE` veces lo escondido. */
export const TAX = 10;
export const FINE = 2;
/** Con becarios la obra cuesta la mitad, pero con esto o menos en el dado se cae. */
export const CRASH = 2;
/** Lo que se le puede ofrecer al inspector antes de que decida. */
export const BRIBES = [0, 50, 100, 200, 500];
export const bribes = (s: { perNight?: boolean }): number[] => BRIBES.map((k) => k * scale(s));
/** De qué va cada votación: cuántas acusaciones y cuántos retos hay (los textos, en `gracias.ts`). */
export const ASKS = { culpa: 14, reto: 14 };
/** «Última hora»: noticias que tocan a todos y se resuelven solas. `k`: lo que cobra (o paga) cada uno, por
 *  cabeza, por pueblo o por estrella, o solo quien va primero o último. El orden no se cambia: va en las partidas guardadas. */
export const NEWS: { text: string; k: number; per: 'cabeza' | 'pueblo' | 'estrella' | 'primero' | 'ultimo' }[] = [
  { text: 'Una revista elige vuestros pueblos como los más bonitos', k: 20, per: 'pueblo' },
  { text: 'Plaga de mosquitos: se agotan las espirales', k: -10, per: 'pueblo' },
  { text: 'Una famosa se graba en todas las piscinas', k: 10, per: 'estrella' },
  { text: 'Desaparecen todas las toallas del país', k: -10, per: 'estrella' },
  { text: 'Ruedan una serie en la costa y hay que dar de cenar al equipo', k: 50, per: 'cabeza' },
  { text: 'Se va la luz y hay que cenar pizza con velas', k: -30, per: 'cabeza' },
  { text: 'Toca la lotería en el bar de la esquina, justo a quien iba último', k: 150, per: 'ultimo' },
  { text: 'A quien va primero le toca pagar la verbena', k: -100, per: 'primero' },
  { text: 'Las gaviotas se declaran en huelga. No pasa nada', k: 0, per: 'cabeza' },
  { text: 'La tuna viene a cantar y no se va si no cobra', k: -20, per: 'cabeza' },
  { text: 'Cuatrocientos jubilados reservan sin preguntar el precio', k: 20, per: 'pueblo' },
  { text: 'Concurso de tortillas: gana quien va último, que venía con hambre', k: 100, per: 'ultimo' },
];
/** Lo que decide el inspector. */
export type Ruling = 'sube' | 'baja' | 'cierra';
export type Phase = 'turn' | 'buy' | 'auction' | 'bus' | 'trade' | 'partner' | 'event' | 'inspect' | 'prank' | 'home' | 'bribe' | 'nights' | 'sell' | 'door' | 'credit' | 'terms' | 'short' | 'over';

export interface Offer {
  from: number;
  to: number;
  /** Pueblo que da quien propone (o null). */
  give: number | null;
  /** Pueblo que pide (o null). */
  get: number | null;
  /** Dinero que pone quien propone; negativo si lo pide. */
  cash: number;
}

/** Un préstamo sin devolver. */
export interface Loan {
  /** Quién lo ha dado (-1: el banco). */
  by: number;
  k: number;
  /** El aval: un pueblo solo suyo. */
  town: number;
  /** Lo que se paga en cada turno, los plazos que quedan y la ronda en la que se cobró (o se pidió) por última vez. */
  each: number;
  left: number;
  on: number;
}
/** Lo que se le ha pedido a otro jugador. `pct`: el interés que quiere, cuando ya lo ha dicho. */
export interface Plea {
  from: number;
  to: number;
  k: number;
  town: number;
  pct?: number;
}
/** Los préstamos de la partida. */
export interface Bank {
  /** El de cada uno: como mucho, uno a la vez. */
  debts: (Loan | null)[];
  /** Quien ha dejado de pagar uno: el banco ya no le fía. */
  bad: boolean[];
  plea: Plea | null;
  /** En este turno ya ha pedido a un jugador. */
  asked: boolean;
  /** No llega para la cuenta: las noches que debe, mientras decide si pide un préstamo. */
  short: { nights: number } | null;
  /** Avales que se queda el banco y salen a subasta: de quién eran. */
  seized: { town: number; from: number }[];
  /** Mientras se subasta uno: por dónde sigue luego la partida. */
  hammer?: 'end' | 'begin';
  /** Letra pequeña por salir. */
  print: number[];
  /** Para el diploma: los intereses que ha cobrado cada uno. */
  gained: number[];
  /** A quién se le pidió y dijo que no: quién, a quién y en qué ronda. Las máquinas no insisten. */
  snubs: [number, number, number][];
}

/** Un pueblo que su dueño saca a subasta: quién vende y el precio de salida. */
export interface Lot {
  seat: number;
  min: number;
}

/** Un paso de lo que acaba de pasar. `c`: el dinero de cada uno justo después. */
export type Step = { c: number[] } & (
  | { t: 'roll'; seat: number; d: number[]; from: number; to: number }
  | { t: 'salary'; seat: number; k: number; help: boolean; lap: number }
  | { t: 'gain' | 'lose'; seat: number; k: number; why: 'I' | 'F' | 'L' }
  | { t: 'postal'; seat: number; card: number; k: number; other?: number }
  | { t: 'rest'; seat: number; town: number | null }
  /** Ha caído en el pueblo de otro y va a tirar el dado de las noches; `k`: lo que cuesta cada una. */
  | { t: 'arrive'; seat: number; town: number; k: number; door?: number }
  /** Pone una entrada de su pueblo en la casilla `at`. */
  | { t: 'door'; seat: number; town: number; at: number; k: number }
  /** `nights`: cuántas noches y a cuánto cada una; `rolled`, si han salido en el dado (en el puente, no). */
  | { t: 'pay'; seat: number; town: number; k: number; due: number; to: [number, number][]; verdict?: Verdict; plain?: number; nights?: number; each?: number; rolled?: true; free?: true; kept?: true }
  | { t: 'shut'; seat: number; town: number }
  | { t: 'sell'; seat: number; town: number; what: 'star' | 'lot' | 'half'; k: number }
  | { t: 'dishes'; seat: number; k: number }
  | { t: 'buy'; seat: number; town: number; k: number }
  /** `die`: la han hecho los becarios, y esto ha salido en el dado. */
  | { t: 'build'; seat: number; town: number; stars: number; k: number; die?: number }
  | { t: 'crash'; seat: number; town: number; k: number; die: number }
  /** `lot`: quién saca a subasta un pueblo suyo y desde cuánto (si no, vende el banco). */
  | { t: 'lot'; seat: number; town: number; min: number }
  | { t: 'bids'; town: number; bids: number[]; winner: number; k: number; lot?: Lot; seized?: number }
  /** Quien vende ha visto la mejor puja y decide: `to` es quien la ha hecho. */
  | { t: 'sold'; seat: number; to: number; town: number; k: number; ok: boolean }
  /** Hacienda: lo que ha declarado cada uno (-1: no juega), lo que llevaba, lo que paga y a quién le ha tocado la inspección. */
  | { t: 'tax'; said: number[]; real: number[]; paid: number[]; who: number; hidden: number; fine: number }
  | { t: 'bribe'; seat: number; by: number; town: number; k: number }
  | { t: 'bus'; seat: number; town: number; from: number; to: number }
  | { t: 'trade'; offer: Offer; ok: boolean }
  | { t: 'half'; seat: number; owner: number; town: number; k: number; ok: boolean }
  | { t: 'event'; kind: EventKind }
  | { t: 'suitcase'; seat: number }
  | { t: 'bridge'; picks: number[]; crowd: number[] }
  | { t: 'wedding'; offers: number[]; winners: number[]; k: number }
  | { t: 'heat' }
  /** `odd`: invierno caluroso o verano lluvioso. */
  | { t: 'season'; season: 0 | 1; odd?: true }
  /** Queda poco para la temporada `season`. */
  | { t: 'soon'; season: 0 | 1 }
  /** La moda de la temporada (-1: ninguno). */
  | { t: 'vogue'; up: number; down: number }
  /** Mantenimiento de sus hoteles de lujo terminados: lo que paga y lo que debía. */
  | { t: 'upkeep'; seat: number; k: number; due: number; towns: number[] }
  | { t: 'rise'; pct: number; first: boolean }
  | { t: 'out'; seat: number; k: number; place: number }
  | { t: 'route'; seat: number; route: number; all: boolean }
  | { t: 'last'; seat: number }
  | { t: 'cruise'; seat: number; from: number; to: number }
  | { t: 'stay'; seat: number; town: number; stay: number }
  | { t: 'verdict'; seat: number; town: number; stay: number; what: Ruling; pct: number; bite?: number }
  | { t: 'idle'; seat: number }
  | { t: 'nap'; seat: number; by: number }
  | { t: 'prank'; seat: number; by: number; prop: number }
  | { t: 'stick'; seat: number; to: number; prop: number }
  | { t: 'news'; ask: number; paid: number[] }
  | { t: 'blame'; ask: number; picks: number[]; guilty: number[]; paid: number[] }
  | { t: 'contest'; ask: number; picks: number[]; winners: number[]; k: number }
  /** El concejal: el sobre, el dado y, si le han pillado, la multa. */
  | { t: 'grease'; seat: number; town: number; k: number; die: number; ok: boolean; fine: number }
  /** A alguien le han dado un soplo; lo compra; y al cambiar la temporada se sabe si era verdad (`stars`: las que gana). */
  | { t: 'tip'; seat: number; town: number }
  | { t: 'scoop'; seat: number; town: number; k: number }
  | { t: 'reveal'; seat: number; town: number; real: boolean; stars: number }
  /** El aeropuerto: lo que ponen y, tras votar, quién se lo había quedado y si le han pillado. */
  | { t: 'airport'; k: number }
  | { t: 'planes'; picks: number[]; seat: number; caught: boolean; k: number; paid: number[] }
  /** Tarjeta opaca: el dado de si cuela; sigue el pago de la estancia. */
  | { t: 'card'; seat: number; town: number; nights: number; die: number; ok: boolean; k: number }
  | { t: 'fine'; seat: number; k: number }
  | { t: 'front'; seat: number; town: number; yes: boolean; k: number; die: number; kept: boolean }
  | { t: 'coast'; seat: number; town: number; bribe: number; die: number; down: boolean }
  | { t: 'amnesty'; hid: number[]; back: number[] }
  /** Pide dinero a otro jugador; el otro dice que no, o con qué interés; y el préstamo, cuando se cierra. `print`: la letra pequeña. */
  | { t: 'plea'; seat: number; to: number; town: number; k: number }
  | { t: 'snub'; seat: number; to: number; pct: number }
  | { t: 'terms'; seat: number; to: number; pct: number; k: number; each: number }
  | { t: 'loan'; seat: number; by: number; town: number; k: number; pct: number; each: number; print?: number }
  /** Paga un plazo; `left`: los que quedan. */
  | { t: 'quota'; seat: number; by: number; k: number; left: number }
  /** No puede pagarlo (o se arruina): pierde el aval. */
  | { t: 'seize'; seat: number; by: number; town: number; k: number; ruin?: true }
  /** Se arruina quien prestó: lo que falta se le paga al banco. */
  | { t: 'cede'; seat: number; from: number }
  /** No le llega para las noches: puede pedir un préstamo o que el banco le compre cosas. */
  | { t: 'short'; seat: number; town: number; nights: number; each: number; due: number }
);

export interface HState {
  n: number;
  /** Vueltas de la partida corta; 0 en la larga, que acaba cuando queda uno. */
  laps: number;
  /** Solo en la larga (no están en partidas guardadas de antes): ronda en la que empieza la recta final y
   *  orden en que ha caído cada uno (0: sigue). De los inspectores: la última sentencia de cada pueblo,
   *  hasta qué ronda está cerrado (0: nunca lo ha estado), dónde está ahora y los sucesos por salir. */
  rise?: number;
  out?: number[];
  verdicts?: (Verdict | null)[];
  closed?: number[];
  visit?: { town: number; stay: number; bite?: number } | null;
  stays?: number[];
  /** Lo de reírse; no está en partidas guardadas de antes. Asientos de personas (si hay retos en la mesa),
   *  lo que lleva cada coche encima (-1: nada), quién gasta la broma y entre qué elige, y las
   *  acusaciones y retos que quedan por salir. */
  folk?: number[];
  props?: number[];
  prank?: { by: number; options: number[] } | null;
  asks?: { culpa: number[]; reto: number[]; noticia?: number[] };
  /** Para los premios del final: siestas, veces señalado, retos ganados y lo pagado por noches. */
  naps?: number[];
  blamed?: number[];
  stage?: number[];
  spent?: number[];
  /** Reglas de la 1.38: rutas, uno o dos dados, obra al parar en lo propio y salida igualada. No está en partidas guardadas de antes. */
  plus?: true;
  /** Se tira un dado para saber cuántas noches se queda uno, y se paga por noche. No está en partidas guardadas de antes. */
  perNight?: true;
  /** Entradas: de qué pueblo es la de cada casilla (-1: ninguna). Con ellas van los precios por categorías. No está en partidas guardadas de antes. */
  gates?: number[];
  /** Qué pueblo está de moda y cuál en desgracia esta temporada (-1: ninguno). Va con las entradas. */
  vogue?: { up: number; down: number };
  /** Reglas de «capitalismo descarnado», de la 1.39. No está en partidas guardadas de antes. */
  raw?: true;
  /** Subasta de un pueblo con dueño (en las del banco, nada), y en qué temporada se quedó sin vender cada pueblo (nadie pujó o su dueño dijo que no). */
  lot?: Lot | null;
  /** La mejor puja por ese pueblo, mientras su dueño decide si lo vende. */
  best?: { seat: number; k: number; bids: number[] } | null;
  unsold?: number[];
  /** Para los premios del final: mordidas que se ha llevado cada inspector, obras que se han caído y multas de Hacienda. */
  bites?: number[];
  flops?: number[];
  fines?: number[];
  /** Corrupción inmobiliaria. No está en partidas guardadas de antes ni si se quita en las reglas. */
  dirty?: Dirty;
  /** Se juega con sociedades (desde cinco jugadores). */
  partners: boolean;
  /** Hay móviles: puede salir «Maleta perdida», que es de rapidez. */
  race: boolean;
  /** El reloj de las estaciones. No está en partidas guardadas de antes: en esas cambian por rondas. */
  sky?: Sky;
  phase: Phase;
  turn: number;
  round: number;
  cash: number[];
  pos: number[];
  lap: number[];
  /** Dueño de cada pueblo (-1: en venta), socio a medias (-1: ninguno) y estrellas. */
  owner: number[];
  half: number[];
  stars: number[];
  /** En este turno ya se ha hecho una obra o un trato; ya se ha propuesto uno (aunque dijeran que no). */
  done: boolean;
  offered: boolean;
  /** Pueblo de la primera obra de este turno (-1: ninguna): la segunda tiene que ser en otro. */
  works?: number;
  offer: Offer | null;
  /** Tratos que han dicho que no: quién lo pidió, qué pueblo y en qué ronda. Las máquinas no insisten. */
  refused?: [number, number, number][];
  /** Pueblo en juego (comprar, subasta, sociedad). */
  town: number;
  /** Sociedad: responde quien duerme (0) o el dueño (1). */
  ask: 0 | 1;
  /** Lo que ha puesto cada uno en secreto (subasta, puente, boda). -1: aún no; -2: no juega. */
  secret: number[];
  event: { kind: EventKind; from: 'square' | 'season'; options: number[]; ask?: number } | null;
  lastEvent: EventKind | null;
  /** Última ronda en la que los hoteles con piscina cobran el doble (-1: ninguna). */
  heat: number;
  deck: number[];
  /** Para el diploma: lo cobrado por noches, y la noche más cara. */
  earned: number[];
  top: { k: number; seat: number; town: number } | null;
  dishes: number[];
  log: Step[];
  /** Cambia cada vez que cambia lo que hay que hacer (no con cada sobre que se entrega). */
  rev: number;
  seed: number;
  /** Lo que ya ha explicado el narrador en esta partida (claves de `lecciones.ts`). Sin esto, no explica nada. */
  lessons?: string[];
  /** De cada explicación, en qué turno salió la última vez y a quiénes se les ha dado ya. */
  taught?: Record<string, number[]>;
  /** Con las noches caras (las partidas nuevas). */
  dear?: true;
  /** Préstamos. No está en partidas guardadas de antes ni sin «capitalismo descarnado». */
  bank?: Bank;
}

export type Act =
  | { t: 'roll'; n?: 1 | 2 }
  | { t: 'nights'; card?: boolean }
  /** Le da un sobre al concejal por una estrella. */
  | { t: 'grease'; town: number }
  /** Compra desde donde esté el pueblo del soplo. */
  | { t: 'scoop' }
  /** Responde a un suceso que solo es suyo: el cuñado o la Ley de Costas. */
  | { t: 'deal'; yes: boolean }
  /** Compra una entrada en la casilla `at` para `town`; con `at` a -1, ninguna. */
  | { t: 'door'; at: number; town: number }
  | { t: 'home'; yes: boolean; cheap?: boolean }
  | { t: 'build'; town: number; cheap?: boolean }
  | { t: 'auction'; town: number; k: number }
  | { t: 'sell'; yes: boolean }
  | { t: 'declare'; k: number }
  | { t: 'bribe'; k: number }
  | { t: 'offer'; offer: Offer }
  | { t: 'answer'; yes: boolean }
  | { t: 'buy'; yes: boolean }
  | { t: 'bid'; k: number }
  | { t: 'bus'; town: number }
  | { t: 'half'; yes: boolean }
  | { t: 'grab' }
  | { t: 'pick'; town: number }
  | { t: 'price'; k: number }
  | { t: 'rule'; what: Ruling }
  | { t: 'prank'; prop: number }
  | { t: 'vote'; who: number }
  /** Pide un préstamo al banco (`from` a -1) o a otro jugador, con un pueblo de aval. */
  | { t: 'borrow'; from: number; k: number; town: number }
  /** Contesta a quien le pide: el interés, o 0 para decir que no. */
  | { t: 'lend'; pct: number }
  | { t: 'accept'; yes: boolean }
  /** No le llega para la cuenta: pide `k` al banco o, con 0, que le compre cosas a mitad de precio. */
  | { t: 'rescue'; k: number; town: number };

export const r10 = (x: number): number => Math.round(x / 10) * 10;
export const starCost = (t: number): number => r10(TOWNS[t].price * 0.6);
/** Temporada: 0 verano (playa), 1 invierno (interior). */
type When = Pick<HState, 'round'> & Pick<Partial<HState>, 'sky'>;
/** Temporadas que han pasado. */
const seasonNo = (s: When): number => (s.sky ? s.sky.no : Math.floor((s.round - 1) / SEASON_ROUNDS));
export const season = (s: When): 0 | 1 => (seasonNo(s) % 2 ? 1 : 0);
/** ¿Hace calor? En verano, salvo que salga lluvioso; en invierno, solo si sale caluroso. Con calor, la playa está en temporada alta. */
export const warm = (s: When): boolean => !season(s) !== !!s.sky?.odd;
export const inSeason = (s: When, t: number): boolean => TOWNS[t].kind === (warm(s) ? 'p' : 'i');
/** El tiempo que se ve en el mapa: sol (también en un invierno caluroso, «calor»), nieve o lluvia. */
export type Weather = 'sol' | 'nieve' | 'calor' | 'lluvia';
export const skyOf = (s: When): Weather => (season(s) ? (s.sky?.odd ? 'calor' : 'nieve') : s.sky?.odd ? 'lluvia' : 'sol');
/** Pasa el tiempo de juego. No es una jugada: lo llama la pantalla mientras se juega, y las pruebas. */
export function elapse(s: Pick<HState, 'sky'>, ms: number): void {
  if (s.sky) s.sky.ms += ms;
}
export const hot = (s: Pick<HState, 'round' | 'heat' | 'stars'>, t: number): boolean => s.round <= s.heat && s.stars[t] >= POOL_STARS;
/** ¿Ha empezado la recta final de la partida larga? */
export const finale = (s: Pick<HState, 'round' | 'rise'>): boolean => !!s.rise && s.round >= s.rise;
/** Lo que han subido ya las noches en la recta final: un escalón por ronda y otro por cada uno que ha caído. */
export const climb = (s: Pick<HState, 'round' | 'rise'> & Partial<Pick<HState, 'plus' | 'out'>>): number => (finale(s) ? RISE * (s.round - (s.rise as number) + 1) + (s.plus && s.out ? RISE * s.out.filter((x) => x).length : 0) : 0);
export const isOut = (s: Pick<HState, 'out'>, i: number): boolean => !!s.out?.[i];
/** Quienes siguen en pie (en la corta, todos). */
export const alive = (s: Pick<HState, 'out' | 'cash'>): number[] => s.cash.map((_, i) => i).filter((i) => !isOut(s, i));
/** Lo que sube las noches de un pueblo la ruta de su dueño (o de su socio, si tiene más), en tanto por ciento. */
export function routeBonus(s: Partial<Pick<HState, 'plus' | 'owner' | 'half'>>, t: number): number {
  if (!s.plus || !s.owner || !s.half || s.owner[t] < 0) return 0;
  const all = ROUTES[routeOf[t]].towns;
  const { owner, half } = s;
  const n = Math.max(...[owner[t], half[t]].filter((i) => i >= 0).map((i) => all.filter((x) => owner[x] === i || half[x] === i).length));
  return n === all.length ? ROUTE_ALL : n > 1 ? ROUTE_SOME : 0;
}
/** Lo que cambia el precio con la época del año: un 20 % más en temporada alta y un 20 % menos en baja. En partidas de antes, otra cuenta. */
export const HIGH = 1.2;
export const LOW = 0.8;
/** La moda: por cuánto cobra el pueblo que se pone de moda y el que cae en desgracia, hasta la temporada siguiente. */
export const TREND_UP = 2;
export const TREND_DOWN = 0.5;
/** De cada cien veces, las que la moda va contra quien más cobra; las demás, a suertes. */
const TREND_BIAS = 0.8;
export const trendOf = (s: Pick<Partial<HState>, 'vogue'>, t: number): number => (!s.vogue ? 1 : s.vogue.up === t ? TREND_UP : s.vogue.down === t ? TREND_DOWN : 1);
const tide = (s: When & Pick<Partial<HState>, 'perNight' | 'gates'>, t: number): number => {
  const high = inSeason(s, t);
  if (s.sky) return high ? PEAK : QUIET;
  return s.gates ? (high ? HIGH : LOW) : s.perNight ? (high ? 1.75 : 0.75) : high ? 1.5 : 1;
};
const rate = (s: Pick<Partial<HState>, 'gates' | 'dear'>, t: number, stars: number): number => (s.dear ? FULL_DEAR[TOWNS[t].rank] * SHAPE_DEAR[stars] : s.gates ? FULL[TOWNS[t].rank] * SHAPE[stars] : NIGHT[stars]);
/** Lo que cuesta hoy una noche en un pueblo. */
export function night(s: Pick<HState, 'round' | 'heat' | 'stars' | 'rise' | 'verdicts' | 'closed'> & Partial<Pick<HState, 'plus' | 'owner' | 'half' | 'perNight' | 'gates' | 'dear' | 'vogue' | 'sky'>>, t: number, stars = s.stars[t], pct = s.verdicts?.[t]?.pct ?? 0): number {
  if (shut(s, t)) return 0;
  return r10(TOWNS[t].price * rate(s, t, stars) * tide(s, t) * trendOf(s, t) * (1 + climb(s)) * (1 + routeBonus(s, t) / 100) * (1 + pct / 100)) * (s.round <= s.heat && stars >= POOL_STARS ? 2 : 1);
}
/** Lo que se paga de media por caer en un pueblo. */
export const bill = (s: Parameters<typeof night>[0] & Pick<HState, 'perNight'>, t: number, stars?: number): number => night(s, t, stars) * (s.perNight ? MEAN_NIGHTS : 1);
/** Lo mismo, sin contar la temporada: con reloj cambia pronto, y para comprar u hacer obras cuenta la media del año. */
export const usual = (s: Parameters<typeof night>[0] & Pick<HState, 'perNight'>, t: number, stars?: number): number => bill(s, t, stars) / (s.sky ? tide(s, t) : 1);
/** ¿Lo ha cerrado un inspector? Mientras tanto, allí no paga nadie. */
export const shut = (s: Pick<HState, 'round' | 'closed'>, t: number): boolean => s.round <= (s.closed?.[t] ?? 0);
/** Lo que cuesta una entrada de un pueblo, y las que tiene puestas (números de casilla). */
export const doorCost = (t: number): number => r10(TOWNS[t].price * DOOR);
export const doorsOf = (s: Pick<HState, 'gates'>, t: number): number[] => DOOR_SQUARES.filter((at) => s.gates?.[at] === t);
/** Pueblo en el que se duerme al caer en una casilla: el suyo o, si es de sucesos, el de la entrada (-1: ninguno). */
export const hostOf = (s: Pick<HState, 'gates'>, at: number): number => {
  const q = SQUARES[at];
  return typeof q === 'number' ? q : (s.gates?.[at] ?? -1);
};
/** Lo pagado por la parcela, sus estrellas y sus entradas. */
export const invested = (s: Pick<HState, 'stars' | 'gates'>, t: number): number => TOWNS[t].price + s.stars[t] * starCost(t) + doorsOf(s, t).length * doorCost(t);
export const holds = (s: Pick<HState, 'owner' | 'half'>, t: number, i: number): boolean => s.owner[t] === i || s.half[t] === i;
export const townsOf = (s: Pick<HState, 'owner' | 'half'>, i: number): number[] => TOWNS.map((_, t) => t).filter((t) => holds(s, t, i));
/** Pueblos solo suyos: los únicos que entran en tratos. */
export const soleOf = (s: Pick<HState, 'owner' | 'half'>, i: number): number[] => TOWNS.map((_, t) => t).filter((t) => s.owner[t] === i && s.half[t] < 0);
/** Patrimonio: dinero, parcelas y estrellas a precio de compra (la mitad de lo que está a medias). */
export function worth(s: HState, i: number): number {
  return s.cash[i] + townsOf(s, i).reduce((a, t) => a + invested(s, t) / (s.half[t] >= 0 ? 2 : 1), 0) - owes(s, i) + owed(s, i);
}
// ---------- Préstamos ----------

/** Lo que se puede pedir (con las noches caras se mueve el doble de dinero), en cuántos turnos se devuelve y el interés del banco, en tanto por ciento. */
export const LOANS = [2000, 4000];
export const TERMS = 5;
export const BANK_RATE = 25;
/** Lo que puede cobrar otro jugador. */
export const RATES = Array.from({ length: 10 }, (_, k) => (k + 1) * 10);
/** En las últimas rondas de la corta no se presta: no daría tiempo a devolverlo. */
export const LOAN_STOP = 3;
/** La letra pequeña del banco: lo que cuesta (o regala). El orden no se cambia: va en las partidas guardadas. */
export const SMALL_PRINT: { text: string; k: number }[] = [
  { text: 'Incluye un seguro de vida para el coche', k: -100 },
  { text: 'Le regalan una vajilla de doce piezas. La vajilla se paga', k: -100 },
  { text: 'Le regalan un calendario de pared. Del año pasado', k: 0 },
  { text: 'Tiene que domiciliar la nómina, el gas y a su suegra', k: 0 },
  { text: 'Comisión por estudiar la comisión', k: -50 },
  { text: 'Se lleva una sartén antiadherente. Se pega', k: 0 },
  { text: 'El director le tiene cariño y le invita a merendar', k: 50 },
  { text: 'Gastos de bolígrafo. El bolígrafo sigue atado con una cadenita', k: -50 },
  { text: 'Regalan un jamón al cliente un millón. Era el anterior, pero queda el hueso', k: 0 },
  { text: 'Se han equivocado de cuenta, y a su favor. Que nadie diga nada', k: 100 },
];
/** Lo que cuesta cada plazo. */
export const quota = (k: number, pct: number): number => (k * (100 + pct)) / 100 / TERMS;
export const debtOf = (s: Pick<HState, 'bank'>, i: number): Loan | null => s.bank?.debts[i] ?? null;
/** Lo que le falta por devolver, y lo que le deben a él. */
export const owes = (s: Pick<HState, 'bank'>, i: number): number => {
  const d = debtOf(s, i);
  return d ? d.each * d.left : 0;
};
export const owed = (s: Pick<HState, 'bank'>, i: number): number => (s.bank?.debts ?? []).reduce((a, d) => a + (d?.by === i ? d.each * d.left : 0), 0);
/** ¿Está de aval? No se puede vender, cambiar ni poner a medias. */
export const pledged = (s: Pick<HState, 'bank'>, t: number): boolean => !!s.bank?.debts.some((d) => d?.town === t);
/** ¿Puede pedir un préstamo ahora? Uno a la vez, con un pueblo de aval y con tiempo para devolverlo. */
export const canOwe = (s: HState, i: number): boolean =>
  !!s.bank && !isOut(s, i) && !s.bank.debts[i] && !finale(s) && !lastRound(s) && (!s.laps || s.round <= s.laps * LAP_ROUNDS - LOAN_STOP) && soleOf(s, i).length > 0;
/** El banco pide un aval que valga al menos esta parte del préstamo: si no, saldría a cuenta pedir 4.000 por una parcela de nada y no devolverlos. */
export const BACKING = 5;
/** Los pueblos que el banco acepta de aval por `k` pesetas. Otro jugador acepta el que quiera. */
export const backs = (s: HState, i: number, k: number): number[] => soleOf(s, i).filter((t) => invested(s, t) * BACKING >= k);
/** El banco no fía a quien ya le ha dejado de pagar a alguien, ni sin un aval que lo valga. */
export const bankLends = (s: HState, i: number, k = LOANS[0]): boolean => canOwe(s, i) && !s.bank?.bad[i] && backs(s, i, k).length > 0;
/** A quién se le pueden pedir `k` pesetas. */
export const lenders = (s: HState, i: number, k: number): number[] => alive(s).filter((j) => j !== i && s.cash[j] >= k);
/** Lo que puede pedirle al banco para salir de un apuro: lo que cubra la cuenta entera. */
export const rescues = (s: HState, i: number, due: number): number[] => LOANS.filter((k) => s.cash[i] + k >= due && bankLends(s, i, k));
export const leaders = (s: HState): number[] => {
  const w = s.cash.map((_, i) => (isOut(s, i) ? -1 : worth(s, i)));
  const m = Math.max(...w);
  return w.map((x, i) => (x === m ? i : -1)).filter((i) => i >= 0);
};
/** Lo que pone cada socio por una obra (o el dueño entero). */
export const buildShare = (s: HState, t: number): number => starCost(t) / (s.half[t] >= 0 ? 2 : 1);
/** Con becarios, la mitad (en múltiplos de cinco). */
export const cheapShare = (s: HState, t: number): number => Math.ceil(buildShare(s, t) / 10) * 5;
export function canBuild(s: HState, i: number, t: number, cheap = false): boolean {
  if (!holds(s, t, i) || s.stars[t] >= MAX_STARS || (s.phase === 'turn' && s.works === t)) return false;
  if (cheap && !s.raw) return false;
  const k = cheap ? cheapShare(s, t) : buildShare(s, t);
  const other = s.half[t] < 0 ? -1 : s.owner[t] === i ? s.half[t] : s.owner[t];
  return s.cash[i] >= k && (other < 0 || s.cash[other] >= k);
}
/** Pueblos donde puede hacer obra; si solo le llega para becarios, también cuentan. */
export const buildable = (s: HState, i: number): number[] => TOWNS.map((_, t) => t).filter((t) => canBuild(s, i, t) || canBuild(s, i, t, true));

/** Las entradas que `i` puede poner ahora: hace falta un hotel, sitio y dinero (a medias, lo ponen los dos). */
export function doorsFor(s: HState, i: number): { at: number; town: number }[] {
  if (!s.gates || isOut(s, i)) return [];
  const ok = townsOf(s, i).filter((t) => {
    const other = s.half[t] < 0 ? -1 : s.owner[t] === i ? s.half[t] : s.owner[t];
    return s.stars[t] > 0 && doorsOf(s, t).length < MAX_DOORS && s.cash[i] >= doorShare(s, t) && (other < 0 || s.cash[other] >= doorShare(s, t));
  });
  return DOOR_SQUARES.filter((at) => s.gates![at] < 0).flatMap((at) => DOORS[at].filter((t) => ok.includes(t)).map((town) => ({ at, town })));
}
export const doorShare = (s: Pick<HState, 'half'>, t: number): number => doorCost(t) / (s.half[t] >= 0 ? 2 : 1);

/** Lo que daría el banco por un pueblo con sus estrellas: de ahí no baja el precio de salida. */
export const bankPrice = (s: Pick<HState, 'stars' | 'gates'>, t: number): number => Math.ceil(invested(s, t) / 20) * 10;
/** La corta: ¿es la última ronda? */
export const lastRound = (s: HState): boolean => s.laps > 0 && (s.lap.some((x) => x >= s.laps) || (!!s.plus && s.round >= s.laps * LAP_ROUNDS));
/** El dinero que lleva encima, de diez en diez. */
export const tens = (s: Pick<HState, 'cash'>, i: number): number => Math.floor(s.cash[i] / 10) * 10;
/** De cuánto en cuánto se cambia una cantidad: con mucho dinero en juego, de cincuenta y de quinientos. */
export const strides = (min: number, max: number): [number, number] => (max - min > 3000 ? [50, 500] : [10, 100]);
/** Lo más que puede pagar otro jugador en una subasta de `i`. */
export const topPurse = (s: HState, i: number): number => Math.max(0, ...alive(s).filter((j) => j !== i).map((j) => tens(s, j)));
/** Pueblos que `i` puede sacar ahora a subasta: solo suyos, con alguien que llegue al precio del banco. */
export function sellable(s: HState, i: number): number[] {
  if (!s.raw || s.phase !== 'turn' || s.done || (s.works ?? -1) >= 0 || isOut(s, i) || lastRound(s)) return [];
  return soleOf(s, i).filter((t) => !pledged(s, t) && (s.unsold?.[t] ?? -1) !== seasonNo(s) && bankPrice(s, t) <= topPurse(s, i));
}
/** Los hoteles de lujo terminados de `i`, y lo que paga por ellos al pasar por la Salida: una noche normal de cada uno (a medias, la mitad). */
export const grand = (s: Pick<HState, 'owner' | 'half' | 'stars'>, i: number): number[] => townsOf(s, i).filter((t) => TOWNS[t].rank === 2 && s.stars[t] === MAX_STARS);
export const upkeep = (s: Pick<HState, 'owner' | 'half' | 'stars' | 'vogue' | 'dear'>, i: number): number => (s.vogue ? grand(s, i).reduce((a, t) => a + (TOWNS[t].price * (s.dear ? FULL_DEAR : FULL)[2]) / (s.half[t] >= 0 ? 2 : 1), 0) : 0);
export const halfPrice = (s: HState, t: number): number => invested(s, t) / 2;

/** Lo que puede decidir el inspector donde está. */
export function rulings(s: Pick<HState, 'visit' | 'closed' | 'round'>): Ruling[] {
  const v = s.visit;
  if (!v) return [];
  const last = s.closed?.[v.town] ?? 0;
  return STAYS[v.stay].grave && (!last || s.round > last + CLOSE_REST) ? ['sube', 'baja', 'cierra'] : ['sube', 'baja'];
}

/** Las estaciones por reloj. */
export interface Sky {
  /** Cuántas han pasado; las pares son verano. */
  no: number;
  /** Lo que lleva esta, en milisegundos de juego y en turnos. */
  ms: number;
  turns: number;
  /** Ya se ha avisado de que se acaba. */
  warned?: true;
  /** Ha salido rara: invierno caluroso o verano lluvioso. */
  odd?: true;
}

export interface HOpts {
  /** Vueltas; 0 para la partida larga. */
  laps: number;
  /** Partida larga: ronda en la que empieza la recta final. */
  rise?: number;
  partners: boolean;
  race: boolean;
  /** Asientos de personas, si se juega con retos en la mesa. */
  folk?: number[];
  /** Con las reglas de la 1.38 (las partidas nuevas). */
  plus?: boolean;
  /** Con las reglas de «capitalismo descarnado». */
  raw?: boolean;
  /** Con un dado para las noches que se queda quien cae en el pueblo de otro. */
  perNight?: boolean;
  /** Con entradas en las casillas de sucesos y precios por categorías. */
  doors?: boolean;
  /** Con corrupción inmobiliaria. */
  dirty?: boolean;
  /** En la corta, quien no puede pagar y no tiene nada que vender pasa a ser inspector. */
  inspector?: boolean;
  /** Con estaciones por minutos, más diferencia de precio y tiempo raro. */
  clock?: boolean;
  /** El narrador explica cada cosa cuando pasa. */
  teach?: boolean;
  /** Con las noches caras. */
  dear?: boolean;
  /** Con préstamos. */
  loans?: boolean;
}

/** La corta acaba, como mucho, en esta ronda por cada vuelta: con un dado se puede ir muy despacio. */
export const LAP_ROUNDS = 5;
/**
 * Quien tira más tarde encuentra menos parcelas libres: empieza con esto de más por cada puesto. Medido con
 * partidas simuladas: sin ello, con cuatro el primero ganaba 36 de cada 100 y el último, 15; con ello, 27 y 23.
 */
export const LATE = 200;
/** Con el dado de las noches, tener hoteles antes pesa más: también se iguala más. Medido con partidas simuladas. */
export const lateOf = (s: { perNight?: boolean; gates?: number[]; doors?: boolean }): number => (s.gates || s.doors ? 1500 : s.perNight ? 1000 : LATE);
/** Pueblos de salida para cada uno cuando son pocos, para que haya noches desde la primera ronda. */
export const HEAD_START: Record<number, number> = { 2: 2, 3: 1 };
function deal(owner: number[], n: number, rng: Rng): void {
  const k = HEAD_START[n] ?? 0;
  const bag = rng.shuffle(TOWNS.map((_, t) => t));
  for (let i = 0; i < n * k; i++) owner[bag[i]] = i % n;
}

export function create(n: number, o: HOpts, seed: number): HState {
  const rng = new Rng(seed);
  const deck = rng.shuffle(POSTCARDS.map((_, i) => i));
  const z = (v: number) => Array.from({ length: n }, () => v);
  const owner: number[] = Array(NT).fill(-1);
  if (o.plus) deal(owner, n, rng);
  const plots: EventKind[] = o.dirty ? rng.shuffle([...PLOTS]).slice(0, 2) : [];
  return {
    n,
    ...(o.plus ? { plus: true as const } : {}),
    ...(o.raw ? { raw: true as const } : {}),
    ...(o.perNight ? { perNight: true as const } : {}),
    ...(o.doors ? { gates: Array(NC).fill(-1), vogue: { up: -1, down: -1 } } : {}),
    ...(o.dirty ? { dirty: { tip: null, plots, airport: false, card: z(0).map(() => false), met: z(-1), front: null, hid: z(0), fined: z(0) } } : {}),
    laps: o.laps,
    ...(o.laps ? {} : { rise: o.rise ?? RISE_FROM }),
    ...(o.laps && !o.inspector ? {} : { out: z(0), verdicts: Array(NT).fill(null), closed: Array(NT).fill(0), stays: [] }),
    ...(o.clock ? { sky: { no: 0, ms: 0, turns: 0 } } : {}),
    ...(o.teach ? { lessons: [] } : {}),
    ...(o.dear ? { dear: true as const } : {}),
    ...(o.loans ? { bank: { debts: z(0).map(() => null), bad: z(0).map(() => false), plea: null, asked: false, short: null, seized: [], print: [], gained: z(0), snubs: [] } } : {}),
    ...(o.folk ? { folk: o.folk } : {}),
    partners: o.partners && n >= 5,
    race: o.race,
    phase: 'turn',
    turn: 0,
    round: 1,
    cash: z(o.dear ? START_DEAR : o.doors ? START_DOORS : START_CASH * scale(o)).map((c, i) => (o.plus ? c + lateOf(o) * i : c)),
    pos: z(0),
    lap: z(0),
    owner,
    half: Array(NT).fill(-1),
    stars: Array(NT).fill(0),
    done: false,
    offered: false,
    offer: null,
    town: -1,
    ask: 0,
    secret: z(-2),
    event: null,
    lastEvent: null,
    heat: -1,
    deck,
    earned: z(0),
    top: null,
    dishes: z(0),
    log: [],
    rev: 0,
    seed: rng.seed,
  };
}

/** Quién tiene que decidir algo ahora mismo (varios a la vez en subastas y sucesos). */
export function pending(s: HState): number[] {
  switch (s.phase) {
    case 'turn':
    case 'buy':
    case 'bus':
    case 'inspect':
    case 'home':
    case 'nights':
    case 'sell':
    case 'door':
    case 'terms':
    case 'short':
      return [s.turn];
    case 'credit':
      return s.bank?.plea ? [s.bank.plea.to] : [];
    case 'prank':
      return s.prank ? [s.prank.by] : [];
    case 'bribe':
      return s.visit ? [s.owner[s.visit.town]] : [];
    case 'trade':
      return s.offer ? [s.offer.to] : [];
    case 'partner':
      return [s.ask ? s.owner[s.town] : s.turn];
    case 'auction':
    case 'event':
      return s.secret.map((v, i) => (v === -1 ? i : -1)).filter((i) => i >= 0);
    default:
      return [];
  }
}

// ---------- Por dentro ----------

type Loose = Step extends infer T ? (T extends Step ? Omit<T, 'c'> : never) : never;
const add = (s: HState, x: Loose): void => {
  s.log.push({ ...x, c: [...s.cash] } as Step);
};

/** Junta el dinero que falta vendiendo al banco a mitad de precio: medias, estrellas y parcelas, de menos a más. */
function raise(s: HState, i: number, k: number): void {
  while (s.cash[i] < k) {
    // Lo que está de aval no es suyo del todo: el banco no lo compra.
    const own = townsOf(s, i).filter((t) => !pledged(s, t));
    if (!own.length) return;
    const shared = own.find((t) => s.half[t] >= 0);
    if (shared !== undefined) {
      const got = r10(invested(s, shared) / 4);
      if (s.owner[shared] === i) s.owner[shared] = s.half[shared];
      s.half[shared] = -1;
      s.cash[i] += got;
      add(s, { t: 'sell', seat: i, town: shared, what: 'half', k: got });
      continue;
    }
    const star = own.filter((t) => s.stars[t] > 0).sort((a, b) => starCost(a) - starCost(b) || s.stars[a] - s.stars[b])[0];
    if (star !== undefined) {
      const got = starCost(star) / 2;
      s.stars[star]--;
      s.cash[i] += got;
      add(s, { t: 'sell', seat: i, town: star, what: 'star', k: got });
      continue;
    }
    // Con la parcela se van sus entradas.
    const lot = own.sort((a, b) => TOWNS[a].price - TOWNS[b].price)[0];
    const got = r10(invested(s, lot) / 2);
    doorsOf(s, lot).forEach((at) => (s.gates![at] = -1));
    s.owner[lot] = -1;
    if (s.verdicts) s.verdicts[lot] = null;
    if (s.closed) s.closed[lot] = 0;
    s.cash[i] += got;
    add(s, { t: 'sell', seat: i, town: lot, what: 'lot', k: got });
  }
}

/** Quita dinero vendiendo si hace falta. Devuelve lo que ha podido pagar; lo demás se friega. */
function charge(s: HState, i: number, k: number): number {
  raise(s, i, k);
  const paid = Math.min(k, s.cash[i]);
  s.cash[i] -= paid;
  return paid;
}
/** Lo que no se ha podido pagar se friega; pasadas las primeras rondas (en la larga, en la recta final), se arruina. */
function forgive(s: HState, i: number, k: number): void {
  if (k <= 0) return;
  if (s.out && (s.rise ? finale(s) : s.round > SAFE_ROUNDS)) {
    // Ya no le queda nada: al juntar el dinero, el banco se ha quedado con todos sus pueblos.
    s.out[i] = 1 + Math.max(...s.out);
    add(s, { t: 'out', seat: i, k, place: 1 + alive(s).length });
    const d = debtOf(s, i);
    if (d) seize(s, i, d, true);
    // Lo que le debían a él se le paga ahora al banco.
    s.bank?.debts.forEach((x, j) => {
      if (x?.by !== i) return;
      x.by = -1;
      add(s, { t: 'cede', seat: i, from: j });
    });
    return;
  }
  s.dishes[i]++;
  add(s, { t: 'dishes', seat: i, k });
}

/** Pierde el aval: se lo queda quien prestó, con sus estrellas y sus entradas; si es del banco, sale a subasta. Lo que faltaba se perdona. */
function seize(s: HState, i: number, d: Loan, ruin = false): void {
  const b = s.bank as Bank;
  b.debts[i] = null;
  b.bad[i] = true;
  const mine = d.by >= 0 && !isOut(s, d.by);
  const was = { ...s, owner: [...s.owner] };
  s.owner[d.town] = mine ? d.by : -1;
  if (!mine) b.seized.push({ town: d.town, from: i });
  add(s, { t: 'seize', seat: i, by: mine ? d.by : -1, town: d.town, k: d.each * d.left, ...(ruin ? { ruin: true as const } : {}) });
  if (mine) tellRoute(s, d.by, d.town, was);
}
/** Al empezar su turno se cobra el plazo. Si no lleva bastante encima, pierde el aval. */
function dun(s: HState, i: number): void {
  const b = s.bank;
  const d = b?.debts[i];
  if (!b || !d || d.on === s.round || isOut(s, i)) return;
  d.on = s.round;
  if (s.cash[i] < d.each) {
    seize(s, i, d);
    return;
  }
  s.cash[i] -= d.each;
  d.left--;
  if (d.by >= 0) {
    s.cash[d.by] += d.each;
    b.gained[d.by] += d.each - d.k / TERMS;
  }
  if (!d.left) b.debts[i] = null;
  add(s, { t: 'quota', seat: i, by: d.by, k: d.each, left: d.left });
}
/** Deja un pueblo como al principio: sin dueño, estrellas ni entradas. */
function clear(s: HState, t: number): void {
  doorsOf(s, t).forEach((at) => (s.gates![at] = -1));
  s.owner[t] = -1;
  s.stars[t] = 0;
  if (s.verdicts) s.verdicts[t] = null;
  if (s.closed) s.closed[t] = 0;
}
/** El banco subasta los avales que se ha quedado, entre todos menos quien lo ha perdido. Dice si hay subasta. */
function hammer(s: HState, then: 'end' | 'begin'): boolean {
  const b = s.bank;
  while (b?.seized.length) {
    const { town, from } = b.seized[0];
    s.secret = s.cash.map((c, i) => (i === from || isOut(s, i) ? -2 : c >= 10 ? -1 : 0));
    if (s.secret.includes(-1)) {
      b.hammer = then;
      s.town = town;
      s.phase = 'auction';
      return true;
    }
    clear(s, town);
    b.seized.shift();
  }
  return false;
}
/** Se cierra el préstamo: el dinero, ahora; el primer plazo, en su próximo turno. */
function grant(s: HState, i: number, by: number, k: number, town: number, pct: number, rng: Rng, small = true): void {
  const b = s.bank as Bank;
  s.cash[i] += k;
  if (by >= 0) s.cash[by] -= k;
  let print: number | undefined;
  if (by < 0 && small) {
    if (!b.print.length) b.print = rng.shuffle(SMALL_PRINT.map((_, n) => n));
    print = b.print.pop() as number;
    s.cash[i] += SMALL_PRINT[print].k;
  }
  b.debts[i] = { by, k, town, each: quota(k, pct), left: TERMS, on: s.round };
  add(s, { t: 'loan', seat: i, by, town, k, pct, each: quota(k, pct), ...(print !== undefined ? { print } : {}) });
}

/**
 * Cambia la temporada y cambia la moda: un hotel de los que no son de lujo cobra el doble y uno de lujo, la
 * mitad. Casi siempre cae en desgracia el que más cobra y se pone de moda uno de quien va último.
 */
function trend(s: HState, rng: Rng): void {
  s.vogue = { up: -1, down: -1 };
  const open = TOWNS.map((_, t) => t).filter((t) => s.owner[t] >= 0 && s.stars[t] > 0 && !shut(s, t));
  const any = (all: number[]): number => (all.length ? all[rng.int(all.length)] : -1);
  const all = alive(s);
  const total = all.map((i) => worth(s, i));
  const [top, low] = [all[total.indexOf(Math.max(...total))], all[total.indexOf(Math.min(...total))]];
  const lux = open.filter((t) => TOWNS[t].rank === 2);
  const rest = open.filter((t) => TOWNS[t].rank < 2);
  const against = rng.float() < TREND_BIAS;
  const poor = rest.filter((t) => holds(s, t, low));
  const others = rest.filter((t) => !holds(s, t, top));
  const down = against && lux.length ? lux.sort((a, b) => night(s, b) - night(s, a))[0] : any(lux);
  const up = any(against ? (poor.length ? poor : others.length ? others : rest) : rest);
  s.vogue = { up, down };
  if (up >= 0 || down >= 0) add(s, { t: 'vogue', up, down });
}
/** Al pasar por la Salida, los hoteles de lujo terminados cuestan dinero: si no cae nadie, su dueño pierde. */
function maintain(s: HState, i: number): void {
  const due = upkeep(s, i);
  if (!due) return;
  const towns = grand(s, i);
  const k = charge(s, i, due);
  add(s, { t: 'upkeep', seat: i, k, due, towns });
  forgive(s, i, due - k);
}

/** Paga lo que duerme en un pueblo de otro (a medias si es una sociedad): `nights` noches si se paga por noche. */
function sleep(s: HState, i: number, t: number, nights = 1, rolled = false, free = false): void {
  if (shut(s, t)) {
    add(s, { t: 'shut', seat: i, town: t });
    return;
  }
  const each = night(s, t);
  const due = each * nights;
  const plain = night(s, t, s.stars[t], 0) * nights;
  // Con la tarjeta opaca paga la empresa.
  const paid = free ? due : charge(s, i, due);
  const kept = s.dirty?.front?.town === t && s.round <= s.dirty.front.until;
  const o = s.owner[t];
  const h = s.half[t];
  // Siempre múltiplos de cinco: si la mitad no es exacta, el pico es del dueño.
  const mine = Math.ceil(paid / 10) * 5;
  // Si el cuñado se ha quedado el pueblo, el dinero también es para él.
  const to: [number, number][] = kept ? [] : h >= 0 ? [[o, mine], [h, paid - mine]] : [[o, paid]];
  for (const [j, k] of to) {
    s.cash[j] += k;
    s.earned[j] += k;
  }
  if (!free && paid > 0 && (!s.top || paid > s.top.k)) s.top = { k: paid, seat: i, town: t };
  const verdict = s.verdicts?.[t];
  if (!free) (s.spent ??= s.cash.map(() => 0))[i] += paid;
  add(s, { t: 'pay', seat: i, town: t, k: paid, due, to, ...(verdict ? { verdict, plain } : {}), ...(s.perNight ? { nights, each } : {}), ...(rolled ? { rolled } : {}), ...(free ? { free } : {}), ...(kept ? { kept } : {}) });
  forgive(s, i, due - paid);
}

function eventOptions(s: HState): EventKind[] {
  const out: EventKind[] = ['puente', 'noticia'];
  if (s.race) out.push('maleta');
  if (new Set(TOWNS.flatMap((_, t) => [s.owner[t], s.half[t]]).filter((x) => x >= 0)).size >= 2) out.push('boda');
  if (s.stars.some((x) => x >= POOL_STARS) && s.round > s.heat) out.push('ola');
  if (alive(s).length >= VOTERS) out.push('culpa');
  if ((s.folk?.length ?? 0) >= VOTERS) out.push('reto');
  if (s.raw && alive(s).filter((i) => s.cash[i] >= 100).length >= 2) out.push('hacienda');
  const d = s.dirty;
  if (d) {
    if (d.plots.includes('testaferro') && fronts(s).length) out.push('testaferro');
    if (d.plots.includes('costas') && coasts(s).length) out.push('costas');
    if (d.plots.includes('amnistia') && (d.hid.some(Boolean) || d.fined.some(Boolean))) out.push('amnistia');
    if (airportOk(s)) out.push('aeropuerto');
  }
  return out;
}

function startEvent(s: HState, from: 'square' | 'season', rng: Rng): void {
  const all = eventOptions(s);
  const fresh = all.filter((k) => k !== s.lastEvent);
  // El aeropuerto sale una vez por partida, seguro.
  const plots = all.filter((k) => s.dirty?.plots.includes(k));
  const kind = from === 'season' && s.round >= AIRPORT_ROUND && airportOk(s) ? 'aeropuerto' : plots.length && rng.float() < PLOT_ODDS ? rng.pick(plots) : rng.pick(fresh.length ? fresh : all);
  s.lastEvent = kind;
  let options: number[] = [];
  // En el puente también van los inspectores, que duermen invitados pero hacen bulto.
  s.secret = Array.from({ length: s.n }, (_, i) => (kind !== 'puente' && isOut(s, i) ? -2 : -1));
  if (kind === 'puente') {
    // Cuatro destinos: primero los que tienen dueño, para que haya negocio.
    const owned = rng.shuffle(TOWNS.map((_, t) => t).filter((t) => s.owner[t] >= 0));
    const free = rng.shuffle(TOWNS.map((_, t) => t).filter((t) => s.owner[t] < 0));
    options = [...owned, ...free].slice(0, 4).sort((a, b) => a - b);
  }
  let ask: number | undefined;
  if (kind === 'culpa' || kind === 'reto') {
    const decks = (s.asks ??= { culpa: [], reto: [] });
    if (!decks[kind].length) decks[kind] = rng.shuffle(Array.from({ length: ASKS[kind] }, (_, i) => i));
    ask = decks[kind].pop() as number;
    // Se señala a quien sigue en pie; los retos son solo cosa de personas, inspectores incluidos.
    options = kind === 'culpa' ? alive(s) : [...(s.folk as number[])];
    s.secret = s.secret.map((_, i) => (kind === 'culpa' || options.includes(i) ? -1 : -2));
  }
  if (kind === 'boda') s.secret = s.secret.map((_, i) => (townsOf(s, i).length ? -1 : -2));
  // Quien no lleva ni diez pesetas no tiene nada que declarar.
  if (kind === 'hacienda') s.secret = s.cash.map((_, i) => (isOut(s, i) ? -2 : tens(s, i) ? -1 : 0));
  if (s.dirty) s.dirty.plots = s.dirty.plots.filter((k) => k !== kind);
  if (kind === 'testaferro' || kind === 'costas') {
    // Es cosa de uno solo: en su turno, de quien ha caído; si no, de cualquiera.
    const all = kind === 'costas' ? coasts(s) : fronts(s);
    const mine = all.filter((t) => s.owner[t] === s.turn);
    const t = rng.pick(from === 'square' && mine.length ? mine : all);
    options = [t];
    s.secret = s.secret.map((_, i) => (i === s.owner[t] ? -1 : -2));
  }
  if (kind === 'aeropuerto' && s.dirty) {
    s.dirty.airport = true;
    options = alive(s);
  }
  s.event = { kind, from, options, ...(ask !== undefined ? { ask } : {}) };
  s.phase = 'event';
  add(s, { t: 'event', kind });
  if (kind === 'aeropuerto' && s.dirty) {
    const k = options.reduce((a, i) => {
      const x = Math.min(AIRPORT, tens(s, i));
      s.cash[i] -= x;
      return a + x;
    }, 0);
    s.dirty.pot = { seat: rng.pick(options), k };
    add(s, { t: 'airport', k });
  }
  if (kind === 'amnistia') {
    amnesty(s);
    closeEvent(s, rng);
  }
  if (kind === 'noticia') {
    headline(s, rng);
    closeEvent(s, rng);
  }
  if (kind === 'ola') {
    s.heat = s.round + 1;
    add(s, { t: 'heat' });
    closeEvent(s, rng);
  }
}

/** Pueblos que se pueden poner a nombre del cuñado y hoteles de playa que se pasan de la raya: de uno solo y con estrellas. */
const fronts = (s: HState): number[] => alive(s).flatMap((i) => soleOf(s, i).filter((t) => s.stars[t] >= 1));
const coasts = (s: HState): number[] => fronts(s).filter((t) => TOWNS[t].kind === 'p' && s.stars[t] >= 2);
const airportOk = (s: HState): boolean => !!s.dirty && !s.dirty.airport && alive(s).length >= VOTERS && s.round > 2 && !finale(s);
/** Lo que se ahorra quien pone un pueblo a nombre del cuñado, la mordida de Costas y el sobre del concejal. */
export const frontSaves = (s: Pick<HState, 'stars' | 'gates'>, t: number): number => r10((invested(s, t) * FRONT) / 100);
export const coastBribe = (t: number): number => r10((starCost(t) * COAST_BRIBE) / 100);
export const envelope = (t: number): number => r10((starCost(t) * ENVELOPE) / 100);
/** Dónde puede el concejal regalarle una estrella: en lo que es solo suyo y con dinero para el sobre. */
export const greasable = (s: HState, i: number): number[] => (s.dirty && !isOut(s, i) && s.dirty.met[i] !== seasonNo(s) ? soleOf(s, i).filter((t) => s.stars[t] < MAX_STARS && s.cash[i] >= envelope(t)) : []);
/** La tarjeta opaca, una vez por jugador. En la recta final ya no la acepta nadie: las noches valen demasiado. */
export const canCard = (s: HState, i: number): boolean => !!s.dirty && !s.dirty.card[i] && !finale(s) && !isOut(s, i);
/** ¿Puede comprar ahora el pueblo de su soplo? */
export const canScoop = (s: HState, i: number): boolean => {
  const tip = s.dirty?.tip;
  return !!tip && tip.seat === i && !isOut(s, i) && s.owner[tip.town] < 0 && s.cash[i] >= TOWNS[tip.town].price;
};

/** Amnistía: se sabe quién escondió dinero, no pasa nada y se devuelven las multas. */
function amnesty(s: HState): void {
  const d = s.dirty as Dirty;
  const back = d.fined.map((k, i) => (isOut(s, i) ? 0 : k));
  back.forEach((k, i) => (s.cash[i] += k));
  add(s, { t: 'amnesty', hid: [...d.hid], back });
  d.hid = d.hid.map(() => 0);
  d.fined = d.fined.map(() => 0);
}

/** Cambia la temporada: se sabe si el soplo era verdad y le dan otro a alguien, casi siempre a quien va último. */
function rumour(s: HState, rng: Rng): void {
  const d = s.dirty as Dirty;
  if (d.tip) {
    const { seat, town, real } = d.tip;
    const was = s.stars[town];
    if (real && s.owner[town] >= 0) s.stars[town] = Math.min(MAX_STARS, was + SCOOP_STARS);
    add(s, { t: 'reveal', seat, town, real, stars: s.stars[town] - was });
    d.tip = null;
  }
  if (finale(s) || lastRound(s) || (s.rise && s.round + SEASON_ROUNDS > s.rise)) return;
  const all = alive(s);
  const w = all.map((i) => worth(s, i));
  const seat = rng.float() < 0.6 ? all[w.indexOf(Math.min(...w))] : rng.pick(all);
  const free = TOWNS.map((_, t) => t).filter((t) => s.owner[t] < 0);
  if (!free.length) return;
  const town = rng.pick(free);
  d.tip = { seat, town, real: rng.float() * 100 < SCOOP_TRUE };
  add(s, { t: 'tip', seat, town });
}

/** Responde quien tiene el pueblo del suceso: al cuñado o a Costas. */
function answerPlot(s: HState, yes: boolean, rng: Rng): void {
  const ev = s.event as NonNullable<HState['event']>;
  const t = ev.options[0];
  const seat = s.owner[t];
  const die = yes ? rng.die() : 0;
  if (ev.kind === 'testaferro') {
    const k = yes ? frontSaves(s, t) : 0;
    const kept = yes && die <= KEEPS;
    s.cash[seat] += k;
    if (kept && s.dirty) s.dirty.front = { town: t, until: s.round + 1 };
    add(s, { t: 'front', seat, town: t, yes, k, die, kept });
  } else {
    const bribe = yes ? Math.min(coastBribe(t), s.cash[seat]) : 0;
    s.cash[seat] -= bribe;
    const down = !yes || die <= COAST;
    if (down) s.stars[t]--;
    add(s, { t: 'coast', seat, town: t, bribe, die, down });
  }
}

/** «Última hora»: cobran o pagan los que siguen en pie; como mucho, lo que lleven encima. */
function headline(s: HState, rng: Rng): void {
  const decks = (s.asks ??= { culpa: [], reto: [] });
  if (!decks.noticia?.length) decks.noticia = rng.shuffle(NEWS.map((_, i) => i));
  const ask = decks.noticia.pop() as number;
  const per = NEWS[ask].per;
  const k = NEWS[ask].k * scale(s);
  const all = alive(s);
  const w = s.cash.map((_, i) => worth(s, i));
  const end = (per === 'primero' ? Math.max : Math.min)(...all.map((i) => w[i]));
  const times = (i: number): number => {
    if (per === 'cabeza') return 1;
    if (per === 'primero' || per === 'ultimo') return w[i] === end ? 1 : 0;
    return townsOf(s, i).reduce((a, t) => a + (per === 'pueblo' ? 1 : s.stars[t]), 0);
  };
  const paid = s.cash.map((c, i) => (all.includes(i) ? Math.max(-c, k * times(i)) || 0 : 0));
  paid.forEach((x, i) => (s.cash[i] += x));
  add(s, { t: 'news', ask, paid });
}

function closeEvent(s: HState, rng: Rng): void {
  const from = s.event?.from;
  s.event = null;
  s.secret = Array.from({ length: s.n }, () => -2);
  if (from === 'square') checkIn(s, rng);
  else if (alive(s).length < 2) endTurn(s, rng);
  else begin(s);
}

/** Empieza (o sigue) el turno de `s.turn`: lo primero, el plazo del préstamo. Quien se ha arruinado también tira: es inspector. */
function begin(s: HState): void {
  if (hammer(s, 'begin')) return;
  dun(s, s.turn);
  if (hammer(s, 'begin')) return;
  s.phase = 'turn';
}

/**
 * El inspector ha tirado: visita el hotel donde cae o, si ahí no hay ninguno abierto, sigue hasta el
 * siguiente que tenga delante. En el hotel le pasa algo y le toca dictar sentencia.
 */
function inspect(s: HState, i: number, rng: Rng): void {
  const from = s.pos[i];
  // Por una entrada también se llega al hotel.
  const open = (at: number) => {
    const t = hostOf(s, at);
    return t >= 0 && s.owner[t] >= 0 && s.stars[t] > 0 && !shut(s, t);
  };
  const k = SQUARES.findIndex((_, d) => open((from + d) % NC));
  if (k < 0) {
    add(s, { t: 'idle', seat: i });
    endTurn(s, rng);
    return;
  }
  const to = (from + k) % NC;
  if (k) {
    s.pos[i] = to;
    add(s, { t: 'cruise', seat: i, from, to });
  }
  if (!s.stays?.length) s.stays = stayDeck(rng);
  s.verdicts ??= Array(NT).fill(null);
  s.closed ??= Array(NT).fill(0);
  s.visit = { town: hostOf(s, to), stay: s.stays.pop() as number };
  // Antes de que decida, el dueño puede ofrecerle algo por debajo de la mesa.
  s.phase = s.raw && s.cash[s.owner[s.visit.town]] >= bribes(s)[1] ? 'bribe' : 'inspect';
  add(s, { t: 'stay', seat: i, ...s.visit });
}

/** Los sucesos del inspector, barajados: de dos en dos, uno bueno y otro malo, para que no salgan rachas. */
function stayDeck(rng: Rng): number[] {
  const all = rng.shuffle(STAYS.map((_, n) => n));
  const good = all.filter((n) => STAYS[n].good);
  const bad = all.filter((n) => !STAYS[n].good);
  return good.flatMap((g, k) => rng.shuffle([g, bad[k]]));
}

/** El reloj de las estaciones, al empezar cada turno: avisa si queda poco y, si ya ha avisado, cambia. */
function weather(s: HState, sky: Sky, rng: Rng): boolean {
  sky.turns++;
  // Con mucha gente o mucha calma, una temporada dura al menos una ronda: da tiempo a usar el soplo.
  if (sky.ms < SEASON_MS - WARN_MS || sky.turns < s.n - 1) return false;
  if (!sky.warned) {
    sky.warned = true;
    add(s, { t: 'soon', season: sky.no % 2 ? 0 : 1 });
    return false;
  }
  if (sky.ms < SEASON_MS || sky.turns < s.n) return false;
  const odd = !sky.odd && rng.float() < ODD;
  s.sky = { no: sky.no + 1, ms: 0, turns: 0, ...(odd ? { odd: true as const } : {}) };
  return true;
}

function endTurn(s: HState, rng: Rng): void {
  s.done = false;
  if (s.plus) s.works = -1;
  s.offered = false;
  s.offer = null;
  s.town = -1;
  s.ask = 0;
  if (s.bank) {
    s.bank.asked = false;
    s.bank.plea = null;
    s.bank.short = null;
  }
  // Si solo queda uno en pie, ha ganado: en la larga y en la corta.
  if (alive(s).length < 2 || (s.laps && s.turn === s.n - 1 && lastRound(s))) {
    s.phase = 'over';
    s.turn = 0;
    return;
  }
  if (hammer(s, 'end')) return;
  s.turn = (s.turn + 1) % s.n;
  const lap = s.turn === 0;
  const was = season(s);
  if (lap) s.round++;
  const turned = s.sky ? weather(s, s.sky, rng) : season(s) !== was;
  if (lap && s.plus && s.laps && s.round === s.laps * LAP_ROUNDS) add(s, { t: 'last', seat: -1 });
  if (turned) add(s, { t: 'season', season: season(s), ...(s.sky?.odd ? { odd: true as const } : {}) });
  if (turned && s.dirty) rumour(s, rng);
  if (turned && s.vogue) trend(s, rng);
  if (lap && finale(s)) add(s, { t: 'rise', pct: Math.round(climb(s) * 100), first: s.round === s.rise });
  // Si ha salido rara, eso ya es el suceso.
  if (turned && !s.sky?.odd) {
    startEvent(s, 'season', rng);
  } else begin(s);
}

function openAuction(s: HState, t: number, rng: Rng): void {
  s.town = t;
  s.phase = 'auction';
  s.secret = s.cash.map((c, i) => (isOut(s, i) ? -2 : c >= 10 ? -1 : 0));
  if (!s.secret.includes(-1)) endTurn(s, rng);
}

/** Dinero de uno a otro por una broma: como mucho, lo que lleve encima. Nadie vende ni se arruina por esto. */
function pass(s: HState, from: number, to: number, k: number): number {
  const paid = Math.min(k, s.cash[from]);
  s.cash[from] -= paid;
  s.cash[to] += paid;
  return paid;
}

/** La postal: dinero para quien la saca o, si mete a otro, entre los dos (o entre todos). */
function postcard(s: HState, i: number, rng: Rng): void {
  if (!s.deck.length) s.deck = rng.shuffle(POSTCARDS.map((_, k) => k));
  const card = s.deck.pop() as number;
  const { who, swap } = POSTCARDS[card];
  const k = POSTCARDS[card].k * scale(s);
  if (who) {
    const others = alive(s).filter((j) => j !== i);
    const them = who === 'otro' ? [rng.pick(others)] : others;
    let got = 0;
    for (const j of them) got += k >= 0 ? pass(s, j, i, k) : -pass(s, i, j, -k);
    if (swap) [s.pos[i], s.pos[them[0]]] = [s.pos[them[0]], s.pos[i]];
    add(s, { t: 'postal', seat: i, card, k: got, ...(who === 'otro' ? { other: them[0] } : {}) });
  } else if (k >= 0) {
    s.cash[i] += k;
    add(s, { t: 'postal', seat: i, card, k });
  } else {
    const paid = charge(s, i, -k);
    add(s, { t: 'postal', seat: i, card, k });
    forgive(s, i, -k - paid);
  }
}

/** Se duerme la siesta: otro (una persona, si la hay) elige qué ponerle en el coche. */
function nap(s: HState, i: number, rng: Rng): void {
  (s.naps ??= s.cash.map(() => 0))[i]++;
  const others = s.cash.map((_, j) => j).filter((j) => j !== i);
  const people = others.filter((j) => s.folk?.includes(j));
  const by = rng.pick(people.length ? people : others);
  const now = s.props?.[i] ?? -1;
  s.prank = { by, options: rng.shuffle(Array.from({ length: PROPS }, (_, k) => k).filter((k) => k !== now)).slice(0, 3) };
  s.phase = 'prank';
  add(s, { t: 'nap', seat: i, by });
}

/** Si con el pueblo `t` alguien junta ruta, se cuenta: `was` es quién tenía cada pueblo antes. */
function tellRoute(s: HState, seat: number, t: number, was: Pick<HState, 'plus' | 'owner' | 'half'>): void {
  const k = routeBonus(s, t);
  // La misma ruta con uno más no cambia nada hasta tenerla entera.
  const before = Math.max(0, ...ROUTES[routeOf[t]].towns.filter((x) => holds(was, x, seat)).map((x) => routeBonus(was, x)));
  if (k > before) add(s, { t: 'route', seat, route: routeOf[t], all: k === ROUTE_ALL });
}

/** Una estrella más: la paga el dueño, o a medias con su socio. Con becarios cuesta la mitad y se tira un dado. */
function construct(s: HState, seat: number, t: number, cheap: boolean, rng: Rng): void {
  const k = cheap ? cheapShare(s, t) : buildShare(s, t);
  s.cash[s.owner[t]] -= k;
  if (s.half[t] >= 0) s.cash[s.half[t]] -= k;
  const all = k * (s.half[t] >= 0 ? 2 : 1);
  const die = cheap ? rng.die() : 0;
  if (cheap && die <= CRASH) {
    (s.flops ??= s.cash.map(() => 0))[seat]++;
    add(s, { t: 'crash', seat, town: t, k: all, die });
    return;
  }
  s.stars[t]++;
  add(s, { t: 'build', seat, town: t, stars: s.stars[t], k: all, ...(cheap ? { die } : {}) });
}

/** Lo que pasa al parar en un pueblo. */
function visit(s: HState, t: number, rng: Rng): void {
  const i = s.turn;
  s.town = t;
  if (s.owner[t] < 0) {
    if (s.cash[i] >= TOWNS[t].price) s.phase = 'buy';
    else openAuction(s, t, rng);
    return;
  }
  if (holds(s, t, i)) {
    // En casa se puede hacer una obra al momento, sin gastar la del turno.
    if (s.plus && (canBuild(s, i, t) || canBuild(s, i, t, true))) {
      s.phase = 'home';
      return;
    }
    add(s, { t: 'rest', seat: i, town: t });
    endTurn(s, rng);
    return;
  }
  lodge(s, t, rng);
}

/** Duerme en el pueblo de otro. `door`: ha entrado por la entrada de esa casilla. */
function lodge(s: HState, t: number, rng: Rng, door = -1): void {
  if (s.perNight && !shut(s, t)) {
    // Antes de pagar, un dado: las noches que se queda.
    s.phase = 'nights';
    add(s, { t: 'arrive', seat: s.turn, town: t, k: night(s, t), ...(door >= 0 ? { door } : {}) });
    return;
  }
  sleep(s, s.turn, t);
  afterSleep(s, t, rng);
}

/** Ya ha pasado el suceso de la casilla: si hay una entrada de otro, se queda a dormir. */
function checkIn(s: HState, rng: Rng): void {
  const i = s.turn;
  // Una postal puede haberle cambiado el coche de sitio: donde esté ahora.
  const at = s.pos[i];
  const t = typeof SQUARES[at] === 'number' ? -1 : hostOf(s, at);
  if (alive(s).length < 2 || isOut(s, i) || t < 0 || s.owner[t] < 0 || holds(s, t, i)) {
    endTurn(s, rng);
    return;
  }
  s.town = t;
  lodge(s, t, rng, at);
}

/** Ya ha pagado: si puede, propone ir a medias; si no, acaba el turno. */
function afterSleep(s: HState, t: number, rng: Rng): void {
  const i = s.turn;
  if (s.partners && !shut(s, t) && s.stars[t] >= 1 && s.half[t] < 0 && s.owner[t] >= 0 && !pledged(s, t) && s.cash[i] >= halfPrice(s, t)) {
    s.phase = 'partner';
    s.ask = 0;
    return;
  }
  endTurn(s, rng);
}

function land(s: HState, rng: Rng): void {
  const i = s.turn;
  // Lo que lleves en el techo se lo pegas a quien pilles en la misma casilla.
  const prop = s.props?.[i] ?? -1;
  if (s.props && prop >= 0) {
    const to = s.pos.findIndex((p, j) => j !== i && p === s.pos[i] && (s.props as number[])[j] < 0);
    if (to >= 0) {
      s.props[i] = -1;
      s.props[to] = prop;
      add(s, { t: 'stick', seat: i, to, prop });
    }
  }
  if (isOut(s, i)) {
    inspect(s, i, rng);
    return;
  }
  const q = SQUARES[s.pos[i]];
  if (typeof q === 'number') {
    visit(s, q, rng);
    return;
  }
  if (q === 'E') {
    startEvent(s, 'square', rng);
    return;
  }
  if (q === 'B') {
    s.phase = 'bus';
    return;
  }
  if (q === 'Z') {
    nap(s, i, rng);
    return;
  }
  if (q === 'P') {
    postcard(s, i, rng);
  } else if (q === 'F' || q === 'L') {
    const k = (q === 'F' ? 50 : 100) * scale(s);
    s.cash[i] += k;
    add(s, { t: 'gain', seat: i, k, why: q });
  } else if (q === 'I') {
    const k = PER_STAR * scale(s) * townsOf(s, i).reduce((a, t) => a + s.stars[t], 0);
    const paid = charge(s, i, k);
    add(s, { t: 'lose', seat: i, k, why: 'I' });
    forgive(s, i, k - paid);
  }
  checkIn(s, rng);
}

/** El mejor sobre; si empatan, el primero en jugar a partir de quien paró en el pueblo. */
export function bestBid(bids: number[], turn: number): number {
  let best = -1;
  for (let k = 0; k < bids.length; k++) {
    const i = (turn + k) % bids.length;
    if (bids[i] > 0 && (best < 0 || bids[i] > bids[best])) best = i;
  }
  return best;
}

/** Acaba la subasta de un pueblo con dueño. Quien vende aún no ha tirado: vuelve a su turno, sin más obras ni tratos. */
function closeLot(s: HState, sold: boolean): void {
  // Vender no, sondear tampoco: lo que no se vende no vuelve a subasta hasta la temporada siguiente.
  if (!sold) (s.unsold ??= Array(NT).fill(-1))[s.town] = seasonNo(s);
  s.lot = null;
  s.best = null;
  s.town = -1;
  s.done = true;
  begin(s);
}

function settle(s: HState, rng: Rng): void {
  if (s.phase === 'auction') {
    const w = bestBid(s.secret, s.turn);
    const k = w >= 0 ? s.secret[w] : 0;
    if (w >= 0 && !s.lot) {
      s.cash[w] -= k;
      s.owner[s.town] = w;
    }
    add(s, { t: 'bids', town: s.town, bids: [...s.secret], winner: w, k, ...(s.lot ? { lot: s.lot } : {}), ...(s.bank?.hammer ? { seized: s.bank.seized[0].from } : {}) });
    const bids = s.secret;
    s.secret = s.secret.map(() => -2);
    if (s.lot) {
      // Con los sobres abiertos, quien vende decide si le vale la mejor puja.
      if (w >= 0) {
        s.best = { seat: w, k, bids };
        s.phase = 'sell';
      } else closeLot(s, false);
      return;
    }
    if (w >= 0) tellRoute(s, w, s.town, { ...s, owner: s.owner.map((o, t) => (t === s.town ? -1 : o)) });
    if (s.bank?.hammer) {
      const then = s.bank.hammer;
      delete s.bank.hammer;
      s.bank.seized.shift();
      if (w < 0) clear(s, s.town);
      s.town = -1;
      if (then === 'begin') {
        begin(s);
        return;
      }
    }
    endTurn(s, rng);
    return;
  }
  const ev = s.event;
  if (!ev) return;
  if (ev.kind === 'puente') {
    const picks = [...s.secret];
    const count = ev.options.map((t) => picks.filter((p) => p === t).length);
    const m = Math.max(...count);
    const crowd = m >= 2 ? ev.options.filter((_, k) => count[k] === m) : [];
    add(s, { t: 'bridge', picks, crowd });
    for (const t of crowd) for (let i = 0; i < s.n; i++) if (picks[i] === t && !isOut(s, i) && s.owner[t] >= 0 && !holds(s, t, i)) sleep(s, i, t, s.perNight ? BRIDGE_NIGHTS : 1);
  } else if (ev.kind === 'boda') {
    const offers = [...s.secret];
    const k = Math.min(...offers.filter((x) => x > 0));
    const winners = offers.map((x, i) => (x === k ? i : -1)).filter((i) => i >= 0);
    const each = Math.floor(k / winners.length / 5) * 5;
    for (const i of winners) s.cash[i] += each;
    add(s, { t: 'wedding', offers, winners, k: each });
  }
  if (ev.kind === 'aeropuerto') planes(s);
  if (ev.kind === 'testaferro' || ev.kind === 'costas') answerPlot(s, s.secret[s.owner[ev.options[0]]] === 1, rng);
  if (ev.kind === 'culpa' || ev.kind === 'reto') vote(s, ev.kind, ev.ask ?? 0);
  if (ev.kind === 'hacienda') taxes(s, rng);
  closeEvent(s, rng);
}

/** Se vota quién se ha quedado el dinero del aeropuerto. Si aciertan, lo devuelve y pone otro tanto de su bolsillo. */
function planes(s: HState): void {
  const d = s.dirty as Dirty;
  const { seat, k } = d.pot as { seat: number; k: number };
  delete d.pot;
  const picks = [...s.secret];
  const count = s.cash.map((_, i) => picks.filter((p) => p === i).length);
  const m = Math.max(...count);
  const caught = m >= 2 && count[seat] === m;
  const was = [...s.cash];
  if (!caught) s.cash[seat] += k;
  else {
    const others = alive(s).filter((i) => i !== seat);
    const own = Math.min(k, s.cash[seat]);
    s.cash[seat] -= own;
    const each = Math.floor((k + own) / others.length / 10) * 10;
    for (const i of others) s.cash[i] += each;
  }
  add(s, { t: 'planes', picks, seat, caught, k, paid: s.cash.map((c, i) => c - was[i]) });
}

/** Se cuentan los votos de «¿Quién ha sido?» o de un reto. */
function vote(s: HState, kind: 'culpa' | 'reto', ask: number): void {
  const picks = [...s.secret];
  const count = s.cash.map((_, i) => picks.filter((p) => p === i).length);
  const m = Math.max(...count);
  const top = count.map((c, i) => (c === m ? i : -1)).filter((i) => i >= 0);
  if (kind === 'culpa') {
    // Con un voto cada uno no hay culpable. Cobran quienes han acertado a señalar.
    const guilty = m >= 2 ? top : [];
    const was = [...s.cash];
    for (const g of guilty) {
      (s.blamed ??= s.cash.map(() => 0))[g]++;
      picks.forEach((p, i) => p === g && !isOut(s, i) && pass(s, g, i, BLAME * scale(s)));
    }
    add(s, { t: 'blame', ask, picks, guilty, paid: s.cash.map((c, i) => c - was[i]) });
    return;
  }
  const k = Math.floor((PRIZE * scale(s)) / top.length / 10) * 10;
  for (const i of top) {
    (s.stage ??= s.cash.map(() => 0))[i]++;
    if (!isOut(s, i)) s.cash[i] += k;
  }
  add(s, { t: 'contest', ask, picks, winners: top, k });
}

/** Hacienda: cada uno paga un tanto de lo que declara y le revisan el bolsillo a uno. La multa, como mucho, lo que lleve. */
function taxes(s: HState, rng: Rng): void {
  const said = s.secret.map((k) => (k < 0 ? -1 : k));
  const real = s.cash.map((_, i) => tens(s, i));
  const was = [...s.cash];
  const who = rng.pick(alive(s));
  said.forEach((k, i) => {
    if (k > 0) s.cash[i] -= Math.round((k * TAX) / 500) * 5;
  });
  const hidden = Math.max(0, real[who] - said[who]);
  const fine = Math.min(FINE * hidden, s.cash[who]);
  s.cash[who] -= fine;
  if (fine) (s.fines ??= s.cash.map(() => 0))[who] += fine;
  if (s.dirty) {
    const d = s.dirty;
    said.forEach((k, i) => k >= 0 && (d.hid[i] += Math.max(0, real[i] - k)));
    d.fined[who] += fine;
  }
  add(s, { t: 'tax', said, real, paid: was.map((c, i) => c - s.cash[i]), who, hidden, fine });
}

/** Pone un sobre o elección; cuando están todos, se resuelve. */
function put(s: HState, seat: number, v: number, rng: Rng): boolean {
  s.secret[seat] = v;
  if (s.secret.includes(-1)) return false;
  settle(s, rng);
  return true;
}

export function checkOffer(s: HState, o: Offer): string | null {
  if (o.to === o.from || !(o.to >= 0 && o.to < s.n) || isOut(s, o.to)) return 'Elige con quién quieres tratar.';
  if (o.give === null && o.get === null) return 'En un trato tiene que haber al menos un pueblo.';
  if (o.give !== null && !soleOf(s, o.from).includes(o.give)) return 'Ese pueblo no es solo tuyo.';
  if (o.get !== null && !soleOf(s, o.to).includes(o.get)) return 'Ese pueblo no es solo suyo.';
  if ((o.give !== null && pledged(s, o.give)) || (o.get !== null && pledged(s, o.get))) return 'Ese pueblo está de aval: no se toca hasta pagar el préstamo.';
  if (!Number.isInteger(o.cash) || o.cash % 10) return 'El dinero va de diez en diez.';
  if (o.cash > s.cash[o.from]) return 'No tienes tanto dinero.';
  if (-o.cash > s.cash[o.to]) return 'No tiene tanto dinero.';
  return null;
}

/** Juega una acción. Devuelve el nuevo estado o el motivo por el que no se puede. */
export function act(s0: HState, seat: number, a: Act): HState | string {
  if (s0.phase === 'over') return 'La partida ha terminado.';
  if (!pending(s0).includes(seat)) return 'Ahora no te toca.';
  const s: HState = structuredClone(s0);
  s.log = [];
  const rng = new Rng(s.seed);
  let moved = true;
  switch (a.t) {
    case 'roll': {
      if (s.phase !== 'turn') return 'Ahora no se tira.';
      const d = a.n === 1 && s.plus ? [rng.die()] : [rng.die(), rng.die()];
      const from = s.pos[seat];
      const to = (from + d.reduce((x, y) => x + y, 0)) % NC;
      // Quién va último se mira antes de mover: así la ayuda no depende de la propia paga.
      const w = s.cash.map((_, i) => worth(s, i));
      const last = !isOut(s, seat) && w[seat] === Math.min(...alive(s).map((i) => w[i])) && w.some((x) => x > w[seat]);
      s.pos[seat] = to;
      add(s, { t: 'roll', seat, d, from, to });
      if (to < from && !isOut(s, seat)) {
        s.lap[seat]++;
        if (!finale(s)) {
          const k = salary(s) + (last ? HELP * scale(s) : 0);
          s.cash[seat] += k;
          add(s, { t: 'salary', seat, k, help: last, lap: s.lap[seat] });
          maintain(s, seat);
        }
        // El primero que completa las vueltas: cuando acabe la ronda, se cuenta.
        if (s.plus && s.laps && s.lap[seat] === s.laps && s.lap.filter((x) => x >= s.laps).length === 1 && s.round < s.laps * LAP_ROUNDS) add(s, { t: 'last', seat });
        // Al pasar por la Salida se puede poner una entrada; luego sigue la jugada donde ha caído.
        if (!lastRound(s) && doorsFor(s, seat).length) {
          s.phase = 'door';
          break;
        }
      }
      land(s, rng);
      break;
    }
    case 'build': {
      if (s.phase !== 'turn') return 'Las obras se hacen antes de tirar.';
      if (s.done) return s.plus ? 'Ya has hecho las obras de este turno.' : 'Solo una obra o un trato por turno.';
      const t = a.town;
      if (s.works === t) return 'En este pueblo ya has hecho obra en este turno.';
      if (isOut(s, seat)) return 'Los inspectores no hacen obras.';
      if (!holds(s, t, seat)) return 'Ese pueblo no es tuyo.';
      if (s.stars[t] >= MAX_STARS) return 'Ya es un Gran Hotel.';
      const cheap = !!a.cheap && !!s.raw;
      if (!canBuild(s, seat, t, cheap)) return s.cash[seat] < (cheap ? cheapShare : buildShare)(s, t) ? 'No te llega para esa obra.' : 'A tu socio no le llega para su mitad.';
      construct(s, seat, t, cheap, rng);
      // Dos obras por turno, en pueblos distintos: el dinero no se queda parado.
      if (!s.plus || (s.works ?? -1) >= 0) s.done = true;
      else s.works = t;
      break;
    }
    case 'home': {
      if (s.phase !== 'home') return 'Ahora no hay ninguna obra que hacer.';
      const t = s.town;
      if (!a.yes) add(s, { t: 'rest', seat, town: t });
      else {
        const cheap = !!a.cheap && !!s.raw;
        if (!canBuild(s, seat, t, cheap)) return 'No te llega para esa obra.';
        construct(s, seat, t, cheap, rng);
      }
      endTurn(s, rng);
      break;
    }
    case 'door': {
      if (s.phase !== 'door') return 'Las entradas se compran al pasar por la Salida.';
      if (a.at >= 0) {
        const t = a.town;
        if (!s.gates || !doorsFor(s, seat).some((x) => x.at === a.at && x.town === t)) return 'Ahí no puedes poner esa entrada.';
        const k = doorShare(s, t);
        s.cash[s.owner[t]] -= k;
        if (s.half[t] >= 0) s.cash[s.half[t]] -= k;
        s.gates[a.at] = t;
        add(s, { t: 'door', seat, town: t, at: a.at, k: doorCost(t) });
      }
      land(s, rng);
      break;
    }
    case 'nights': {
      if (s.phase !== 'nights') return 'Ahora no hay noches que tirar.';
      const nights = rng.die();
      const each = night(s, s.town);
      if (!a.card && each * nights > s.cash[seat] && rescues(s, seat, each * nights).length) {
        // No le llega: antes de malvender, puede pedir un préstamo.
        (s.bank as Bank).short = { nights };
        s.phase = 'short';
        add(s, { t: 'short', seat, town: s.town, nights, each, due: each * nights });
        break;
      }
      if (a.card) {
        const d = s.dirty;
        if (!canCard(s, seat)) return d?.card[seat] ? 'Ya has gastado la tarjeta opaca.' : 'Aquí no aceptan tu tarjeta.';
        (d as Dirty).card[seat] = true;
        const die = rng.die();
        const ok = die > BUSTED;
        const k = night(s, s.town) * nights;
        add(s, { t: 'card', seat, town: s.town, nights, die, ok, k });
        sleep(s, seat, s.town, nights, true, ok);
        // Si le pillan, además de la estancia paga el resto hasta el triple. Nadie se arruina por la multa.
        const fine = ok ? 0 : Math.min((TRIPLE - 1) * k, s.cash[seat]);
        s.cash[seat] -= fine;
        if (fine) add(s, { t: 'fine', seat, k: fine });
      } else sleep(s, seat, s.town, nights, true);
      afterSleep(s, s.town, rng);
      break;
    }
    case 'rescue': {
      const short = s.bank?.short;
      if (s.phase !== 'short' || !short) return 'Ahora no hace falta ningún préstamo.';
      if (a.k) {
        if (!rescues(s, seat, night(s, s.town) * short.nights).includes(a.k)) return 'El banco no te presta eso.';
        if (!backs(s, seat, a.k).includes(a.town)) return 'El banco quiere de aval un pueblo solo tuyo que valga más.';
        grant(s, seat, -1, a.k, a.town, BANK_RATE, rng, false);
      }
      (s.bank as Bank).short = null;
      sleep(s, seat, s.town, short.nights);
      afterSleep(s, s.town, rng);
      break;
    }
    case 'borrow': {
      const b = s.bank;
      if (!b || s.phase !== 'turn') return 'Los préstamos se piden antes de tirar.';
      if (isOut(s, seat)) return 'A los inspectores no les presta nadie.';
      if (b.debts[seat]) return 'Primero devuelve el préstamo que tienes.';
      if (!canOwe(s, seat)) return soleOf(s, seat).length ? 'Queda poca partida: ya no presta nadie.' : 'Hace falta un pueblo solo tuyo de aval.';
      if (!LOANS.includes(a.k)) return 'Se piden 2.000 o 4.000 pesetas.';
      if (!soleOf(s, seat).includes(a.town)) return 'El aval tiene que ser un pueblo solo tuyo.';
      if (a.from < 0) {
        if (b.bad[seat]) return 'El banco ya no te fía: estás en la lista de morosos.';
        if (!backs(s, seat, a.k).includes(a.town)) return `El banco quiere un aval que valga al menos ${a.k / BACKING} pesetas.`;
        grant(s, seat, -1, a.k, a.town, BANK_RATE, rng);
        break;
      }
      if (b.asked) return 'Ya has pedido dinero a alguien en este turno.';
      if (!lenders(s, seat, a.k).includes(a.from)) return 'No tiene tanto dinero.';
      b.asked = true;
      b.plea = { from: seat, to: a.from, k: a.k, town: a.town };
      s.phase = 'credit';
      add(s, { t: 'plea', seat, to: a.from, town: a.town, k: a.k });
      break;
    }
    case 'lend': {
      const p = s.bank?.plea;
      if (s.phase !== 'credit' || !s.bank || !p) return 'Ahora nadie te pide dinero.';
      if (a.pct && !RATES.includes(a.pct)) return 'El interés va del 10 al 100 %.';
      if (!a.pct) {
        s.bank.snubs = [...s.bank.snubs.filter(([, , r]) => s.round - r < 6), [p.from, seat, s.round]];
        s.bank.plea = null;
        s.phase = 'turn';
        add(s, { t: 'snub', seat: p.from, to: seat, pct: 0 });
        break;
      }
      p.pct = a.pct;
      s.phase = 'terms';
      add(s, { t: 'terms', seat: p.from, to: seat, pct: a.pct, k: p.k, each: quota(p.k, a.pct) });
      break;
    }
    case 'accept': {
      const p = s.bank?.plea;
      if (s.phase !== 'terms' || !s.bank || !p?.pct) return 'Ahora no hay ningún préstamo que firmar.';
      s.bank.plea = null;
      s.phase = 'turn';
      if (a.yes && s.cash[p.to] >= p.k) grant(s, seat, p.to, p.k, p.town, p.pct, rng);
      else add(s, { t: 'snub', seat, to: p.to, pct: p.pct });
      break;
    }
    case 'grease': {
      if (!s.dirty || s.phase !== 'turn') return 'Al concejal se le ve antes de tirar.';
      if (s.done || (s.works ?? -1) >= 0) return 'En cada turno, obras, un trato, una subasta o el concejal.';
      const t = a.town;
      if (s.dirty.met[seat] === seasonNo(s)) return 'El concejal recibe una vez por temporada.';
      if (!greasable(s, seat).includes(t)) return s.stars[t] >= MAX_STARS ? 'Ya es un Gran Hotel.' : soleOf(s, seat).includes(t) ? 'No te llega para el sobre.' : 'El concejal solo ayuda en lo que es solo tuyo.';
      const k = envelope(t);
      const die = rng.die();
      const ok = die > BUSTED;
      s.cash[seat] -= k;
      const fine = ok ? 0 : Math.min(starCost(t), s.cash[seat]);
      s.cash[seat] -= fine;
      if (ok) s.stars[t]++;
      s.done = true;
      s.dirty.met[seat] = seasonNo(s);
      add(s, { t: 'grease', seat, town: t, k, die, ok, fine });
      break;
    }
    case 'scoop': {
      if (s.phase !== 'turn' || !canScoop(s, seat)) return 'Ahora no puedes comprar ese pueblo.';
      const t = (s.dirty as Dirty).tip!.town;
      s.cash[seat] -= TOWNS[t].price;
      s.owner[t] = seat;
      add(s, { t: 'scoop', seat, town: t, k: TOWNS[t].price });
      tellRoute(s, seat, t, s0);
      break;
    }
    case 'deal': {
      if (s.event?.kind !== 'testaferro' && s.event?.kind !== 'costas') return 'Ahora no hay nada que responder.';
      moved = put(s, seat, a.yes ? 1 : 0, rng);
      break;
    }
    case 'auction': {
      if (!s.raw || s.phase !== 'turn') return 'Las subastas se hacen antes de tirar.';
      if (isOut(s, seat)) return 'Los inspectores no venden nada.';
      if (s.done || (s.works ?? -1) >= 0) return 'En cada turno, obras, un trato o una subasta.';
      if (lastRound(s)) return 'En la última ronda ya no hay subastas.';
      const t = a.town;
      if (!soleOf(s, seat).includes(t)) return holds(s, t, seat) ? 'Lo que está a medias no se subasta.' : 'Ese pueblo no es tuyo.';
      if (pledged(s, t)) return 'Ese pueblo está de aval: no se toca hasta pagar el préstamo.';
      if ((s.unsold?.[t] ?? -1) === seasonNo(s)) return 'Ya salió a subasta: espera a la próxima temporada.';
      if (!Number.isInteger(a.k) || a.k % 10) return 'El precio va de diez en diez.';
      if (a.k < bankPrice(s, t)) return `El banco ya te daría ${bankPrice(s, t)} pesetas: no salgas por menos.`;
      if (a.k > topPurse(s, seat)) return 'Nadie lleva encima tanto dinero.';
      s.town = t;
      s.lot = { seat, min: a.k };
      s.phase = 'auction';
      s.secret = s.cash.map((c, i) => (i === seat || isOut(s, i) ? -2 : c >= a.k ? -1 : 0));
      add(s, { t: 'lot', seat, town: t, min: a.k });
      break;
    }
    case 'sell': {
      const b = s.best;
      if (s.phase !== 'sell' || !b) return 'Ahora no hay ninguna puja que aceptar.';
      const t = s.town;
      if (a.yes) {
        s.cash[b.seat] -= b.k;
        s.cash[seat] += b.k;
        s.owner[t] = b.seat;
      }
      add(s, { t: 'sold', seat, to: b.seat, town: t, k: b.k, ok: a.yes });
      if (a.yes) tellRoute(s, b.seat, t, s0);
      closeLot(s, a.yes);
      break;
    }
    case 'offer': {
      if (s.phase !== 'turn') return 'Los tratos se hacen antes de tirar.';
      if (isOut(s, seat)) return 'Los inspectores no hacen tratos.';
      if (s.done) return 'Solo una obra o un trato por turno.';
      if (s.offered) return 'Ya has propuesto un trato en este turno.';
      const o = { ...a.offer, from: seat };
      const bad = checkOffer(s, o);
      if (bad) return bad;
      s.offer = o;
      s.offered = true;
      s.phase = 'trade';
      break;
    }
    case 'answer': {
      const o = s.offer;
      if (s.phase !== 'trade' || !o) return 'No hay ningún trato sobre la mesa.';
      const ok = a.yes && !checkOffer(s, o);
      if (ok) {
        if (o.give !== null) s.owner[o.give] = o.to;
        if (o.get !== null) s.owner[o.get] = o.from;
        s.cash[o.from] -= o.cash;
        s.cash[o.to] += o.cash;
        s.done = true;
      }
      else if (s.plus && o.get !== null) s.refused = [...(s.refused ?? []).filter(([, , r]) => s.round - r < 6), [o.from, o.get, s.round]];
      add(s, { t: 'trade', offer: o, ok });
      if (ok && o.get !== null) tellRoute(s, o.from, o.get, s0);
      if (ok && o.give !== null) tellRoute(s, o.to, o.give, s0);
      s.offer = null;
      s.phase = 'turn';
      break;
    }
    case 'buy': {
      if (s.phase !== 'buy') return 'Ahora no hay nada que comprar.';
      const t = s.town;
      if (!a.yes) {
        openAuction(s, t, rng);
        break;
      }
      s.cash[seat] -= TOWNS[t].price;
      s.owner[t] = seat;
      add(s, { t: 'buy', seat, town: t, k: TOWNS[t].price });
      tellRoute(s, seat, t, s0);
      endTurn(s, rng);
      break;
    }
    case 'bid': {
      if (s.phase !== 'auction') return 'Ahora no hay subasta.';
      if (!Number.isInteger(a.k) || a.k < 0 || a.k % 10) return 'Las pujas van de diez en diez.';
      if (a.k > s.cash[seat]) return 'No tienes tanto dinero.';
      if (s.lot && a.k && a.k < s.lot.min) return `La subasta sale desde ${s.lot.min} pesetas.`;
      moved = put(s, seat, a.k, rng);
      break;
    }
    case 'bus': {
      if (s.phase !== 'bus') return 'Ahora no hay autobús.';
      if (!Number.isInteger(a.town) || a.town < 0 || a.town >= NT) return 'Elige un pueblo.';
      // El autobús va por el atajo: no pasa por la Salida ni cuenta vueltas.
      const from = s.pos[seat];
      s.pos[seat] = SQUARES.indexOf(a.town);
      add(s, { t: 'bus', seat, town: a.town, from, to: s.pos[seat] });
      visit(s, a.town, rng);
      break;
    }
    case 'half': {
      if (s.phase !== 'partner') return 'Ahora no hay ninguna sociedad que hacer.';
      const t = s.town;
      if (!a.yes) {
        if (s.ask) add(s, { t: 'half', seat: s.turn, owner: s.owner[t], town: t, k: halfPrice(s, t), ok: false });
        endTurn(s, rng);
        break;
      }
      if (!s.ask) {
        s.ask = 1;
        break;
      }
      const k = halfPrice(s, t);
      s.cash[s.turn] -= k;
      s.cash[seat] += k;
      s.half[t] = s.turn;
      add(s, { t: 'half', seat: s.turn, owner: seat, town: t, k, ok: true });
      tellRoute(s, s.turn, t, s0);
      endTurn(s, rng);
      break;
    }
    case 'grab': {
      if (s.event?.kind !== 'maleta') return 'La maleta ya tiene dueño.';
      s.cash[seat] += SUITCASE * scale(s);
      add(s, { t: 'suitcase', seat });
      closeEvent(s, rng);
      break;
    }
    case 'pick': {
      if (s.event?.kind !== 'puente') return 'Ahora no hay puente.';
      if (!s.event.options.includes(a.town)) return 'Elige uno de los cuatro pueblos.';
      moved = put(s, seat, a.town, rng);
      break;
    }
    case 'price': {
      if (s.event?.kind !== 'boda') return 'Ahora no hay boda.';
      if (!Number.isInteger(a.k) || a.k % 10 || a.k < WEDDING_MIN * scale(s) || a.k > WEDDING_MAX * scale(s)) return `El precio va de ${WEDDING_MIN * scale(s)} a ${WEDDING_MAX * scale(s)} pesetas, de diez en diez.`;
      moved = put(s, seat, a.k, rng);
      break;
    }
    case 'declare': {
      if (s.event?.kind !== 'hacienda') return 'Ahora no hay nada que declarar.';
      if (!Number.isInteger(a.k) || a.k < 0 || a.k % 10) return 'Se declara de diez en diez.';
      if (a.k > s.cash[seat]) return 'No declares más de lo que llevas, que tampoco es eso.';
      moved = put(s, seat, a.k, rng);
      break;
    }
    case 'bribe': {
      const v = s.visit;
      if (s.phase !== 'bribe' || !v) return 'Ahora no hay a quién untar.';
      if (!bribes(s).includes(a.k)) return 'Elige una de las cantidades.';
      if (a.k > s.cash[seat]) return 'No tienes tanto dinero.';
      s.cash[seat] -= a.k;
      if (a.k) (s.bites ??= s.cash.map(() => 0))[s.turn] += a.k;
      v.bite = a.k;
      s.phase = 'inspect';
      add(s, { t: 'bribe', seat: s.turn, by: seat, town: v.town, k: a.k });
      break;
    }
    case 'rule': {
      const v = s.visit;
      if (s.phase !== 'inspect' || !v || !s.verdicts || !s.closed) return 'Ahora no hay nada que inspeccionar.';
      if (!rulings(s).includes(a.what)) return a.what === 'cierra' ? 'No es para tanto: no se puede cerrar.' : 'Elige qué haces con el hotel.';
      const pct = a.what === 'cierra' ? 0 : STAYS[v.stay].pct * (a.what === 'sube' ? 1 : -1);
      // Cerrado hasta que acabe la próxima ronda; al abrir, vuelve a su precio.
      if (a.what === 'cierra') s.closed[v.town] = s.round + 1;
      s.verdicts[v.town] = pct ? { by: seat, stay: v.stay, pct } : null;
      s.visit = null;
      add(s, { t: 'verdict', seat, town: v.town, stay: v.stay, what: a.what, pct, ...(v.bite ? { bite: v.bite } : {}) });
      endTurn(s, rng);
      break;
    }
    case 'prank': {
      if (s.phase !== 'prank' || !s.prank) return 'Ahora no duerme nadie.';
      if (!s.prank.options.includes(a.prop)) return 'Elige una de las tres cosas.';
      (s.props ??= s.cash.map(() => -1))[s.turn] = a.prop;
      s.prank = null;
      add(s, { t: 'prank', seat: s.turn, by: seat, prop: a.prop });
      checkIn(s, rng);
      break;
    }
    case 'vote': {
      if (s.event?.kind !== 'culpa' && s.event?.kind !== 'reto' && s.event?.kind !== 'aeropuerto') return 'Ahora no se vota.';
      if (a.who === seat) return 'No vale votarse a uno mismo.';
      if (!s.event.options.includes(a.who)) return 'Elige a uno de la lista.';
      moved = put(s, seat, a.who, rng);
      break;
    }
  }
  s.seed = rng.seed;
  if (moved) s.rev++;
  return s;
}

/** Partida larga: se deja aquí y gana quien más tiene (lo pide la gente, o ya solo quedan máquinas). */
export function stop(s0: HState): HState {
  const s = structuredClone(s0);
  // El dinero del aeropuerto, para quien se lo había quedado.
  if (s.dirty?.pot) {
    s.cash[s.dirty.pot.seat] += s.dirty.pot.k;
    delete s.dirty.pot;
  }
  return { ...s, phase: 'over', offer: null, event: null, ...(s0.prank ? { prank: null } : {}), ...(s0.visit ? { visit: null } : {}), ...(s0.lot ? { lot: null } : {}), ...(s0.bank ? { bank: { ...s.bank as Bank, plea: null, short: null, seized: [] } } : {}), secret: s0.secret.map(() => -2), log: [], rev: s0.rev + 1 };
}
