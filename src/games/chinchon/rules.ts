/**
 * Chinchón con baraja española de 40 (y dos comodines si se pacta). Siete cartas cada uno. En cada
 * turno se roba (del mazo o la de arriba del descarte) y se tira una. Se juntan tríos o cuartetos
 * del mismo número y escaleras de tres o más del mismo palo. Se puede cerrar al tirar si lo que queda
 * suelto suma 5 o menos. Al cerrar, cada uno suma lo suelto (quien cierra sin nada suelto resta 10).
 * Quien pasa del límite queda fuera (con reenganche, puede volver una vez). Siete en escalera del
 * mismo palo es chinchón y gana la partida.
 *
 * La mejor manera de juntar las cartas la calcula la tele: nadie tiene que ordenar la mano.
 */
import { rankOf, shuffled, suitOf, type Card } from '../../cards/baraja';

export const JOKERS: Card[] = [40, 41];
export const isJoker = (c: Card) => c >= 40;
const pos = (c: Card) => c % 10;
/** Puntos de una carta suelta: su número (sota 10, caballo 11, rey 12); el comodín, 25. */
export const points = (c: Card) => (isJoker(c) ? 25 : rankOf(c));
export const CLOSE_MAX = 5;

export interface Melded {
  melds: Card[][];
  loose: Card[];
  points: number;
}

/** La mejor manera de juntar una mano: la que deja menos puntos sueltos. */
const arranged = new Map<string, Melded>();
export function arrange(hand: Card[]): Melded {
  const key = [...hand].sort((a, b) => a - b).join(',');
  const hit = arranged.get(key);
  if (hit) return hit;
  const r = arrangeNow(hand);
  if (arranged.size > 4000) arranged.clear();
  arranged.set(key, r);
  return r;
}

function arrangeNow(hand: Card[]): Melded {
  const cards = hand.filter((c) => !isJoker(c)).sort((a, b) => a - b);
  const jokers = hand.filter(isJoker);
  const memo = new Map<string, Melded>();
  const rec = (rest: Card[], j: number): Melded => {
    const key = `${rest.join(',')}|${j}`;
    const hit = memo.get(key);
    if (hit) return hit;
    let best: Melded;
    if (!rest.length) best = { melds: [], loose: jokers.slice(0, j), points: j * 25 };
    else {
      const [c, ...tail] = rest;
      const sub = rec(tail, j);
      best = { melds: sub.melds, loose: [c, ...sub.loose], points: sub.points + points(c) };
      for (const m of candidates(c, rest, j)) {
        const left = rest.filter((x) => !m.cards.includes(x));
        const r = rec(left, j - m.jokers);
        if (r.points < best.points) best = { melds: [[...m.cards, ...jokers.slice(jokers.length - j, jokers.length - j + m.jokers)], ...r.melds], loose: r.loose, points: r.points };
      }
    }
    memo.set(key, best);
    return best;
  };
  const r = rec(cards, jokers.length);
  // Comodines que sobran: se arriman a cualquier jugada que ya haya (siempre cabe uno más).
  if (r.melds.length && r.loose.some(isJoker)) {
    const extra = r.loose.filter(isJoker);
    const melds = r.melds.map((m, i) => (i === 0 ? [...m, ...extra] : m));
    const loose = r.loose.filter((c) => !isJoker(c));
    return { melds, loose, points: loose.reduce((a, c) => a + points(c), 0) };
  }
  return r;
}

/** Jugadas que contienen la carta `c`, con las cartas de `rest` y hasta `j` comodines. */
function candidates(c: Card, rest: Card[], j: number): { cards: Card[]; jokers: number }[] {
  const out: { cards: Card[]; jokers: number }[] = [];
  // Tríos y cuartetos del mismo número.
  const same = rest.filter((x) => pos(x) === pos(c) && x !== c);
  const subsets = (arr: Card[]): Card[][] => arr.reduce<Card[][]>((acc, x) => [...acc, ...acc.map((s) => [...s, x])], [[]]);
  for (const s of subsets(same)) {
    const m = [c, ...s];
    for (let k = 0; k <= j; k++) if (m.length + k >= 3 && m.length + k <= 4) out.push({ cards: m, jokers: k });
  }
  // Escaleras del mismo palo (as, 2 … 7, sota, caballo, rey), con huecos tapados por comodines.
  const suit = suitOf(c);
  const p = pos(c);
  for (let a = Math.max(0, p - 9); a <= p; a++)
    for (let b = Math.max(p, a + 2); b <= 9; b++) {
      const cards: Card[] = [];
      let miss = 0;
      for (let q = a; q <= b; q++) {
        const x = suit * 10 + q;
        if (rest.includes(x)) cards.push(x);
        else miss++;
      }
      if (miss <= j) out.push({ cards, jokers: miss });
    }
  return out;
}

