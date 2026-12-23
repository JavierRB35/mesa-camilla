/**
 * Parchís de 4 y de 6 (reglas españolas), como funciones puras. Sin DOM.
 *
 * Recorrido: N brazos de 17 casillas (68 en el de 4, 102 en el de 6). En el brazo `a`, la punta es
 * la casilla T = 17·a (la 68 en el brazo 0), la salida es T+5 y los seguros son T, T+5 y T+12.
 * Cada ficha guarda su «avance» desde su salida: −1 en casa, 0 en la salida, R−5 en la casilla de
 * entrada al pasillo, R−5+1…R−5+7 en el pasillo y R+3 en la meta.
 */
import { Rng } from '../../core/rng';

export interface ParchisVariants {
  board: 4 | 6;
  seisSiete: boolean;
  tresSeises: 'casa' | 'turno';
  meta: 'exacta' | 'rebote';
  abrirBarrera: boolean;
  seguroBarrera: boolean;
  premios: boolean;
  dados: 1 | 2;
  parejas: boolean;
  quick: boolean;
}

export const DEFAULT_VARIANTS: ParchisVariants = {
  board: 4,
  seisSiete: true,
  tresSeises: 'casa',
  meta: 'exacta',
  abrirBarrera: true,
  seguroBarrera: false,
  premios: true,
  dados: 1,
  parejas: false,
  quick: false,
};

export interface SeatStats {
  comidas: number;
  comido: number;
  seises: number;
  turnos: number;
  metidas: number;
}

export interface PState {
  v: ParchisVariants;
  /** Casillas del recorrido (68 o 102). */
  R: number;
  /** Brazo (color del tablero) de cada asiento. */
  arms: number[];
  /** Avance de cada ficha de cada asiento. */
  pieces: number[][];
  /** Orden de llegada a su casilla (para saber cuál «llegó la última»). */
  stamps: number[][];
  clock: number;
  /** Compañero de cada asiento (−1 si no hay parejas). */
  partner: number[];
  turn: number;
  phase: 'roll' | 'move' | 'over';
  /** Dados que quedan por usar en este turno (o el premio: 20 o 10). */
  dice: number[];
  /** Lo que salió en la última tirada (para el dibujo). */
  rolled: number[];
  /** El turno actual es para contar un premio. */
  bonus: number;
  /** Premios que esperan (se cuentan antes de los dados que quedan). */
  bonusQueue: number[];
  sixes: number;
  extraRoll: boolean;
  lastMoved: [number, number] | null;
  winners: number[];
  stats: SeatStats[];
  rng: number;
  /** Quién empezó y con qué tirada (para el mensaje inicial). */
  start: { seat: number; roll: number };
  /** Turnos que lleva en pie cada barrera (clave «casilla»), para el humor. */
  barrierAge: Record<string, number>;
  /** Quién se comió por última vez a cada asiento (para «donde las dan, las toman»). */
  grudge: number[];
}

export interface Move {
  seat: number;
  /** Dueño de la ficha (el compañero, con parejas). */
  owner: number;
  piece: number;
  from: number;
  to: number;
  steps: number;
  /** Índices de `dice` que gasta (uno o dos). */
  use: number[];
  exit: boolean;
  capture: [number, number] | null;
  meta: boolean;
  /** Avances intermedios (para dibujar el camino y animar). */
  path: number[];
}

export type PEvent =
  | { t: 'roll'; seat: number; dice: number[] }
  | { t: 'threeSixes'; seat: number; piece: [number, number] | null }
  | { t: 'move'; move: Move }
  | { t: 'capture'; seat: number; victim: [number, number]; revenge: boolean }
  | { t: 'meta'; seat: number; owner: number; piece: number }
  | { t: 'barrier'; seat: number; square: string }
  | { t: 'bonus'; seat: number; amount: number }
  | { t: 'bonusLost'; seat: number; amount: number }
  | { t: 'noMove'; seat: number }
  | { t: 'extraRoll'; seat: number }
  | { t: 'win'; seats: number[] };

export const ARM_LEN = 17;

export function metaOf(s: PState): number {
  return s.R + 3;
}

export function piecesPerSeat(v: ParchisVariants): number {
  return v.quick ? 2 : 4;
}

