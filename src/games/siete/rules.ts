/**
 * Siete y media con garbanzos, con baraja española de 40. Del as al siete valen lo que marcan y las
 * figuras (sota, caballo y rey) medio punto. Cada uno recibe una carta tapada, pone de 1 a 3
 * garbanzos y pide cartas descubiertas o se planta. Quien pasa de siete y media pierde. La banca
 * juega la última y gana los empates. Siete y media con dos cartas cobra doble.
 *
 * Los puntos se guardan en medios (siete y media = 15) para no usar decimales.
 */
import { shuffled, type Card } from '../../cards/baraja';

/** Siete y media, en medios puntos. */
export const TOP = 15;
/** La máquina lleva la banca (banca fija); si no, la banca es un asiento. */
export const MACHINE_BANK = -1;
export const MAX_BET = 3;

/** Valor de una carta en medios puntos: del as al siete, el doble de lo que marca; las figuras, 1. */
export const half = (c: Card): number => (c % 10 <= 6 ? (c % 10) * 2 + 2 : 1);
export const total = (cards: Card[]): number => cards.reduce((a, c) => a + half(c), 0);
/** «7 y media», «5», «media». */
export function pointsText(h: number): string {
  const whole = Math.floor(h / 2);
  if (h % 2 === 0) return String(whole);
  return whole ? `${whole} y media` : 'media';
}
export const isNatural = (cards: Card[]): boolean => cards.length === 2 && total(cards) === TOP;

export type Status = 'out' | 'wait' | 'play' | 'stand' | 'bust';

export interface SState {
  n: number;
  /** Garbanzos de cada asiento. */
  chips: number[];
  /** Asiento que lleva la banca, o MACHINE_BANK. */
  bank: number;
  /** La banca pasa a quien gana con siete y media de dos cartas. */
  rotate: boolean;
  hand: number;
  hands: number;
  deck: Card[];
  /** Cartas de cada asiento: la primera es la tapada. */
  cards: Card[][];
  /** Cartas de la banca de la máquina (la primera, tapada hasta su turno). */
  bankCards: Card[];
  bets: number[];
  status: Status[];
  /** Asiento que juega; MACHINE_BANK cuando juega la banca de la máquina. */
  turn: number;
  phase: 'play' | 'bank' | 'hand' | 'over';
  /** Lo ganado o perdido en la última mano por cada asiento. */
  delta: number[];
  /** Quién se ha llevado la banca en esta mano (si ha cambiado). */
  newBank: number | null;
  /** Cómo acabó la última mano: quién llevaba la banca, sus puntos (-1 si se pasó) y si todos se pasaron. */
  played: { bank: number; points: number; allBust: boolean } | null;
  last: { seat: number; what: 'bet' | 'draw' | 'stand' | 'bust' | 'top'; card?: Card; bet?: number } | null;
  seed: number;
  rev: number;
}

export type Result = SState | string;

export interface Options {
  chips: number;
  rotate: boolean;
  hands: number;
}

export function create(n: number, o: Options, seed: number): SState {
  const s: SState = {
    n,
    chips: Array(n).fill(o.chips),
    bank: o.rotate ? 0 : MACHINE_BANK,
    rotate: o.rotate,
    hand: 1,
    hands: o.hands,
    deck: [],
    cards: [],
    bankCards: [],
    bets: Array(n).fill(0),
    status: Array(n).fill('wait'),
    turn: 0,
    phase: 'play',
    delta: Array(n).fill(0),
    newBank: null,
    played: null,
    last: null,
    seed,
    rev: 0,
  };
  return deal(s);
}

/** Orden de juego de la mano: desde el de después de la banca, sin la banca ni quien no tiene garbanzos. */
export function order(s: SState): number[] {
  const start = s.bank === MACHINE_BANK ? 0 : s.bank + 1;
  const out: number[] = [];
  for (let k = 0; k < s.n; k++) {
    const i = (start + k) % s.n;
    if (i !== s.bank && s.chips[i] > 0) out.push(i);
  }
  return out;
}

function deal(s: SState): SState {
  const deck = shuffled(s.seed * 31 + s.hand * 7919);
  const cards: Card[][] = Array.from({ length: s.n }, () => []);
  const status: Status[] = s.chips.map((c, i) => (i === s.bank ? 'wait' : c > 0 ? 'wait' : 'out'));
  const ord = order(s);
  // Una carta tapada para cada uno y la última para la banca.
  for (const i of ord) cards[i].push(deck.pop()!);
  let bankCards: Card[] = [];
  if (s.bank === MACHINE_BANK) bankCards = [deck.pop()!];
  else cards[s.bank].push(deck.pop()!);
  const first = ord[0];
  if (first !== undefined) status[first] = 'play';
  return {
    ...s,
    deck,
    cards,
    bankCards,
    bets: Array(s.n).fill(0),
    status,
    turn: first ?? s.bank,
    phase: first === undefined ? 'bank' : 'play',
    delta: Array(s.n).fill(0),
    newBank: null,
    played: null,
    last: null,
    rev: s.rev + 1,
  };
}

