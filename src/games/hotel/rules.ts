/**
 * Pensión completa, el juego de los hoteles. Dieciséis pueblos de España en 36 casillas: se compran
 * parcelas, se levantan hoteles de hasta cuatro estrellas y se cobra a quien se quede a dormir.
 * Dos partidas: la corta, por vueltas y sin eliminados, y la larga (`laps` a 0), hasta que quede uno.
 * En la larga, quien se arruina pasa a ser crítico: en su turno sube o baja la próxima noche de un hotel.
 *
 * Todo son funciones puras: `act` recibe el estado, quién juega y qué hace, y devuelve otro estado
 * (o una frase que explica por qué no se puede). `log` cuenta, paso a paso, lo que acaba de pasar:
 * la tele lo anima y lo relata.
 */
import { Rng } from '../../core/rng';

export type Kind = 'p' | 'i';
export interface Town {
  name: string;
  price: number;
  /** Playa (temporada alta en verano) o interior (en invierno). */
  kind: Kind;
}

export const TOWNS: Town[] = [
  { name: 'Combarro', price: 200, kind: 'p' },
  { name: 'Cudillero', price: 220, kind: 'p' },
  { name: 'Hondarribia', price: 240, kind: 'p' },
  { name: 'Aínsa', price: 240, kind: 'i' },
  { name: 'Cadaqués', price: 280, kind: 'p' },
  { name: 'Sóller', price: 300, kind: 'p' },
  { name: 'Albarracín', price: 260, kind: 'i' },
  { name: 'Altea', price: 320, kind: 'p' },
  { name: 'Consuegra', price: 260, kind: 'i' },
  { name: 'Cazorla', price: 280, kind: 'i' },
  { name: 'Nerja', price: 340, kind: 'p' },
  { name: 'Ronda', price: 320, kind: 'i' },
  { name: 'Haría', price: 340, kind: 'p' },
  { name: 'Trujillo', price: 280, kind: 'i' },
  { name: 'Pedraza', price: 260, kind: 'i' },
  { name: 'Sanabria', price: 240, kind: 'i' },
];
export const NT = TOWNS.length;

/** S salida, P postal, E suceso, I inspección, F feria, B autobús, L lotería, Z siesta; un número, un pueblo. */
export type Square = number | 'S' | 'P' | 'E' | 'I' | 'F' | 'B' | 'L' | 'Z';
export const SQUARES: Square[] = ['S', 0, 0, 'P', 1, 1, 'E', 2, 'I', 3, 3, 'F', 4, 4, 5, 'P', 6, 6, 'E', 7, 7, 'B', 8, 9, 'L', 10, 10, 'Z', 11, 12, 'P', 13, 'E', 14, 15, 15];
export const NC = SQUARES.length;

export const START_CASH = 2000;
export const SALARY = 300;
/** Lo que cobra de más por la Salida quien va último, para que no se escape nadie. */
export const HELP = 200;
export const MAX_STARS = 4;
/** Desde estas estrellas el hotel tiene piscina (ola de calor). */
export const POOL_STARS = 3;
/** La temporada cambia cada tantas rondas. */
export const SEASON_ROUNDS = 3;
/**
 * Partida larga: hasta la recta final se juega como en la corta. Desde esta ronda (con partida
 * rápida, la otra) las noches suben la mitad más en cada ronda, la Salida deja de pagar y quien no
 * puede pagar, cae. Así nadie cae pronto y las caídas vienen seguidas (medido con partidas simuladas).
 */
export const RISE_FROM = 13;
export const RISE_FROM_QUICK = 7;
export const RISE = 0.5;
/** Lo que cambia la próxima noche cada reseña de un crítico, y cuántas se pueden juntar en un hotel. */
export const REVIEW = 0.25;
export const MAX_REVIEWS = 2;
export const SUITCASE = 100;
export const WEDDING_MIN = 50;
export const WEDDING_MAX = 400;
export const PER_STAR = 20;
export const STAR_NAMES = ['Parcela', 'Pensión', 'Hostal', 'Hotel', 'Gran Hotel'];
const NIGHT = [0.1, 0.25, 0.5, 0.8, 1.2];