/** Brazos usados según cuántos jugadores hay (enfrentados si son 2). */
export function armsFor(nSeats: number, board: 4 | 6): number[] {
  if (board === 4) return nSeats === 2 ? [0, 2] : nSeats === 3 ? [0, 1, 2] : [0, 1, 2, 3];
  return ({ 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] } as Record<number, number[]>)[nSeats] ?? [0, 1, 2, 3, 4, 5].slice(0, nSeats);
}

export function tipOf(arm: number, R: number): number {
  return arm === 0 ? R : arm * ARM_LEN;
}

export function exitSquare(arm: number, R: number): number {
  return ((tipOf(arm, R) + 5 - 1) % R) + 1;
}

export function isSafe(square: number, R: number): boolean {
  const off = square % ARM_LEN;
  return off === 0 || off === 5 || off === 12;
}

/** Dónde está una ficha: «h» casa, «r<n>» casilla del recorrido, «p<brazo>_<i>» pasillo, «m» meta. */
export function locOf(arm: number, prog: number, R: number): string {
  if (prog < 0) return 'h';
  if (prog >= R + 3) return 'm';
  if (prog <= R - 5) return `r${((tipOf(arm, R) + 5 - 1 + prog) % R) + 1}`;
  return `p${arm}_${prog - (R - 5)}`;
}

export function create(nSeats: number, v: ParchisVariants, seed: number): PState {
  const rng = new Rng(seed);
  const R = v.board * ARM_LEN;
  const k = piecesPerSeat(v);
  const arms = armsFor(nSeats, v.board);
  const pieces = arms.map(() => Array.from({ length: k }, (_, i) => (v.quick && i === 0 ? 0 : -1)));
  const partner = arms.map((_, i) => {
    if (!v.parejas || nSeats % 2) return -1;
    return (i + nSeats / 2) % nSeats;
  });
  // Empieza quien saque más (se repite si hay empate).
  let best = -1;
  let seat = 0;
  let tries = 0;
  do {
    const rolls = arms.map(() => rng.die());
    best = Math.max(...rolls);
    const top = rolls.map((r, i) => (r === best ? i : -1)).filter((i) => i >= 0);
    seat = top.length === 1 || tries > 5 ? top[0] : -1;
    tries++;
  } while (seat < 0);
  return {
    v,
    R,
    arms,
    pieces,
    stamps: pieces.map((p) => p.map(() => 0)),
    clock: 1,
    partner,
    turn: seat,
    phase: 'roll',
    dice: [],
    rolled: [],
    bonus: 0,
    bonusQueue: [],
    sixes: 0,
    extraRoll: false,
    lastMoved: null,
    winners: [],
    stats: arms.map(() => ({ comidas: 0, comido: 0, seises: 0, turnos: 0, metidas: 0 })),
    rng: rng.seed,
    start: { seat, roll: best },
    barrierAge: {},
    grudge: arms.map(() => -1),
  };
}

function clone(s: PState): PState {
  return {
    ...s,
    pieces: s.pieces.map((p) => [...p]),
    stamps: s.stamps.map((p) => [...p]),
    dice: [...s.dice],
    rolled: [...s.rolled],
    bonusQueue: [...s.bonusQueue],
    winners: [...s.winners],
    stats: s.stats.map((x) => ({ ...x })),
    barrierAge: { ...s.barrierAge },
    grudge: [...s.grudge],
    lastMoved: s.lastMoved ? [...s.lastMoved] as [number, number] : null,
  };
}

/** Fichas en cada sitio: lista de [asiento, ficha]. */
export function occupancy(s: PState): Map<string, [number, number][]> {
  const m = new Map<string, [number, number][]>();
  s.pieces.forEach((ps, seat) =>
    ps.forEach((prog, i) => {
      const l = locOf(s.arms[seat], prog, s.R);
      if (l === 'h' || l === 'm') return;
      const arr = m.get(l) ?? [];
      arr.push([seat, i]);
      m.set(l, arr);
    }),
  );
  return m;
}

function sameColor(s: PState, a: number, b: number): boolean {
  return a === b;
}

function isBarrier(s: PState, loc: string, occ: [number, number][] | undefined): boolean {
  if (!occ || occ.length < 2) return false;
  if (sameColor(s, occ[0][0], occ[1][0])) return true;
  if (s.v.seguroBarrera && loc.startsWith('r') && isSafe(Number(loc.slice(1)), s.R)) return true;
  return false;
}