/** Cartas de quien juega ahora (un asiento o la banca de la máquina). */
export function cardsOf(s: SState, who: number): Card[] {
  return who === MACHINE_BANK ? s.bankCards : s.cards[who];
}

/** ¿Le falta poner garbanzos a quien juega? (La banca no pone.) */
export function needsBet(s: SState, seat = s.turn): boolean {
  return s.phase === 'play' && seat === s.turn && seat !== s.bank && s.bets[seat] === 0;
}

export function maxBet(s: SState, seat: number): number {
  return Math.min(MAX_BET, s.chips[seat]);
}

export function bet(s: SState, seat: number, k: number): Result {
  if (s.phase !== 'play') return 'Ahora no se ponen garbanzos.';
  if (seat !== s.turn) return 'No es tu turno.';
  if (!needsBet(s, seat)) return 'Ya has puesto tus garbanzos.';
  if (!Number.isInteger(k) || k < 1 || k > maxBet(s, seat)) return `Puedes poner de 1 a ${maxBet(s, seat)} garbanzos.`;
  const bets = s.bets.map((b, i) => (i === seat ? k : b));
  return { ...s, bets, last: { seat, what: 'bet', bet: k }, rev: s.rev + 1 };
}

function canAct(s: SState, who: number): string | null {
  if (s.phase === 'play') {
    if (who !== s.turn) return 'No es tu turno.';
    if (needsBet(s, who)) return 'Antes, di cuántos garbanzos pones.';
    return null;
  }
  if (s.phase === 'bank') return who === s.turn ? null : 'Ahora juega la banca.';
  return 'La mano ha terminado.';
}

/** Pide otra carta (descubierta). Si se pasa, pierde; con siete y media justas, se planta solo. */
export function draw(s: SState, who: number): Result {
  const err = canAct(s, who);
  if (err) return err;
  const deck = [...s.deck];
  const c = deck.pop();
  if (c === undefined) return stand(s, who);
  const mine = [...cardsOf(s, who), c];
  const t = total(mine);
  const next: SState = who === MACHINE_BANK ? { ...s, deck, bankCards: mine } : { ...s, deck, cards: s.cards.map((x, i) => (i === who ? mine : x)) };
  if (t > TOP) return advance({ ...next, last: { seat: who, what: 'bust', card: c } }, who, 'bust');
  if (t === TOP) return advance({ ...next, last: { seat: who, what: 'top', card: c } }, who, 'stand');
  return { ...next, last: { seat: who, what: 'draw', card: c }, rev: s.rev + 1 };
}

export function stand(s: SState, who: number): Result {
  const err = canAct(s, who);
  if (err) return err;
  return advance({ ...s, last: { seat: who, what: 'stand' } }, who, 'stand');
}

function advance(s: SState, who: number, st: 'stand' | 'bust'): SState {
  if (s.phase === 'bank') return settle({ ...s, status: who === MACHINE_BANK ? s.status : s.status.map((x, i) => (i === who ? st : x)) });
  const status = s.status.map((x, i) => (i === who ? st : x));
  const ord = order(s);
  const nextSeat = ord.find((i) => status[i] === 'wait');
  if (nextSeat !== undefined) {
    status[nextSeat] = 'play';
    return { ...s, status, turn: nextSeat, rev: s.rev + 1 };
  }
  // Si todos se han pasado, la banca gana sin jugar.
  if (ord.every((i) => status[i] === 'bust')) return settle({ ...s, status });
  if (s.bank !== MACHINE_BANK) status[s.bank] = 'play';
  return { ...s, status, phase: 'bank', turn: s.bank, rev: s.rev + 1 };
}

/** Puntos de la banca, o -1 si se ha pasado. */
export function bankPoints(s: SState): number {
  const t = total(cardsOf(s, s.bank));
  return t > TOP ? -1 : t;
}

/** Cuánto gana (positivo) o pierde (negativo) cada jugador frente a la banca, antes de pagar. */
export function outcome(s: SState, i: number, bank: number): number {
  const b = s.bets[i];
  if (!b || s.status[i] === 'out') return 0;
  const t = total(s.cards[i]);
  if (t > TOP) return -b;
  if (bank < 0 || t > bank) return isNatural(s.cards[i]) ? 2 * b : b;
  return -b;
}