/** Postales: una sorpresa solo para quien cae. */
export const POSTCARDS: { text: string; k: number }[] = [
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
];

export type EventKind = 'maleta' | 'puente' | 'boda' | 'ola';
export type Phase = 'turn' | 'buy' | 'auction' | 'bus' | 'trade' | 'partner' | 'event' | 'critic' | 'over';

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

/** Un paso de lo que acaba de pasar. `c`: el dinero de cada uno justo después. */
export type Step = { c: number[] } & (
  | { t: 'roll'; seat: number; d: [number, number]; from: number; to: number }
  | { t: 'salary'; seat: number; k: number; help: boolean; lap: number }
  | { t: 'gain' | 'lose'; seat: number; k: number; why: 'I' | 'F' | 'L' }
  | { t: 'postal'; seat: number; card: number; k: number }
  | { t: 'rest'; seat: number; town: number | null }
  | { t: 'pay'; seat: number; town: number; k: number; due: number; to: [number, number][] }
  | { t: 'sell'; seat: number; town: number; what: 'star' | 'lot' | 'half'; k: number }
  | { t: 'dishes'; seat: number; k: number }
  | { t: 'buy'; seat: number; town: number; k: number }
  | { t: 'build'; seat: number; town: number; stars: number; k: number }
  | { t: 'bids'; town: number; bids: number[]; winner: number; k: number }
  | { t: 'bus'; seat: number; town: number; from: number; to: number }
  | { t: 'trade'; offer: Offer; ok: boolean }
  | { t: 'half'; seat: number; owner: number; town: number; k: number; ok: boolean }
  | { t: 'event'; kind: EventKind }
  | { t: 'suitcase'; seat: number }
  | { t: 'bridge'; picks: number[]; crowd: number[] }
  | { t: 'wedding'; offers: number[]; winners: number[]; k: number }
  | { t: 'heat' }
  | { t: 'season'; season: 0 | 1 }
  | { t: 'rise'; pct: number; first: boolean }
  | { t: 'out'; seat: number; k: number; place: number }
  | { t: 'review'; seat: number; town: number; up: boolean; night: number }
);

export interface HState {
  n: number;
  /** Vueltas de la partida corta; 0 en la larga, que acaba cuando queda uno. */
  laps: number;
  /** Solo en la larga: ronda en la que empieza la recta final, orden en que ha caído cada uno (0: sigue)
   *  y reseñas de los críticos en cada pueblo (de -2 a 2). No están en partidas guardadas de antes. */
  rise?: number;
  out?: number[];
  reviews?: number[];
  /** Se juega con sociedades (desde cinco jugadores). */
  partners: boolean;
  /** Hay móviles: puede salir «Maleta perdida», que es de rapidez. */
  race: boolean;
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
  offer: Offer | null;
  /** Pueblo en juego (comprar, subasta, sociedad). */
  town: number;
  /** Sociedad: responde quien duerme (0) o el dueño (1). */
  ask: 0 | 1;
  /** Lo que ha puesto cada uno en secreto (subasta, puente, boda). -1: aún no; -2: no juega. */
  secret: number[];
  event: { kind: EventKind; from: 'square' | 'season'; options: number[] } | null;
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
}

export type Act =
  | { t: 'roll' }
  | { t: 'build'; town: number }
  | { t: 'offer'; offer: Offer }
  | { t: 'answer'; yes: boolean }
  | { t: 'buy'; yes: boolean }
  | { t: 'bid'; k: number }
  | { t: 'bus'; town: number }
  | { t: 'half'; yes: boolean }
  | { t: 'grab' }
  | { t: 'pick'; town: number }
  | { t: 'price'; k: number }
  | { t: 'review'; town: number; up: boolean };