/** Asientos cuyas fichas mueve `seat` (las suyas o, con parejas y todas dentro, las del compañero). */
export function controlled(s: PState, seat: number): number {
  const meta = metaOf(s);
  const p = s.partner[seat];
  if (p >= 0 && s.pieces[seat].every((x) => x >= meta)) return p;
  return seat;
}

function homeCount(s: PState, owner: number): number {
  return s.pieces[owner].filter((x) => x < 0).length;
}

/** Destino al avanzar `steps` desde `from` (null si no se puede: barrera, más de dos, cuenta). */
function tryAdvance(s: PState, seat: number, owner: number, piece: number, from: number, steps: number, occ: Map<string, [number, number][]>, use: number[]): Move | null {
  const meta = metaOf(s);
  const arm = s.arms[owner];
  const path: number[] = [];
  let pos = from;
  let dir = 1;
  for (let i = 0; i < steps; i++) {
    if (pos + dir > meta) {
      if (s.v.meta === 'exacta') return null;
      dir = -1;
    }
    pos += dir;
    path.push(pos);
    const loc = locOf(arm, pos, s.R);
    if (loc === 'm') continue;
    // No se pasa ni se cae en una barrera (tampoco el dueño).
    if (isBarrier(s, loc, occ.get(loc))) return null;
  }
  const to = pos;
  const loc = locOf(arm, to, s.R);
  let capture: [number, number] | null = null;
  if (loc !== 'm') {
    const here = (occ.get(loc) ?? []).filter(([a, b]) => !(a === owner && b === piece));
    if (here.length >= 2) return null;
    if (here.length === 1) {
      const [os] = here[0];
      if (os !== owner && loc.startsWith('r') && !isSafe(Number(loc.slice(1)), s.R)) {
        // No se come a la propia pareja.
        if (s.partner[owner] !== os) capture = here[0];
      }
    }
  }
  return { seat, owner, piece, from, to, steps, use, exit: false, capture, meta: to >= meta, path };
}

function exitMove(s: PState, seat: number, owner: number, piece: number, occ: Map<string, [number, number][]>, use: number[], steps: number): Move | null {
  const loc = locOf(s.arms[owner], 0, s.R);
  const here = occ.get(loc) ?? [];
  let capture: [number, number] | null = null;
  if (here.length >= 2) {
    const own = here.filter(([a]) => a === owner);
    if (own.length >= 2) return null;
    const foreign = here.filter(([a]) => a !== owner && s.partner[owner] !== a);
    if (!foreign.length) return null;
    // Se come la ajena; si son dos ajenas, la última que llegó.
    capture = foreign.reduce((b, x) => (s.stamps[x[0]][x[1]] > s.stamps[b[0]][b[1]] ? x : b));
  }
  return { seat, owner, piece, from: -1, to: 0, steps, use, exit: true, capture, meta: false, path: [0] };
}

/** Valor efectivo de un dado (el 6 cuenta 7 sin fichas en casa). */
function effective(s: PState, owner: number, d: number): number {
  if (d === 6 && s.v.dados === 1 && s.v.seisSiete && !s.v.quick && homeCount(s, owner) === 0) return 7;
  return d;
}