function settle(s: SState): SState {
  const ord = order(s);
  const allBust = ord.every((i) => s.status[i] === 'bust');
  const bank = allBust ? 0 : bankPoints(s);
  const delta: number[] = Array(s.n).fill(0);
  // Primero cobra la banca; luego paga en orden, mientras tenga (la de la máquina no se acaba).
  let purse = s.bank === MACHINE_BANK ? Infinity : s.chips[s.bank];
  for (const i of ord) {
    const o = outcome(s, i, bank);
    if (o < 0) {
      delta[i] = o;
      purse -= o;
    }
  }
  for (const i of ord) {
    const o = outcome(s, i, bank);
    if (o > 0) {
      const paid = Math.min(o, purse);
      delta[i] = paid;
      purse -= paid;
    }
  }
  if (s.bank !== MACHINE_BANK) delta[s.bank] = -delta.reduce((a, d) => a + d, 0);
  const chips = s.chips.map((c, i) => Math.max(0, c + delta[i]));
  let bankSeat = s.bank;
  let newBank: number | null = null;
  if (s.rotate) {
    const lucky = ord.find((i) => delta[i] > 0 && isNatural(s.cards[i]));
    if (lucky !== undefined) newBank = lucky;
    else if (chips[s.bank] <= 0) {
      for (let k = 1; k < s.n; k++) {
        const j = (s.bank + k) % s.n;
        if (chips[j] > 0) {
          newBank = j;
          break;
        }
      }
    }
    if (newBank !== null) bankSeat = newBank;
  }
  const alive = chips.filter((c) => c > 0).length;
  const over = s.hand >= s.hands || (s.rotate ? alive < 2 : alive === 0);
  return { ...s, chips, delta, bank: bankSeat, newBank, played: { bank: s.bank, points: allBust ? 0 : bank, allBust }, phase: over ? 'over' : 'hand', turn: -2, rev: s.rev + 1 };
}

export function nextHand(s: SState): Result {
  if (s.phase !== 'hand') return 'La mano no ha terminado.';
  return deal({ ...s, hand: s.hand + 1 });
}

/** Asientos con más garbanzos al final (puede haber empate). */
export function leaders(s: SState): number[] {
  const max = Math.max(...s.chips);
  return s.chips.map((c, i) => (c === max ? i : -1)).filter((i) => i >= 0);
}

// ---------- Máquina ----------

export type Level = 'paseo' | 'tertulia' | 'maestro';

/** Cartas que quien juega aún no ha visto: todas menos las suyas y las descubiertas de los demás. */
function unseen(s: SState, who: number): Card[] {
  const seen = new Set<Card>(cardsOf(s, who));
  s.cards.forEach((cs, i) => {
    if (i !== who) cs.slice(1).forEach((c) => seen.add(c));
  });
  if (who !== MACHINE_BANK) s.bankCards.slice(1).forEach((c) => seen.add(c));
  return Array.from({ length: 40 }, (_, c) => c).filter((c) => !seen.has(c));
}

/** Probabilidad de pasarse con la siguiente carta. */
export function bustRisk(s: SState, who: number): number {
  const t = total(cardsOf(s, who));
  const left = unseen(s, who);
  if (!left.length) return 1;
  return left.filter((c) => t + half(c) > TOP).length / left.length;
}

export function machineBet(s: SState, seat: number, level: Level, rnd: () => number): number {
  const m = maxBet(s, seat);
  if (level === 'paseo') return 1 + Math.floor(rnd() * m);
  if (level === 'tertulia') return Math.min(2, m);
  // Maestro: con un siete o una figura tapada (buenas para llegar a siete y media) arriesga más.
  const h = half(s.cards[seat][0]);
  return Math.min(m, h === 14 || h === 1 ? 3 : h >= 10 ? 1 : 2);
}

/** ¿Pide otra carta? Regla de plantarse según el riesgo, en tres niveles. */
export function machineDraws(s: SState, level: Level, rnd: () => number): boolean {
  const who = s.turn;
  const t = total(cardsOf(s, who));
  if (t >= TOP) return false;
  const risk = bustRisk(s, who);
  if (s.phase === 'bank') {
    // La banca ve lo descubierto de quien se ha plantado: si ya no puede perder con nadie, se planta.
    const rivals = order(s).filter((i) => s.status[i] === 'stand');
    const best = Math.max(0, ...rivals.map((i) => Math.min(TOP, total(s.cards[i].slice(1)) + 14)));
    if (t >= best) return false;
    if (level === 'paseo') return t < 11;
    if (level === 'tertulia') return t < 12;
    // Maestro: si algún rival enseña ya más que la banca, hay que arriesgar.
    const shown = Math.max(0, ...rivals.map((i) => total(s.cards[i].slice(1))));
    if (shown >= t) return true;
    return t < 11 || risk < 0.5;
  }
  if (level === 'paseo') return t < 10 || (t < 12 && rnd() < 0.3);
  if (level === 'tertulia') return t < 12;
  if (t <= 9) return true;
  if (t >= 14) return false;
  return risk < 0.4;
}