export const r10 = (x: number): number => Math.round(x / 10) * 10;
export const starCost = (t: number): number => r10(TOWNS[t].price * 0.6);
/** Temporada: 0 verano (playa), 1 invierno (interior). */
export const season = (s: Pick<HState, 'round'>): 0 | 1 => (Math.floor((s.round - 1) / SEASON_ROUNDS) % 2 ? 1 : 0);
export const inSeason = (s: Pick<HState, 'round'>, t: number): boolean => TOWNS[t].kind === (season(s) ? 'i' : 'p');
export const hot = (s: Pick<HState, 'round' | 'heat' | 'stars'>, t: number): boolean => s.round <= s.heat && s.stars[t] >= POOL_STARS;
/** ¿Ha empezado la recta final de la partida larga? */
export const finale = (s: Pick<HState, 'round' | 'rise'>): boolean => !!s.rise && s.round >= s.rise;
/** Lo que han subido ya las noches en la recta final. */
export const climb = (s: Pick<HState, 'round' | 'rise'>): number => (finale(s) ? RISE * (s.round - (s.rise as number) + 1) : 0);
export const isOut = (s: Pick<HState, 'out'>, i: number): boolean => !!s.out?.[i];
/** Quienes siguen en pie (en la corta, todos). */
export const alive = (s: Pick<HState, 'out' | 'cash'>): number[] => s.cash.map((_, i) => i).filter((i) => !isOut(s, i));
/** Lo que cuesta dormir hoy en un pueblo. */
export function night(s: Pick<HState, 'round' | 'heat' | 'stars' | 'rise' | 'reviews'>, t: number, stars = s.stars[t], reviews = s.reviews?.[t] ?? 0): number {
  return r10(TOWNS[t].price * NIGHT[stars] * (inSeason(s, t) ? 1.5 : 1) * (1 + climb(s)) * (1 + REVIEW * reviews)) * (s.round <= s.heat && stars >= POOL_STARS ? 2 : 1);
}
/** Lo pagado por la parcela y sus estrellas. */
export const invested = (s: Pick<HState, 'stars'>, t: number): number => TOWNS[t].price + s.stars[t] * starCost(t);
export const holds = (s: Pick<HState, 'owner' | 'half'>, t: number, i: number): boolean => s.owner[t] === i || s.half[t] === i;
export const townsOf = (s: Pick<HState, 'owner' | 'half'>, i: number): number[] => TOWNS.map((_, t) => t).filter((t) => holds(s, t, i));
/** Pueblos solo suyos: los únicos que entran en tratos. */
export const soleOf = (s: Pick<HState, 'owner' | 'half'>, i: number): number[] => TOWNS.map((_, t) => t).filter((t) => s.owner[t] === i && s.half[t] < 0);
/** Patrimonio: dinero, parcelas y estrellas a precio de compra (la mitad de lo que está a medias). */
export function worth(s: HState, i: number): number {
  return s.cash[i] + townsOf(s, i).reduce((a, t) => a + invested(s, t) / (s.half[t] >= 0 ? 2 : 1), 0);
}
export const leaders = (s: HState): number[] => {
  const w = s.cash.map((_, i) => (isOut(s, i) ? -1 : worth(s, i)));
  const m = Math.max(...w);
  return w.map((x, i) => (x === m ? i : -1)).filter((i) => i >= 0);
};
/** Lo que pone cada socio por una obra (o el dueño entero). */
export const buildShare = (s: HState, t: number): number => starCost(t) / (s.half[t] >= 0 ? 2 : 1);
export function canBuild(s: HState, i: number, t: number): boolean {
  if (!holds(s, t, i) || s.stars[t] >= MAX_STARS) return false;
  const k = buildShare(s, t);
  const other = s.half[t] < 0 ? -1 : s.owner[t] === i ? s.half[t] : s.owner[t];
  return s.cash[i] >= k && (other < 0 || s.cash[other] >= k);
}
export const buildable = (s: HState, i: number): number[] => TOWNS.map((_, t) => t).filter((t) => canBuild(s, i, t));
export const halfPrice = (s: HState, t: number): number => invested(s, t) / 2;

/** Pueblos con dueño: los que puede reseñar un crítico. */
export const reviewable = (s: Pick<HState, 'owner'>): number[] => TOWNS.map((_, t) => t).filter((t) => s.owner[t] >= 0);

export interface HOpts {
  /** Vueltas; 0 para la partida larga. */
  laps: number;
  /** Partida larga: ronda en la que empieza la recta final. */
  rise?: number;
  partners: boolean;
  race: boolean;
}