export function legalMoves(s: PState): Move[] {
  // Un premio se cuenta aunque ya no queden dados (con un dado, siempre es así).
  if (s.phase !== 'move' || (!s.bonus && !s.dice.length)) return [];
  const seat = s.turn;
  const owner = controlled(s, seat);
  const occ = occupancy(s);
  const meta = metaOf(s);
  const out: Move[] = [];
  if (s.bonus) {
    s.pieces[owner].forEach((p, i) => {
      if (p < 0 || p >= meta) return;
      const m = tryAdvance(s, seat, owner, i, p, s.bonus, occ, [0]);
      if (m && (s.v.meta === 'exacta' ? m.to <= meta : true)) out.push(m);
    });
    return out;
  }
  const exitWith = (d: number) => d === 5 || (s.v.quick && d === 6);
  const exits: Move[] = [];
  const firstHome = s.pieces[owner].findIndex((p) => p < 0);
  if (firstHome >= 0) {
    s.dice.forEach((d, di) => {
      if (exitWith(d)) {
        const m = exitMove(s, seat, owner, firstHome, occ, [di], d);
        if (m) exits.push(m);
      }
    });
    if (s.dice.length === 2 && s.dice[0] + s.dice[1] === 5 && !exits.length) {
      const m = exitMove(s, seat, owner, firstHome, occ, [0, 1], 5);
      if (m) exits.push(m);
    }
  }
  // Si se puede salir, es obligatorio.
  if (exits.length) {
    const seen = new Set<string>();
    return exits.filter((m) => {
      const k = m.use.join(',');
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  const tried = new Set<number>();
  s.dice.forEach((d, di) => {
    if (tried.has(d)) return;
    tried.add(d);
    const steps = effective(s, owner, d);
    s.pieces[owner].forEach((p, i) => {
      if (p < 0 || p >= meta) return;
      const m = tryAdvance(s, seat, owner, i, p, steps, occ, [di]);
      if (m) out.push(m);
    });
  });
  // Con un 6, quien tiene barrera está obligado a abrirla (si puede).
  if (s.v.abrirBarrera && s.dice.some((d) => d === 6)) {
    const barrierPieces = new Set<number>();
    for (const [loc, arr] of occ) {
      if (arr.length === 2 && arr[0][0] === owner && arr[1][0] === owner && !loc.startsWith('p')) {
        barrierPieces.add(arr[0][1]);
        barrierPieces.add(arr[1][1]);
      }
    }
    if (barrierPieces.size) {
      const opening = out.filter((m) => barrierPieces.has(m.piece) && s.dice[m.use[0]] === 6);
      if (opening.length) return opening;
    }
  }
  return out;
}

export function roll(s0: PState, forced?: number[]): { state: PState; events: PEvent[] } {
  const s = clone(s0);
  const events: PEvent[] = [];
  if (s.phase !== 'roll') return { state: s0, events };
  const rng = new Rng(s.rng);
  const dice = forced ?? (s.v.dados === 2 ? [rng.die(), rng.die()] : [rng.die()]);
  s.rng = rng.seed;
  s.rolled = [...dice];
  s.dice = [...dice];
  s.stats[s.turn].turnos++;
  events.push({ t: 'roll', seat: s.turn, dice });
  const lucky = s.v.dados === 2 ? dice[0] === dice[1] : dice[0] === 6;
  if (lucky) {
    s.sixes++;
    s.stats[s.turn].seises++;
  } else s.sixes = 0;
  s.extraRoll = lucky;
  if (s.sixes >= 3) {
    // Tres seises (o dobles) seguidos: la última ficha movida vuelve a casa, salvo en el pasillo.
    let victim: [number, number] | null = null;
    if (s.v.tresSeises === 'casa' && s.lastMoved) {
      const [o, i] = s.lastMoved;
      const p = s.pieces[o][i];
      if (p >= 0 && p <= s.R - 5) {
        s.pieces[o][i] = -1;
        victim = [o, i];
      }
    }
    events.push({ t: 'threeSixes', seat: s.turn, piece: victim });
    s.sixes = 0;
    s.extraRoll = false;
    nextTurn(s);
    return { state: s, events };
  }
  s.phase = 'move';
  if (!legalMoves(s).length) events.push({ t: 'noMove', seat: s.turn });
  return { state: s, events };
}

function nextTurn(s: PState): void {
  s.phase = 'roll';
  s.dice = [];
  s.bonus = 0;
  s.bonusQueue = [];
  s.sixes = 0;
  s.extraRoll = false;
  s.lastMoved = null;
  const n = s.arms.length;
  for (let k = 1; k <= n; k++) {
    const c = (s.turn + k) % n;
    if (!s.winners.includes(c)) {
      s.turn = c;
      return;
    }
  }
}

function finished(s: PState, seat: number): boolean {
  const meta = metaOf(s);
  const all = (x: number) => s.pieces[x].every((p) => p >= meta);
  const p = s.partner[seat];
  return p >= 0 ? all(seat) && all(p) : all(seat);
}

/** Tras usar un dado o un premio: siguiente premio, dado que queda, otra tirada o turno siguiente. */
function advance(s: PState, events: PEvent[]): void {
  for (;;) {
    if (s.bonusQueue.length) {
      const b = s.bonusQueue.shift()!;
      s.bonus = b;
      s.phase = 'move';
      if (legalMoves(s).length) return;
      events.push({ t: 'bonusLost', seat: s.turn, amount: b });
      s.bonus = 0;
      continue;
    }
    s.bonus = 0;
    if (s.dice.length && legalMoves(s).length) {
      s.phase = 'move';
      return;
    }
    s.dice = [];
    if (s.extraRoll) {
      s.phase = 'roll';
      s.extraRoll = false;
      events.push({ t: 'extraRoll', seat: s.turn });
      return;
    }
    nextTurn(s);
    return;
  }
}

export function apply(s0: PState, m: Move): { state: PState; events: PEvent[] } {
  const s = clone(s0);
  const events: PEvent[] = [{ t: 'move', move: m }];
  s.pieces[m.owner][m.piece] = m.to;
  s.stamps[m.owner][m.piece] = s.clock++;
  s.lastMoved = [m.owner, m.piece];
  if (s.bonus) {
    s.bonus = 0;
  } else {
    // Se quitan los dados usados (de mayor a menor índice).
    for (const i of [...m.use].sort((a, b) => b - a)) s.dice.splice(i, 1);
  }
  if (m.capture) {
    const [vs, vi] = m.capture;
    s.pieces[vs][vi] = -1;
    s.stats[m.seat].comidas++;
    s.stats[vs].comido++;
    const revenge = s0.grudge[m.seat] === vs;
    s.grudge[vs] = m.seat;
    events.push({ t: 'capture', seat: m.seat, victim: m.capture, revenge });
    if (s.v.premios) {
      s.bonusQueue.push(20);
      events.push({ t: 'bonus', seat: m.seat, amount: 20 });
    }
  }
  if (m.meta) {
    s.stats[m.seat].metidas++;
    events.push({ t: 'meta', seat: m.seat, owner: m.owner, piece: m.piece });
    if (s.v.premios && !finished(s, m.seat)) {
      s.bonusQueue.push(10);
      events.push({ t: 'bonus', seat: m.seat, amount: 10 });
    }
  }
  // ¿Se forma barrera?
  const loc = locOf(s.arms[m.owner], m.to, s.R);
  if (loc.startsWith('r')) {
    const occ = occupancy(s).get(loc) ?? [];
    if (occ.length === 2 && occ[0][0] === occ[1][0]) events.push({ t: 'barrier', seat: m.seat, square: loc });
  }
  if (finished(s, m.seat)) {
    const p = s.partner[m.seat];
    s.winners = p >= 0 ? [m.seat, p] : [m.seat];
    s.phase = 'over';
    events.push({ t: 'win', seats: s.winners });
    return { state: s, events };
  }
  advance(s, events);
  return { state: s, events };
}

/** Sin jugada posible: se pasa (o se sigue con lo que quede). */
export function pass(s0: PState): { state: PState; events: PEvent[] } {
  const s = clone(s0);
  const events: PEvent[] = [];
  s.dice = [];
  s.bonus = 0;
  advance(s, events);
  return { state: s, events };
}

/** Edad de las barreras: se llama al empezar cada turno (para «ahí no pasa ni el cartero»). */
export function tickBarriers(s: PState): string | null {
  const occ = occupancy(s);
  const now: Record<string, number> = {};
  let old: string | null = null;
  for (const [loc, arr] of occ) {
    if (arr.length === 2 && arr[0][0] === arr[1][0] && loc.startsWith('r')) {
      const key = `${loc}:${arr[0][0]}`;
      now[key] = (s.barrierAge[key] ?? 0) + 1;
      if (now[key] === 3 * s.arms.length) old = key;
    }
  }
  s.barrierAge = now;
  return old;
}

export function inMeta(s: PState, seat: number): number {
  const meta = metaOf(s);
  return s.pieces[seat].filter((p) => p >= meta).length;
}

export function atHome(s: PState, seat: number): number {
  return s.pieces[seat].filter((p) => p < 0).length;
}

/** Puntuación de avance de un asiento (para ordenar puestos y saber quién va ganando). */
export function progressScore(s: PState, seat: number): number {
  return s.pieces[seat].reduce((a, p) => a + (p < 0 ? 0 : p + 10), 0);
}
