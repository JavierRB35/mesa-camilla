/**
 * Tute y Brisca, sobre el mismo motor de bazas con la baraja española de 40 cartas.
 *
 * Valen: as 11, tres 10, rey 4, caballo 3, sota 2 (120 en total). Gana la baza la carta más alta
 * del triunfo o, si no hay triunfo, la más alta del palo que salió. Orden: as, tres, rey, caballo,
 * sota, 7, 6, 5, 4, 2.
 *
 * Brisca: 3 cartas en mano; tras cada baza se roba (primero quien la ganó). Se puede tirar
 * cualquier carta. Gana quien pase de 60.
 *
 * Tute: a dos, 8 cartas y se roba; a cuatro (por parejas), 10 cartas cada uno sin mazo. Cuando ya
 * no hay mazo (a cuatro, desde el principio) hay que asistir al palo y ganar si se puede, y si no se
 * tiene palo, fallar con triunfo. Quien gana una baza puede cantar rey y caballo del mismo palo:
 * 20, o 40 en el triunfo; con los cuatro reyes o los cuatro caballos canta tute y gana la mano.
 * La última baza vale 10 más. Gana la mano quien más sume.
 *
 * En ambos, quien tiene el 7 del triunfo puede cambiarlo por la carta que marca el triunfo mientras
 * quede mazo. Se juegan manos hasta que un lado gane las pactadas.
 */
import { shuffled, suitOf, type Card } from '../../cards/baraja';

export type Mode = 'brisca' | 'tute';
export type Level = 'paseo' | 'tertulia' | 'maestro';

/** Índice de la carta dentro del palo: 0 as, 1 dos, 2 tres, …, 6 siete, 7 sota, 8 caballo, 9 rey. */
const idx = (c: Card) => c % 10;
const POINTS = [11, 0, 10, 0, 0, 0, 0, 2, 3, 4];
const STRENGTH = [9, 0, 8, 1, 2, 3, 4, 5, 6, 7];
export const points = (c: Card) => POINTS[idx(c)];
export const strength = (c: Card) => STRENGTH[idx(c)];
const KING = 9;
const KNIGHT = 8;
const SEVEN = 6;

export interface Trick {
  plays: { seat: number; card: Card }[];
  winner: number;
}

export interface RoundEnd {
  /** Puntos de cada lado: cartas, cantes y últimas. */
  cards: number[];
  cantes: number[];
  last: number[];
  total: number[];
  winner: number | null;
  tute: number | null;
}

export interface TState {
  mode: Mode;
  n: number;
  hands: Card[][];
  deck: Card[];
  /** La carta que marca el triunfo; se roba la última. */
  trumpCard: Card | null;
  trump: number;
  trick: { seat: number; card: Card }[];
  turn: number;
  lastTrick: Trick | null;
  won: Card[][];
  cantes: number[];
  /** Palos ya cantados. */
  sung: number[];
  /** Quién puede cantar ahora (el que ganó la última baza, hasta que juegue). */
  canSing: number | null;
  /** Lo último que pasó, para contarlo en la tele y en los móviles. */
  event: { kind: 'sing'; seat: number; suit: number | 'tute'; points: number } | { kind: 'swap'; seat: number; card: Card } | null;
  phase: 'play' | 'round' | 'over';
  end: RoundEnd | null;
  wins: number[];
  target: number;
  round: number;
  dealer: number;
  seed: number;
  rev: number;
}

export type Result = TState | string;

export const teamOf = (s: Pick<TState, 'n'>, seat: number) => (s.n === 4 ? seat % 2 : seat);
export const teams = (s: Pick<TState, 'n'>) => (s.n === 4 ? 2 : s.n);
const handSize = (mode: Mode, n: number) => (mode === 'brisca' ? 3 : n === 4 ? 10 : 8);