/** Siete cartas en escalera del mismo palo, sin comodines. */
export function isChinchon(hand: Card[]): boolean {
  if (hand.length !== 7 || hand.some(isJoker)) return false;
  const s = suitOf(hand[0]);
  if (hand.some((c) => suitOf(c) !== s)) return false;
  const ps = hand.map(pos).sort((a, b) => a - b);
  return ps.every((x, i) => i === 0 || x === ps[i - 1] + 1);
}

export interface RoundEnd {
  closer: number;
  chinchon: boolean;
  /** Cómo quedó cada mano (null si estaba fuera). */
  hands: (Melded | null)[];
  gained: number[];
  outNow: number[];
  back: number[];
}

export interface HState {
  n: number;
  hands: Card[][];
  deck: Card[];
  discard: Card[];
  turn: number;
  phase: 'draw' | 'discard' | 'round' | 'over';
  scores: number[];
  out: boolean[];
  rejoined: boolean[];
  limit: number;
  jokers: boolean;
  reenganche: boolean;
  round: number;
  /** Robos en esta ronda (para que la máquina no alargue sin fin). */
  turns: number;
  dealer: number;
  /** Lo último que pasó, para contarlo en la tele: qué robó (si fue del descarte) y qué tiró. */
  last: { seat: number; from: 'mazo' | 'descarte' | null; took: Card | null; threw: Card | null } | null;
  end: RoundEnd | null;
  winner: number | null;
  seed: number;
  rev: number;
}

export type Result = HState | string;

export function create(n: number, limit: number, jokers: boolean, reenganche: boolean, seed: number): HState {
  const s: HState = { n, hands: [], deck: [], discard: [], turn: 0, phase: 'draw', scores: Array(n).fill(0), out: Array(n).fill(false), rejoined: Array(n).fill(false), limit, jokers, reenganche, round: 1, turns: 0, dealer: n - 1, last: null, end: null, winner: null, seed, rev: 0 };
  return deal(s);
}

const nextAlive = (s: HState, from: number) => {
  for (let k = 1; k <= s.n; k++) {
    const i = (from + k) % s.n;
    if (!s.out[i]) return i;
  }
  return from;
};

function deal(s: HState): HState {
  let deck = shuffled(s.seed * 13 + s.round * 7907);
  if (s.jokers) {
    const at = (s.seed + s.round * 3) % 30;
    deck.splice(at, 0, ...JOKERS);
  }
  const hands: Card[][] = Array.from({ length: s.n }, () => []);
  const first = nextAlive(s, s.dealer);
  for (let k = 0; k < 7; k++)
    for (let i = 0; i < s.n; i++) {
      const seat = (first + i) % s.n;
      if (!s.out[seat]) hands[seat].push(deck.shift()!);
    }
  const discard = [deck.shift()!];
  deck = [...deck];
  return { ...s, hands, deck, discard, turn: first, turns: 0, phase: 'draw', last: null, end: null, rev: s.rev + 1 };
}

export function draw(s: HState, seat: number, from: 'mazo' | 'descarte'): Result {
  if (s.phase !== 'draw') return 'Ahora toca tirar una carta.';
  if (seat !== s.turn) return 'No es tu turno.';
  let deck = [...s.deck];
  let discard = [...s.discard];
  let c: Card;
  if (from === 'descarte') {
    if (!discard.length) return 'No hay carta en el descarte.';
    c = discard.pop()!;
  } else {
    if (!deck.length) {
      // Se acabó el mazo: se baraja el descarte menos la de arriba.
      const top = discard.pop()!;
      deck = shuffled(s.seed + s.rev).map((i) => discard[i % discard.length]).filter((x, i, a) => a.indexOf(x) === i);
      for (const x of discard) if (!deck.includes(x)) deck.push(x);
      discard = [top];
    }
    c = deck.shift()!;
  }
  const hands = s.hands.map((h, i) => (i === seat ? [...h, c] : h));
  return { ...s, hands, deck, discard, phase: 'discard', turns: s.turns + 1, last: { seat, from, took: from === 'descarte' ? c : null, threw: null }, rev: s.rev + 1 };
}

/** Lo que quedaría suelto al tirar `c` (para saber si se puede cerrar). */
export function looseAfter(hand: Card[], c: Card): number {
  return arrange(hand.filter((x) => x !== c)).points;
}

export function canClose(hand: Card[], c: Card): boolean {
  const rest = hand.filter((x) => x !== c);
  return isChinchon(rest) || arrange(rest).points <= CLOSE_MAX;
}

