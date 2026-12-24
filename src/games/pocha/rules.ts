/**
 * La Pocha, con la baraja española de 40 y el motor de bazas del Tute (`src/cards/bazas.ts`).
 *
 * Las rondas suben de una carta hasta el máximo y (si se juega así) vuelven a bajar. Tras repartir
 * se descubre una carta para el triunfo; si no queda ninguna, manda el palo de la última que
 * recibe quien reparte. Antes de jugar, cada uno dice cuántas bazas hará. Acertar da 10 puntos más
 * 5 por baza; fallar resta 5 por cada baza de diferencia. Siempre hay que asistir al palo; montar
 * (ganar si se puede y, sin el palo, fallar con triunfo) es una variante. Otra: el último en pedir
 * no puede hacer que la suma de lo pedido cuadre con las cartas de la ronda.
 */
import { shuffled, suitOf, type Card } from '../../cards/baraja';
import { beats, followLegal, idx, sortHand, strength, trickWinner, type Play } from '../../cards/bazas';

export type Level = 'paseo' | 'tertulia' | 'maestro';

export interface PState {
  n: number;
  /** Cartas de cada ronda: 1, 2, … y, si baja, … 2, 1. */
  schedule: number[];
  /** Ronda en juego (de 1 a schedule.length). */
  round: number;
  dealer: number;
  hands: Card[][];
  trump: number;
  /** La carta que marca el triunfo (si salió del mazo, o la última de quien reparte). */
  trumpCard: Card;
  /** true si la muestra es la última carta de quien reparte (no queda mazo). */
  trumpInHand: boolean;
  bids: (number | null)[];
  won: number[];
  trick: Play[];
  turn: number;
  lastTrick: { plays: Play[]; winner: number } | null;
  phase: 'bid' | 'play' | 'round' | 'over';
  scores: number[];
  /** Lo ganado o perdido por cada uno en la ronda que acaba de terminar. */
  delta: number[] | null;
  /** Rondas acertadas por cada uno, en toda la partida. */
  hits: number[];
  noSquare: boolean;
  mount: boolean;
  seed: number;
  rev: number;
}

export type Result = PState | string;

/** Máximo de cartas por ronda: lo que da la baraja, hasta 10 (con 3, la partida no se hace eterna). */
export const maxCards = (n: number) => Math.min(10, Math.floor(40 / n));

export function makeSchedule(n: number, down: boolean, top = maxCards(n)): number[] {
  const up = Array.from({ length: top }, (_, i) => i + 1);
  return down ? [...up, ...up.slice(0, -1).reverse()] : up;
}

export const cardsNow = (s: PState) => s.schedule[s.round - 1];

function deal(s: PState): PState {
  const cards = shuffled(s.seed + s.round * 104729);
  const k = cardsNow(s);
  const hands: Card[][] = Array.from({ length: s.n }, () => []);
  const first = (s.dealer + 1) % s.n;
  let at = 0;
  for (let r = 0; r < k; r++) for (let i = 0; i < s.n; i++) hands[(first + i) % s.n].push(cards[at++]);
  const left = cards.slice(at);
  const trumpInHand = left.length === 0;
  const trumpCard = trumpInHand ? hands[s.dealer][k - 1] : left[0];
  const trump = suitOf(trumpCard);
  return {
    ...s,
    hands: hands.map(sortHand(trump)),
    trump,
    trumpCard,
    trumpInHand,
    bids: Array(s.n).fill(null),
    won: Array(s.n).fill(0),
    trick: [],
    turn: first,
    lastTrick: null,
    phase: 'bid',
    delta: null,
    rev: s.rev + 1,
  };
}

export function create(n: number, opts: { down: boolean; noSquare: boolean; mount: boolean; top?: number }, seed: number): PState {
  return deal({
    n,
    schedule: makeSchedule(n, opts.down, opts.top),
    round: 1,
    dealer: n - 1,
    hands: [],
    trump: 0,
    trumpCard: 0,
    trumpInHand: false,
    bids: [],
    won: [],
    trick: [],
    turn: 0,
    lastTrick: null,
    phase: 'bid',
    scores: Array(n).fill(0),
    delta: null,
    hits: Array(n).fill(0),
    noSquare: opts.noSquare,
    mount: opts.mount,
    seed,
    rev: 0,
  });
}

export const bidsMade = (s: PState) => s.bids.filter((b) => b !== null).length;
export const bidSum = (s: PState) => s.bids.reduce<number>((a, b) => a + (b ?? 0), 0);

/** Lo que no puede pedir el último (para que no cuadre), o null. */
export function forbidden(s: PState, seat: number): number | null {
  if (!s.noSquare || s.phase !== 'bid' || s.turn !== seat || bidsMade(s) !== s.n - 1) return null;
  const f = cardsNow(s) - bidSum(s);
  return f >= 0 ? f : null;
}

export function bid(s: PState, seat: number, k: number): Result {
  if (s.phase !== 'bid') return 'Ya no se piden bazas.';
  if (s.turn !== seat) return 'No es tu turno.';
  if (!Number.isInteger(k) || k < 0 || k > cardsNow(s)) return `Se pide de 0 a ${cardsNow(s)}.`;
  if (forbidden(s, seat) === k) return `No puedes pedir ${k}: la suma cuadraría con las cartas.`;
  const bids = s.bids.map((b, i) => (i === seat ? k : b));
  const next = { ...s, bids, rev: s.rev + 1 };
  if (bids.every((b) => b !== null)) return { ...next, phase: 'play', turn: (s.dealer + 1) % s.n };
  return { ...next, turn: (seat + 1) % s.n };
}

export function legal(s: PState, seat: number): Card[] {
  if (s.phase !== 'play' || s.turn !== seat || s.trick.length >= s.n) return [];
  return followLegal(s.hands[seat], s.trick, s.trump, s.mount);
}