function deal(s: TState): TState {
  const cards = shuffled(s.seed + s.round * 104729);
  const size = handSize(s.mode, s.n);
  const hands: Card[][] = Array.from({ length: s.n }, () => []);
  const first = (s.dealer + 1) % s.n;
  let k = 0;
  for (let r = 0; r < size; r++) for (let i = 0; i < s.n; i++) hands[(first + i) % s.n].push(cards[k++]);
  let deck = cards.slice(k);
  let trumpCard: Card | null;
  let trump: number;
  if (deck.length) {
    trumpCard = deck[0];
    deck = deck.slice(1);
    trump = suitOf(trumpCard);
  } else {
    // Tute a cuatro: todo repartido; manda el palo de la última carta, que es del que reparte.
    trumpCard = null;
    trump = suitOf(hands[s.dealer][size - 1]);
  }
  return {
    ...s,
    hands: hands.map(sortHand(trump)),
    deck,
    trumpCard,
    trump,
    trick: [],
    turn: first,
    lastTrick: null,
    won: Array.from({ length: teams(s) }, () => []),
    cantes: Array(teams(s)).fill(0),
    sung: [],
    canSing: null,
    event: null,
    phase: 'play',
    end: null,
    rev: s.rev + 1,
  };
}

/** Mano ordenada por palos (el triunfo al final) y de menor a mayor. */
export const sortHand = (trump: number) => (h: Card[]) =>
  [...h].sort((a, b) => {
    const sa = suitOf(a) === trump ? 9 : suitOf(a);
    const sb = suitOf(b) === trump ? 9 : suitOf(b);
    return sa - sb || strength(a) - strength(b);
  });

export function create(mode: Mode, n: number, target: number, seed: number): TState {
  return deal({ mode, n, hands: [], deck: [], trumpCard: null, trump: 0, trick: [], turn: 0, lastTrick: null, won: [], cantes: [], sung: [], canSing: null, event: null, phase: 'play', end: null, wins: Array(n === 4 ? 2 : n).fill(0), target, round: 1, dealer: n - 1, seed, rev: 0 });
}

/** ¿Gana `a` a `b`, dado el triunfo? (b va primero.) */
export function beats(a: Card, b: Card, trump: number): boolean {
  if (suitOf(a) === suitOf(b)) return strength(a) > strength(b);
  return suitOf(a) === trump;
}

export function trickWinner(plays: { seat: number; card: Card }[], trump: number): number {
  let best = plays[0];
  for (const p of plays.slice(1)) if (beats(p.card, best.card, trump)) best = p;
  return best.seat;
}

/** ¿Hay que asistir y montar? En el tute, cuando ya no queda mazo. */
export const strict = (s: TState) => s.mode === 'tute' && s.deck.length === 0 && s.trumpCard === null;

export function legal(s: TState, seat: number): Card[] {
  const hand = s.hands[seat];
  if (!strict(s) || !s.trick.length) return hand;
  const lead = suitOf(s.trick[0].card);
  const bestSeat = trickWinner(s.trick, s.trump);
  const best = s.trick.find((p) => p.seat === bestSeat)!.card;
  const follow = hand.filter((c) => suitOf(c) === lead);
  if (follow.length) {
    const over = follow.filter((c) => beats(c, best, s.trump));
    return over.length ? over : follow;
  }
  const trumps = hand.filter((c) => suitOf(c) === s.trump);
  if (trumps.length) {
    const over = trumps.filter((c) => beats(c, best, s.trump));
    if (over.length) return over;
    if (suitOf(best) !== s.trump) return trumps;
  }
  return hand;
}

/** Cantes que puede hacer `seat` ahora: palos con rey y caballo, y si tiene tute. */
export function singable(s: TState, seat: number): { suits: number[]; tute: boolean } {
  if (s.mode !== 'tute' || s.canSing !== seat || s.phase !== 'play') return { suits: [], tute: false };
  const hand = s.hands[seat];
  const has = (suit: number, i: number) => hand.includes(suit * 10 + i);
  const suits = [0, 1, 2, 3].filter((x) => !s.sung.includes(x) && has(x, KING) && has(x, KNIGHT));
  const tute = [0, 1, 2, 3].every((x) => has(x, KING)) || [0, 1, 2, 3].every((x) => has(x, KNIGHT));
  return { suits, tute };
}

