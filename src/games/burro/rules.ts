/**
 * El Burro, con baraja española. Con N jugadores se usan N grupos de cuatro cartas iguales (cuatro
 * reyes, cuatro sotas…) y cada uno recibe cuatro. A la vez, todos eligen una carta y, cuando lo han
 * hecho todos, cada uno se la pasa al de su derecha. Quien reúne cuatro iguales pulsa «¡Burro!» y
 * los demás tienen que pulsarlo cuanto antes: el último se lleva una letra de B-U-R-R-O. Pulsar sin
 * tener cuatro iguales también cuesta una letra. Quien completa la palabra es el burro.
 *
 * El orden de los toques lo decide la cola de la tele (quien llega antes a la tele), no el reloj.
 */
import type { Card } from '../../cards/baraja';
import { Rng } from '../../core/rng';

export const WORD = 'BURRO';

export interface BState {
  n: number;
  /** Rangos en juego (índice 0..9 de la baraja), uno por jugador. */
  ranks: number[];
  hands: Card[][];
  /** Carta que cada uno ha elegido para pasar en este pase (null: aún no ha elegido). */
  pick: (Card | null)[];
  /** Pases hechos en esta mano. */
  passes: number;
  letters: number[];
  /** Letras que completan la palabra (5: B-U-R-R-O). */
  goal: number;
  phase: 'pass' | 'burro' | 'hand' | 'over';
  /** Orden en que han pulsado «¡Burro!» en esta mano: el primero tenía cuatro iguales. */
  calls: number[];
  /** Quién se ha llevado la última letra, y si fue por llegar el último o por pulsar sin tenerlas. */
  lost: { seat: number; why: 'ultimo' | 'falso'; at?: number } | null;
  /** «¡Burro!» pulsados sin tener cuatro iguales, por asiento, en toda la partida. */
  falses: number[];
  /** Manos ganadas (cantar el primero), por asiento. */
  firsts: number[];
  round: number;
  seed: number;
  rev: number;
}

export const rankKey = (c: Card): number => c % 10;
export const hasFour = (cards: Card[]): boolean => cards.length === 4 && cards.every((c) => rankKey(c) === rankKey(cards[0]));
export const lettersText = (k: number): string => WORD.slice(0, k);

function deal(s: BState): BState {
  const rng = new Rng(s.seed);
  const ranks = rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, s.n).sort((a, b) => b - a);
  let hands: Card[][] = [];
  // Nadie empieza con cuatro iguales.
  for (let tries = 0; tries < 50; tries++) {
    const deck = rng.shuffle(ranks.flatMap((r) => [r, 10 + r, 20 + r, 30 + r]));
    hands = Array.from({ length: s.n }, (_, i) => deck.slice(i * 4, i * 4 + 4));
    if (!hands.some(hasFour)) break;
  }
  return { ...s, ranks, hands, pick: Array(s.n).fill(null), passes: 0, calls: [], phase: 'pass', seed: rng.seed, rev: s.rev + 1 };
}

export function create(n: number, opts: { start?: number }, seed: number): BState {
  const start = Math.max(0, Math.min(WORD.length - 1, opts.start ?? 0));
  return deal({ n, ranks: [], hands: [], pick: [], passes: 0, letters: Array(n).fill(start), goal: WORD.length, phase: 'pass', calls: [], lost: null, falses: Array(n).fill(0), firsts: Array(n).fill(0), round: 1, seed, rev: 0 });
}

/** A quién pasa cada uno: al de su derecha. */
export const rightOf = (s: BState, i: number): number => (i + 1) % s.n;
export const leftOf = (s: BState, i: number): number => (i + s.n - 1) % s.n;
export const picked = (s: BState): number => s.pick.filter((c) => c !== null).length;