export function discard(s: HState, seat: number, c: Card, close: boolean): Result {
  if (s.phase !== 'discard') return 'Primero hay que robar.';
  if (seat !== s.turn) return 'No es tu turno.';
  if (!s.hands[seat].includes(c)) return 'Esa carta no está en tu mano.';
  if (close && !canClose(s.hands[seat], c)) return `Para cerrar, lo suelto tiene que sumar ${CLOSE_MAX} o menos.`;
  const hands = s.hands.map((h, i) => (i === seat ? h.filter((x) => x !== c) : h));
  const next: HState = { ...s, hands, discard: [...s.discard, c], last: { ...(s.last ?? { seat, from: null, took: null }), seat, threw: c }, rev: s.rev + 1 };
  if (!close) return { ...next, turn: nextAlive(s, seat), phase: 'draw' };
  return closeRound(next, seat);
}

function closeRound(s: HState, closer: number): HState {
  const chinchon = isChinchon(s.hands[closer]);
  const hands = s.hands.map((h, i) => (s.out[i] ? null : arrange(h)));
  const gained = hands.map((m, i) => (m === null ? 0 : i === closer ? (m.points === 0 ? -10 : m.points) : m.points));
  if (chinchon) return { ...s, phase: 'over', winner: closer, end: { closer, chinchon, hands, gained: gained.map(() => 0), outNow: [], back: [] } };
  const scores = s.scores.map((x, i) => x + gained[i]);
  const out = [...s.out];
  const rejoined = [...s.rejoined];
  const outNow: number[] = [];
  const back: number[] = [];
  for (let i = 0; i < s.n; i++) if (!out[i] && scores[i] > s.limit) {
    out[i] = true;
    outNow.push(i);
  }
  const alive = () => out.map((o, i) => (o ? -1 : i)).filter((i) => i >= 0);
  if (s.reenganche && alive().length >= 2)
    for (const i of outNow)
      if (!rejoined[i]) {
        // Reenganche: vuelve con los puntos del que va peor de los que siguen.
        scores[i] = Math.max(...alive().map((k) => scores[k]));
        out[i] = false;
        rejoined[i] = true;
        back.push(i);
      }
  const left = alive();
  const end: RoundEnd = { closer, chinchon, hands, gained, outNow: outNow.filter((i) => !back.includes(i)), back };
  if (left.length <= 1) return { ...s, scores, out, rejoined, phase: 'over', winner: left[0] ?? scores.indexOf(Math.min(...scores)), end };
  return { ...s, scores, out, rejoined, phase: 'round', end };
}

export function nextRound(s: HState): Result {
  if (s.phase !== 'round') return 'La ronda no ha terminado.';
  return deal({ ...s, round: s.round + 1, dealer: nextAlive(s, s.dealer) });
}

// ---------- Máquina (reglas fijas, sin IA) ----------

export type Level = 'paseo' | 'tertulia' | 'maestro';

export function machineDraw(s: HState, level: Level): 'mazo' | 'descarte' {
  const hand = s.hands[s.turn];
  const top = s.discard[s.discard.length - 1];
  if (top === undefined) return 'mazo';
  if (isJoker(top)) return 'descarte';
  const now = arrange(hand).points;
  // ¿Con la del descarte (y tirando la peor) quedaría claramente mejor?
  const withTop = [...hand, top];
  const after = Math.min(...withTop.filter((c) => c !== top).map((c) => looseAfter(withTop, c)));
  const gain = level === 'paseo' ? 8 : level === 'tertulia' ? 4 : 2;
  return now - after >= gain ? 'descarte' : 'mazo';
}

export function machineDiscard(s: HState, level: Level, rnd: () => number): { card: Card; close: boolean } {
  const hand = s.hands[s.turn];
  const tookTop = s.last?.from === 'descarte' ? s.last.took : null;
  let best: { card: Card; loose: number } | null = null;
  for (const c of hand) {
    if (c === tookTop && hand.length > 1) continue; // no se tira la que se acaba de coger
    if (isJoker(c)) continue;
    const l = looseAfter(hand, c) + (level === 'paseo' ? rnd() * 6 : 0) - points(c) * 0.01;
    if (!best || l < best.loose) best = { card: c, loose: l };
  }
  let card = best?.card ?? hand[0];
  // Si la ronda se alarga, se suelta a veces la carta suelta más alta aunque no sea la peor:
  // así la mano cambia y no se queda todo el mundo tirando lo que roba.
  if (s.turns > 4 * s.n && rnd() < 0.5) {
    const drawn = hand[hand.length - 1]; // la que se acaba de robar va siempre al final
    const loose = arrange(hand).loose.filter((c) => !isJoker(c) && c !== tookTop && c !== drawn);
    if (loose.length) card = loose.reduce((a, c) => (points(c) > points(a) ? c : a));
  }
  const can = canClose(hand, card);
  const left = looseAfter(hand, card);
  // Cuándo cierra: el nivel alto cierra en cuanto puede; el bajo espera a no tener nada suelto.
  // Quien puede cierra; en el nivel de paseo, solo si casi no le queda nada suelto.
  const close = can && (level === 'paseo' ? left <= 2 || s.turns > 8 * s.n : true);
  return { card, close };
}
