/**
 * Cinquillo con baraja española de 40. Se reparte todo. Empieza quien tiene el cinco de oros. En
 * cada turno hay que poner una carta si se puede: un cinco abre su palo, y las demás van pegadas al
 * extremo de su fila (4 y 6 junto al 5, y así hasta el as y el rey). Quien no puede, pasa. Gana la
 * ronda quien se queda sin cartas; la partida, quien gane antes las rondas pactadas.
 */
import { shuffled, suitOf, type Card } from '../../cards/baraja';

/** Posición en la fila (0 = as … 4 = cinco … 9 = rey). En la baraja, la carta palo*10 + posición. */
export const pos = (c: Card): number => c % 10;
const FIVE = 4;
export const CINCO_OROS: Card = FIVE;

export interface Row {
  /** Posiciones extremas puestas, o null si el palo aún no se ha abierto. */
  lo: number;
  hi: number;
}

export interface CState {
  n: number;
  hands: Card[][];
  rows: (Row | null)[];
  turn: number;
  wins: number[];
  target: number;
  round: number;
  /** Quien empezó la ronda (para variar quién reparte). */
  phase: 'play' | 'round' | 'over';
  last: { seat: number; card: Card | null } | null;
  roundWinner: number | null;
  seed: number;
  rev: number;
}

export type Result = CState | string;

export function create(n: number, target: number, seed: number): CState {
  return deal({ n, hands: [], rows: [null, null, null, null], turn: 0, wins: Array(n).fill(0), target, round: 1, phase: 'play', last: null, roundWinner: null, seed, rev: 0 });
}

function deal(s: CState): CState {
  const deck = shuffled(s.seed * 17 + s.round * 104729);
  const hands: Card[][] = Array.from({ length: s.n }, () => []);
  // Se reparte de una en una, empezando por un asiento distinto cada ronda.
  deck.forEach((c, i) => hands[(i + s.round - 1) % s.n].push(c));
  for (const h of hands) h.sort((a, b) => a - b);
  const turn = hands.findIndex((h) => h.includes(CINCO_OROS));
  return { ...s, hands, rows: [null, null, null, null], turn, phase: 'play', last: null, roundWinner: null, rev: s.rev + 1 };
}

export function canPlay(rows: (Row | null)[], c: Card, firstMove: boolean): boolean {
  if (firstMove) return c === CINCO_OROS;
  const r = rows[suitOf(c)];
  const p = pos(c);
  if (!r) return p === FIVE;
  return p === r.lo - 1 || p === r.hi + 1;
}

export function legal(s: CState, seat = s.turn): Card[] {
  const first = s.rows.every((r) => r === null);
  return s.hands[seat].filter((c) => canPlay(s.rows, c, first));
}

export function play(s: CState, seat: number, c: Card | null): Result {
  if (s.phase !== 'play') return 'La ronda ha terminado.';
  if (seat !== s.turn) return 'No es tu turno.';
  const moves = legal(s, seat);
  if (c === null) {
    if (moves.length) return 'Tienes carta para poner: no puedes pasar.';
    return { ...s, turn: (seat + 1) % s.n, last: { seat, card: null }, rev: s.rev + 1 };
  }
  if (!s.hands[seat].includes(c)) return 'Esa carta no está en tu mano.';
  if (!moves.includes(c)) return 'Esa carta no se puede poner ahí.';
  const rows = s.rows.map((r, i) => {
    if (i !== suitOf(c)) return r;
    const p = pos(c);
    return r ? { lo: Math.min(r.lo, p), hi: Math.max(r.hi, p) } : { lo: p, hi: p };
  });
  const hands = s.hands.map((h, i) => (i === seat ? h.filter((x) => x !== c) : h));
  const next: CState = { ...s, rows, hands, turn: (seat + 1) % s.n, last: { seat, card: c }, rev: s.rev + 1 };
  if (!hands[seat].length) {
    const wins = s.wins.map((w, i) => (i === seat ? w + 1 : w));
    return { ...next, wins, roundWinner: seat, phase: wins[seat] >= s.target ? 'over' : 'round' };
  }
  return next;
}

export function nextRound(s: CState): Result {
  if (s.phase !== 'round') return 'La ronda no ha terminado.';
  return deal({ ...s, round: s.round + 1 });
}

/** Cartas que seguirían en la fila tras poner `c` y que son mías (cuánto me «abre»). */
function opens(hand: Card[], c: Card): number {
  const suit = suitOf(c);
  const p = pos(c);
  let k = 0;
  if (p === FIVE) {
    for (let q = FIVE - 1; q >= 0 && hand.includes(suit * 10 + q); q--) k++;
    for (let q = FIVE + 1; q <= 9 && hand.includes(suit * 10 + q); q++) k++;
    return k;
  }
  const dir = p < FIVE ? -1 : 1;
  for (let q = p + dir; q >= 0 && q <= 9 && hand.includes(suit * 10 + q); q += dir) k++;
  return k;
}

/** Cuántas cartas de ese lado le faltan por salir a la fila (si me quedo bloqueando, mejor). */
function blocks(hand: Card[], c: Card): number {
  const suit = suitOf(c);
  const p = pos(c);
  const dir = p < FIVE ? -1 : p > FIVE ? 1 : 0;
  if (!dir) return 0;
  let k = 0;
  for (let q = p + dir; q >= 0 && q <= 9; q += dir) if (!hand.includes(suit * 10 + q)) k++;
  return k;
}

export type Level = 'paseo' | 'tertulia' | 'maestro';

/** Máquina con reglas fijas: abrir camino a sus cartas y no dárselo a los demás. */
export function machineMove(s: CState, level: Level, rnd: () => number): Card | null {
  const moves = legal(s);
  if (!moves.length) return null;
  if (level === 'paseo') return moves[Math.floor(rnd() * moves.length)];
  const hand = s.hands[s.turn];
  const score = (c: Card) => {
    let v = opens(hand, c) * 10;
    if (level === 'maestro') {
      // Cartas que abren camino solo a los demás: mejor guardarlas mientras se pueda.
      if (opens(hand, c) === 0) v -= blocks(hand, c) * 3;
      if (pos(c) === FIVE && opens(hand, c) === 0) v -= 12;
    }
    return v + rnd();
  };
  return [...moves].sort((a, b) => score(b) - score(a))[0];
}