export function create(n: number, o: HOpts, seed: number): HState {
  const rng = new Rng(seed);
  const deck = rng.shuffle(POSTCARDS.map((_, i) => i));
  const z = (v: number) => Array.from({ length: n }, () => v);
  return {
    n,
    laps: o.laps,
    ...(o.laps ? {} : { rise: o.rise ?? RISE_FROM, out: z(0), reviews: Array(NT).fill(0) }),
    partners: o.partners && n >= 5,
    race: o.race,
    phase: 'turn',
    turn: 0,
    round: 1,
    cash: z(START_CASH),
    pos: z(0),
    lap: z(0),
    owner: Array(NT).fill(-1),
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
    case 'critic':
      return [s.turn];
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
    const own = townsOf(s, i);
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
    const lot = own.sort((a, b) => TOWNS[a].price - TOWNS[b].price)[0];
    const got = TOWNS[lot].price / 2;
    s.owner[lot] = -1;
    if (s.reviews) s.reviews[lot] = 0;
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
/** Lo que no se ha podido pagar se friega; en la recta final de la larga, se acabó. */
function forgive(s: HState, i: number, k: number): void {
  if (k <= 0) return;
  if (s.out && finale(s)) {
    // Ya no le queda nada: al juntar el dinero, el banco se ha quedado con todos sus pueblos.
    s.out[i] = 1 + Math.max(...s.out);
    add(s, { t: 'out', seat: i, k, place: 1 + alive(s).length });
    return;
  }
  s.dishes[i]++;
  add(s, { t: 'dishes', seat: i, k });
}

/** Paga la noche en un pueblo de otro (a medias si es una sociedad). */
function sleep(s: HState, i: number, t: number): void {
  const due = night(s, t);
  const paid = charge(s, i, due);
  const o = s.owner[t];
  const h = s.half[t];
  // Siempre múltiplos de cinco: si la mitad no es exacta, el pico es del dueño.
  const mine = Math.ceil(paid / 10) * 5;
  const to: [number, number][] = h >= 0 ? [[o, mine], [h, paid - mine]] : [[o, paid]];
  for (const [j, k] of to) {
    s.cash[j] += k;
    s.earned[j] += k;
  }
  if (paid > 0 && (!s.top || paid > s.top.k)) s.top = { k: paid, seat: i, town: t };
  if (s.reviews) s.reviews[t] = 0;
  add(s, { t: 'pay', seat: i, town: t, k: paid, due, to });
  forgive(s, i, due - paid);
}

function eventOptions(s: HState): EventKind[] {
  const out: EventKind[] = ['puente'];
  if (s.race) out.push('maleta');
  if (new Set(TOWNS.flatMap((_, t) => [s.owner[t], s.half[t]]).filter((x) => x >= 0)).size >= 2) out.push('boda');
  if (s.stars.some((x) => x >= POOL_STARS) && s.round > s.heat) out.push('ola');
  return out;
}

function startEvent(s: HState, from: 'square' | 'season', rng: Rng): void {
  const all = eventOptions(s);
  const fresh = all.filter((k) => k !== s.lastEvent);
  const kind = rng.pick(fresh.length ? fresh : all);
  s.lastEvent = kind;
  let options: number[] = [];
  // En el puente también van los críticos, que duermen invitados pero hacen bulto.
  s.secret = Array.from({ length: s.n }, (_, i) => (kind !== 'puente' && isOut(s, i) ? -2 : -1));
  if (kind === 'puente') {
    // Cuatro destinos: primero los que tienen dueño, para que haya negocio.
    const owned = rng.shuffle(TOWNS.map((_, t) => t).filter((t) => s.owner[t] >= 0));
    const free = rng.shuffle(TOWNS.map((_, t) => t).filter((t) => s.owner[t] < 0));
    options = [...owned, ...free].slice(0, 4).sort((a, b) => a - b);
  }
  if (kind === 'boda') s.secret = s.secret.map((_, i) => (townsOf(s, i).length ? -1 : -2));
  s.event = { kind, from, options };
  s.phase = 'event';
  add(s, { t: 'event', kind });
  if (kind === 'ola') {
    s.heat = s.round + 1;
    add(s, { t: 'heat' });
    closeEvent(s, rng);
  }
}

function closeEvent(s: HState, rng: Rng): void {
  const from = s.event?.from;
  s.event = null;
  s.secret = Array.from({ length: s.n }, () => -2);
  if (from === 'square' || alive(s).length < 2) endTurn(s, rng);
  else begin(s, rng);
}

/** Empieza el turno de `s.turn`; si es un crítico, le toca reseñar (o pasa si no hay hoteles). */
function begin(s: HState, rng: Rng): void {
  s.phase = 'turn';
  if (!isOut(s, s.turn)) return;
  if (reviewable(s).length) s.phase = 'critic';
  else endTurn(s, rng);
}

function endTurn(s: HState, rng: Rng): void {
  s.done = false;
  s.offered = false;
  s.offer = null;
  s.town = -1;
  s.ask = 0;
  if (s.laps ? s.turn === s.n - 1 && s.lap.some((x) => x >= s.laps) : alive(s).length < 2) {
    s.phase = 'over';
    s.turn = 0;
    return;
  }
  s.turn++;
  if (s.turn < s.n) return begin(s, rng);
  s.turn = 0;
  const was = season(s);
  s.round++;
  const now = season(s);
  if (now !== was) add(s, { t: 'season', season: now });
  if (finale(s)) add(s, { t: 'rise', pct: Math.round(climb(s) * 100), first: s.round === s.rise });
  if (now !== was) {
    startEvent(s, 'season', rng);
  } else begin(s, rng);
}

function openAuction(s: HState, t: number, rng: Rng): void {
  s.town = t;
  s.phase = 'auction';
  s.secret = s.cash.map((c, i) => (isOut(s, i) ? -2 : c >= 10 ? -1 : 0));
  if (!s.secret.includes(-1)) endTurn(s, rng);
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
    add(s, { t: 'rest', seat: i, town: t });
    endTurn(s, rng);
    return;
  }
  sleep(s, i, t);
  if (s.partners && s.stars[t] >= 1 && s.half[t] < 0 && s.owner[t] >= 0 && s.cash[i] >= halfPrice(s, t)) {
    s.phase = 'partner';
    s.ask = 0;
    return;
  }
  endTurn(s, rng);
}

function land(s: HState, rng: Rng): void {
  const i = s.turn;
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
  if (q === 'P') {
    if (!s.deck.length) s.deck = rng.shuffle(POSTCARDS.map((_, k) => k));
    const card = s.deck.pop() as number;
    const k = POSTCARDS[card].k;
    if (k >= 0) {
      s.cash[i] += k;
      add(s, { t: 'postal', seat: i, card, k });
    } else {
      const paid = charge(s, i, -k);
      add(s, { t: 'postal', seat: i, card, k });
      forgive(s, i, -k - paid);
    }
  } else if (q === 'F' || q === 'L') {
    const k = q === 'F' ? 50 : 100;
    s.cash[i] += k;
    add(s, { t: 'gain', seat: i, k, why: q });
  } else if (q === 'I') {
    const k = PER_STAR * townsOf(s, i).reduce((a, t) => a + s.stars[t], 0);
    const paid = charge(s, i, k);
    add(s, { t: 'lose', seat: i, k, why: 'I' });
    forgive(s, i, k - paid);
  } else add(s, { t: 'rest', seat: i, town: null });
  endTurn(s, rng);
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

function settle(s: HState, rng: Rng): void {
  if (s.phase === 'auction') {
    const w = bestBid(s.secret, s.turn);
    const k = w >= 0 ? s.secret[w] : 0;
    if (w >= 0) {
      s.cash[w] -= k;
      s.owner[s.town] = w;
    }
    add(s, { t: 'bids', town: s.town, bids: [...s.secret], winner: w, k });
    s.secret = s.secret.map(() => -2);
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
    for (const t of crowd) for (let i = 0; i < s.n; i++) if (picks[i] === t && !isOut(s, i) && s.owner[t] >= 0 && !holds(s, t, i)) sleep(s, i, t);
  } else if (ev.kind === 'boda') {
    const offers = [...s.secret];
    const k = Math.min(...offers.filter((x) => x > 0));
    const winners = offers.map((x, i) => (x === k ? i : -1)).filter((i) => i >= 0);
    const each = Math.floor(k / winners.length / 5) * 5;
    for (const i of winners) s.cash[i] += each;
    add(s, { t: 'wedding', offers, winners, k: each });
  }
  closeEvent(s, rng);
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
      const d: [number, number] = [rng.die(), rng.die()];
      const from = s.pos[seat];
      const to = (from + d[0] + d[1]) % NC;
      // Quién va último se mira antes de mover: así la ayuda no depende de la propia paga.
      const w = s.cash.map((_, i) => worth(s, i));
      const last = w[seat] === Math.min(...w) && w.some((x) => x > w[seat]);
      s.pos[seat] = to;
      add(s, { t: 'roll', seat, d, from, to });
      if (to < from) {
        s.lap[seat]++;
        if (!finale(s)) {
          const k = SALARY + (last ? HELP : 0);
          s.cash[seat] += k;
          add(s, { t: 'salary', seat, k, help: last, lap: s.lap[seat] });
        }
      }
      land(s, rng);
      break;
    }
    case 'build': {
      if (s.phase !== 'turn') return 'Las obras se hacen antes de tirar.';
      if (s.done) return 'Solo una obra o un trato por turno.';
      const t = a.town;
      if (!holds(s, t, seat)) return 'Ese pueblo no es tuyo.';
      if (s.stars[t] >= MAX_STARS) return 'Ya es un Gran Hotel.';
      if (!canBuild(s, seat, t)) return s.cash[seat] < buildShare(s, t) ? 'No te llega para esa obra.' : 'A tu socio no le llega para su mitad.';
      const k = buildShare(s, t);
      s.cash[s.owner[t]] -= k;
      if (s.half[t] >= 0) s.cash[s.half[t]] -= k;
      s.stars[t]++;
      s.done = true;
      add(s, { t: 'build', seat, town: t, stars: s.stars[t], k: starCost(t) });
      break;
    }
    case 'offer': {
      if (s.phase !== 'turn') return 'Los tratos se hacen antes de tirar.';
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
      add(s, { t: 'trade', offer: o, ok });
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
      endTurn(s, rng);
      break;
    }
    case 'bid': {
      if (s.phase !== 'auction') return 'Ahora no hay subasta.';
      if (!Number.isInteger(a.k) || a.k < 0 || a.k % 10) return 'Las pujas van de diez en diez.';
      if (a.k > s.cash[seat]) return 'No tienes tanto dinero.';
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
      endTurn(s, rng);
      break;
    }
    case 'grab': {
      if (s.event?.kind !== 'maleta') return 'La maleta ya tiene dueño.';
      s.cash[seat] += SUITCASE;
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
      if (!Number.isInteger(a.k) || a.k % 10 || a.k < WEDDING_MIN || a.k > WEDDING_MAX) return `El precio va de ${WEDDING_MIN} a ${WEDDING_MAX}, de diez en diez.`;
      moved = put(s, seat, a.k, rng);
      break;
    }
    case 'review': {
      if (s.phase !== 'critic' || !s.reviews) return 'Ahora no hay reseñas.';
      if (!reviewable(s).includes(a.town)) return 'Elige un pueblo que tenga dueño.';
      const now = s.reviews[a.town];
      if (now === (a.up ? MAX_REVIEWS : -MAX_REVIEWS)) return a.up ? 'Ese ya no puede tener mejor fama.' : 'Ese ya no puede tener peor fama.';
      s.reviews[a.town] = now + (a.up ? 1 : -1);
      add(s, { t: 'review', seat, town: a.town, up: a.up, night: night(s, a.town) });
      endTurn(s, rng);
      break;
    }
  }
  s.seed = rng.seed;
  if (moved) s.rev++;
  return s;
}

/** Partida larga: se deja aquí y gana quien más tiene (lo pide la gente, o ya solo quedan máquinas). */
export function stop(s0: HState): HState {
  return { ...structuredClone(s0), phase: 'over', offer: null, event: null, secret: s0.secret.map(() => -2), log: [], rev: s0.rev + 1 };
}