/** Elige la carta que pasa. Cuando han elegido todos, se pasan a la vez. */
export function choose(s: BState, seat: number, c: Card): BState | string {
  if (s.phase === 'burro') return '¡Ya han cantado Burro! Pulsa el botón.';
  if (s.phase !== 'pass') return 'La mano ha terminado: mira la tele.';
  if (!s.hands[seat]?.includes(c)) return 'Esa carta no la tienes.';
  if (s.pick[seat] !== null) return 'Ya has pasado: espera a los demás.';
  const pick = [...s.pick];
  pick[seat] = c;
  const next = { ...s, pick, rev: s.rev + 1 };
  return pick.every((p) => p !== null) ? exchange(next) : next;
}

function exchange(s: BState): BState {
  const hands = s.hands.map((h, i) => [...h.filter((c) => c !== s.pick[i]), s.pick[leftOf(s, i)]!]);
  return { ...s, hands, pick: Array(s.n).fill(null), passes: s.passes + 1 };
}

export type CallKind = 'primero' | 'sigue' | 'falso' | 'ultimo';

/**
 * Alguien pulsa «¡Burro!». Devuelve el estado y qué ha pasado: el primero con cuatro iguales, uno
 * que le sigue, uno que lo pulsa sin tenerlas (se lleva una letra) o el que completa la mano
 * dejando a otro el último.
 */
export function call(s: BState, seat: number): { s: BState; kind: CallKind } | string {
  if (seat < 0 || seat >= s.n) return 'Ese asiento no juega.';
  if (s.phase === 'pass') {
    if (hasFour(s.hands[seat])) return { s: { ...s, phase: 'burro', calls: [seat], firsts: s.firsts.map((f, i) => (i === seat ? f + 1 : f)), rev: s.rev + 1 }, kind: 'primero' };
    return { s: addLetter({ ...s, falses: s.falses.map((f, i) => (i === seat ? f + 1 : f)) }, seat, 'falso', 'pass'), kind: 'falso' };
  }
  if (s.phase !== 'burro') return 'La mano ha terminado: mira la tele.';
  if (s.calls.includes(seat)) return 'Ya lo has pulsado.';
  const calls = [...s.calls, seat];
  if (calls.length < s.n - 1) return { s: { ...s, calls, rev: s.rev + 1 }, kind: 'sigue' };
  const last = Array.from({ length: s.n }, (_, i) => i).find((i) => !calls.includes(i))!;
  return { s: addLetter({ ...s, calls }, last, 'ultimo', 'hand'), kind: 'ultimo' };
}

function addLetter(s: BState, seat: number, why: 'ultimo' | 'falso', after: 'pass' | 'hand'): BState {
  const letters = s.letters.map((l, i) => (i === seat ? l + 1 : l));
  const phase = letters[seat] >= s.goal ? 'over' : after;
  return { ...s, letters, lost: { seat, why, at: s.passes }, phase, rev: s.rev + 1 };
}

export function nextHand(s: BState): BState | string {
  if (s.phase !== 'hand') return 'La mano aún no ha terminado.';
  return deal({ ...s, round: s.round + 1 });
}

/** El burro: quien ha completado la palabra (o -1). */
export const burroOf = (s: BState): number => s.letters.findIndex((l) => l >= s.goal);

/** Quienes tienen menos letras. */
export function winners(s: BState): number[] {
  const best = Math.min(...s.letters);
  return s.letters.flatMap((l, i) => (l === best ? [i] : []));
}

/**
 * La carta que pasa la máquina: una del rango del que tiene menos, y entre esos, el que menos
 * se ha visto llegar (simple: al azar). Se queda con el rango del que tiene más.
 */
export function machinePick(s: BState, seat: number, rnd: () => number): Card {
  const hand = s.hands[seat];
  const count = (r: number) => hand.filter((c) => rankKey(c) === r).length;
  const keep = Math.max(...hand.map((c) => count(rankKey(c))));
  // Con dos parejas, se queda con una al azar.
  const keepRanks = [...new Set(hand.map(rankKey))].filter((r) => count(r) === keep);
  const kept = keepRanks[Math.floor(rnd() * keepRanks.length)];
  const give = hand.filter((c) => rankKey(c) !== kept);
  const fewest = Math.min(...give.map((c) => count(rankKey(c))));
  const pool = give.filter((c) => count(rankKey(c)) === fewest);
  return pool[Math.floor(rnd() * pool.length)];
}