export function play(s: PState, seat: number, c: Card): Result {
  if (s.phase !== 'play') return s.phase === 'bid' ? 'Primero se piden las bazas.' : 'La ronda ha terminado.';
  if (s.trick.length >= s.n) return 'La baza está completa: hay que recogerla.';
  if (s.turn !== seat) return 'No es tu turno.';
  if (!s.hands[seat].includes(c)) return 'Esa carta no la tienes.';
  if (!legal(s, seat).includes(c)) return s.mount ? 'Hay que asistir al palo y ganar si se puede; si no, fallar con triunfo.' : 'Hay que asistir al palo que salió.';
  const hands = s.hands.map((h, i) => (i === seat ? h.filter((x) => x !== c) : h));
  const trick = [...s.trick, { seat, card: c }];
  const next = { ...s, hands, trick, rev: s.rev + 1 };
  if (trick.length < s.n) return { ...next, turn: (seat + 1) % s.n };
  return { ...next, turn: trickWinner(trick, s.trump) };
}

/** Puntos de una ronda: acertar, 10 más 5 por baza; fallar, 5 menos por cada baza de diferencia. */
export const roundPoints = (bidK: number, wonK: number) => (bidK === wonK ? 10 + 5 * wonK : -5 * Math.abs(bidK - wonK));

/** Recoger la baza completa (la tele la deja ver un momento antes). */
export function collect(s: PState): Result {
  if (s.phase !== 'play' || s.trick.length !== s.n) return 'La baza no está completa.';
  const winner = trickWinner(s.trick, s.trump);
  const won = s.won.map((w, i) => (i === winner ? w + 1 : w));
  const next: PState = { ...s, won, trick: [], turn: winner, lastTrick: { plays: s.trick, winner }, rev: s.rev + 1 };
  if (next.hands.some((h) => h.length)) return next;
  const delta = s.bids.map((b, i) => roundPoints(b ?? 0, won[i]));
  const last = s.round >= s.schedule.length;
  return { ...next, delta, scores: s.scores.map((x, i) => x + delta[i]), hits: s.hits.map((x, i) => x + (s.bids[i] === won[i] ? 1 : 0)), phase: last ? 'over' : 'round' };
}

export function nextRound(s: PState): Result {
  if (s.phase !== 'round') return 'La ronda no ha terminado.';
  return deal({ ...s, round: s.round + 1, dealer: (s.dealer + 1) % s.n });
}

export function leaders(s: PState): number[] {
  const top = Math.max(...s.scores);
  return s.scores.flatMap((x, i) => (x === top ? [i] : []));
}

// ---------- Máquina (reglas fijas, sin IA) ----------

/** Cuántas bazas cree que hará: suma lo que vale cada carta según el triunfo y los que juegan. */
export function machineBid(s: PState, seat: number, level: Level, r: () => number): number {
  const hand = s.hands[seat];
  const k = cardsNow(s);
  const trumps = hand.filter((c) => suitOf(c) === s.trump);
  const crowd = s.n <= 3 ? 1 : s.n === 4 ? 0.9 : 0.8;
  let est = 0;
  for (const c of hand) {
    const st = strength(c);
    if (suitOf(c) === s.trump) est += st === 9 ? 1 : st === 8 ? 0.9 : st === 7 ? 0.75 : st === 6 ? 0.6 : 0.35 + (trumps.length >= 3 ? 0.2 : 0);
    else if (st === 9) est += 0.85 * crowd;
    else if (st === 8) est += (hand.includes(c - idx(c)) ? 0.6 : 0.3) * crowd;
    else if (st === 7 && k >= 5) est += 0.2 * crowd;
  }
  let b = Math.round(est);
  if (level === 'paseo' && r() < 0.45) b += r() < 0.5 ? -1 : 1;
  b = Math.max(0, Math.min(k, b));
  const f = forbidden(s, seat);
  if (f === b) b = b + 1 <= k && (est >= b || b === 0) ? b + 1 : b - 1;
  return Math.max(0, Math.min(k, b));
}

export function machinePlay(s: PState, seat: number, level: Level, r: () => number): Card {
  const options = legal(s, seat);
  if (level === 'paseo' && r() < 0.4) return options[Math.floor(r() * options.length)];
  const need = (s.bids[seat] ?? 0) - s.won[seat];
  const isTrump = (c: Card) => suitOf(c) === s.trump;
  const weight = (c: Card) => strength(c) + (isTrump(c) ? 10 : 0);
  const low = [...options].sort((a, b) => weight(a) - weight(b));
  if (!s.trick.length) {
    if (need > 0) {
      // Salir con lo que más gana: un as o un tres de otro palo, o el triunfo más alto.
      const strong = low.filter((c) => !isTrump(c) && strength(c) >= 8);
      if (strong.length) return strong[strong.length - 1];
      return need >= s.hands[seat].length - 1 ? low[low.length - 1] : low[0];
    }
    return low.filter((c) => !isTrump(c))[0] ?? low[0];
  }
  const bestSeat = trickWinner(s.trick, s.trump);
  const best = s.trick.find((p) => p.seat === bestSeat)!.card;
  const winners = low.filter((c) => beats(c, best, s.trump));
  const losers = low.filter((c) => !beats(c, best, s.trump));
  const lastToPlay = s.trick.length === s.n - 1;
  if (need > 0) {
    if (winners.length) return lastToPlay || level !== 'maestro' ? winners[0] : winners[winners.length - 1];
    return low[0];
  }
  // No quiere más bazas: suelta la más alta que pierde; si todas ganan, la más baja.
  if (losers.length) return losers[losers.length - 1];
  return winners[0];
}