export function sing(s: TState, seat: number, what: number | 'tute'): Result {
  const can = singable(s, seat);
  if (what === 'tute') {
    if (!can.tute) return 'No tienes los cuatro reyes ni los cuatro caballos.';
    const t = teamOf(s, seat);
    const end = score(s, t);
    return finishRound({ ...s, event: { kind: 'sing', seat, suit: 'tute', points: 0 }, canSing: null }, end);
  }
  if (!can.suits.includes(what)) return 'Ese cante no vale ahora.';
  const pts = what === s.trump ? 40 : 20;
  const cantes = s.cantes.map((x, i) => (i === teamOf(s, seat) ? x + pts : x));
  return { ...s, cantes, sung: [...s.sung, what], event: { kind: 'sing', seat, suit: what, points: pts }, rev: s.rev + 1 };
}

/** Cambiar el 7 del triunfo por la carta de muestra. */
export const canSwap = (s: TState, seat: number) => s.phase === 'play' && s.trick.length < s.n && s.turn === seat && s.trumpCard !== null && s.deck.length > 0 && s.hands[seat].includes(s.trump * 10 + SEVEN) && idx(s.trumpCard) !== SEVEN;

export function swap(s: TState, seat: number): Result {
  if (!canSwap(s, seat)) return 'Ahora no se puede cambiar el siete.';
  const seven = s.trump * 10 + SEVEN;
  const got = s.trumpCard!;
  const hands = s.hands.map((h, i) => (i === seat ? sortHand(s.trump)([...h.filter((c) => c !== seven), got]) : h));
  return { ...s, hands, trumpCard: seven, event: { kind: 'swap', seat, card: got }, rev: s.rev + 1 };
}

export function play(s: TState, seat: number, c: Card): Result {
  if (s.phase !== 'play') return 'La mano ha terminado.';
  if (s.trick.length >= s.n) return 'La baza está completa: hay que recogerla.';
  if (s.turn !== seat) return 'No es tu turno.';
  if (!s.hands[seat].includes(c)) return 'Esa carta no la tienes.';
  if (!legal(s, seat).includes(c)) return strict(s) ? 'Hay que asistir al palo y ganar si se puede; si no, fallar con triunfo.' : 'Esa carta no vale.';
  const hands = s.hands.map((h, i) => (i === seat ? h.filter((x) => x !== c) : h));
  const trick = [...s.trick, { seat, card: c }];
  const next: TState = { ...s, hands, trick, canSing: null, event: null, rev: s.rev + 1 };
  if (trick.length < s.n) return { ...next, turn: (seat + 1) % s.n };
  return { ...next, turn: trickWinner(trick, s.trump) };
}

/** Recoger la baza completa: la tele la deja ver un momento antes de llamar a esto. */
export function collect(s: TState): Result {
  if (s.phase !== 'play' || s.trick.length !== s.n) return 'La baza no está completa o la mano ha terminado.';
  const winner = trickWinner(s.trick, s.trump);
  const t = teamOf(s, winner);
  const won = s.won.map((w, i) => (i === t ? [...w, ...s.trick.map((p) => p.card)] : w));
  // Se roba: primero quien gana la baza; la muestra del triunfo es la última.
  let deck = [...s.deck];
  let trumpCard = s.trumpCard;
  const hands = s.hands.map((h) => [...h]);
  if (deck.length || trumpCard !== null)
    for (let i = 0; i < s.n; i++) {
      const p = (winner + i) % s.n;
      if (deck.length) hands[p].push(deck.shift()!);
      else if (trumpCard !== null) {
        hands[p].push(trumpCard);
        trumpCard = null;
      }
    }
  const next: TState = { ...s, hands: hands.map(sortHand(s.trump)), deck, trumpCard, won, trick: [], turn: winner, lastTrick: { plays: s.trick, winner }, canSing: s.mode === 'tute' ? winner : null, event: null, rev: s.rev + 1 };
  if (next.hands.every((h) => h.length === 0)) return finishRound(next, score(next, null, t));
  return next;
}

function score(s: TState, tute: number | null, lastTeam: number | null = null): RoundEnd {
  const T = teams(s);
  const cards = s.won.map((w) => w.reduce((a, c) => a + points(c), 0));
  const last = Array(T).fill(0);
  if (s.mode === 'tute' && lastTeam !== null) last[lastTeam] = 10;
  const total = cards.map((x, i) => x + s.cantes[i] + last[i]);
  let winner: number | null = tute;
  if (tute === null) {
    const top = Math.max(...total);
    const tops = total.map((x, i) => (x === top ? i : -1)).filter((i) => i >= 0);
    winner = tops.length === 1 ? tops[0] : null;
  }
  return { cards, cantes: [...s.cantes], last, total, winner, tute };
}

function finishRound(s: TState, end: RoundEnd): TState {
  const wins = s.wins.map((w, i) => (i === end.winner ? w + 1 : w));
  const over = wins.some((w) => w >= s.target);
  return { ...s, wins, end, trick: [], phase: over ? 'over' : 'round', canSing: null, rev: s.rev + 1 };
}

export function nextRound(s: TState): Result {
  if (s.phase !== 'round') return 'La mano no ha terminado.';
  return deal({ ...s, round: s.round + 1, dealer: (s.dealer + 1) % s.n });
}

export function matchWinner(s: TState): number | null {
  const top = Math.max(...s.wins);
  return s.wins.filter((w) => w === top).length === 1 ? s.wins.indexOf(top) : null;
}

// ---------- Máquina (reglas fijas) ----------

export function machineMove(s: TState, seat: number, level: Level, r: () => number): { swap?: boolean; sing?: number | 'tute'; card?: Card } {
  const can = singable(s, seat);
  if (can.tute) return { sing: 'tute' };
  if (can.suits.length) return { sing: can.suits.includes(s.trump) ? s.trump : can.suits[0] };
  if (canSwap(s, seat)) return { swap: true };
  const options = legal(s, seat);
  if (level === 'paseo' && r() < 0.5) return { card: options[Math.floor(r() * options.length)] };
  const isTrump = (c: Card) => suitOf(c) === s.trump;
  // Lo que vale menos para quedarse: sin puntos, no triunfo, y flojo.
  const cheap = (a: Card, b: Card) => points(a) + (isTrump(a) ? 15 : 0) + strength(a) * 0.1 - (points(b) + (isTrump(b) ? 15 : 0) + strength(b) * 0.1);
  // No soltar rey ni caballo que aún pueden cantarse.
  const keep = (c: Card) => s.mode === 'tute' && (idx(c) === KING || idx(c) === KNIGHT) && !s.sung.includes(suitOf(c)) ? 6 : 0;
  const byCheap = [...options].sort((a, b) => cheap(a, b) + keep(a) - keep(b));
  if (!s.trick.length) return { card: byCheap[0] };
  const bestSeat = trickWinner(s.trick, s.trump);
  const best = s.trick.find((p) => p.seat === bestSeat)!.card;
  const onTable = s.trick.reduce((a, p) => a + points(p.card), 0);
  const partnerWins = s.n === 4 && teamOf(s, bestSeat) === teamOf(s, seat);
  const lastToPlay = s.trick.length === s.n - 1;
  if (partnerWins && (lastToPlay || level === 'maestro')) {
    // Cargar puntos al compañero con lo que no sea triunfo.
    const load = options.filter((c) => !isTrump(c)).sort((a, b) => points(b) - points(a));
    if (load.length && points(load[0]) > 0 && (lastToPlay || points(load[0]) <= 4)) return { card: load[0] };
    return { card: byCheap[0] };
  }
  const winners = options.filter((c) => beats(c, best, s.trump)).sort((a, b) => cheap(a, b));
  if (winners.length) {
    const w = winners[0];
    const worth = onTable + points(w);
    // Ganar barato siempre; gastar triunfo solo si hay puntos en juego.
    if (!isTrump(w) || worth >= (level === 'maestro' ? 4 : 10) || (lastToPlay && worth > 0)) return { card: w };
  }
  return { card: byCheap[0] };
}
