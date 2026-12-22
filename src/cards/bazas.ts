/**
 * Lo común de los juegos de bazas con la baraja española de 40 (Tute, Brisca y La Pocha).
 *
 * Orden de fuerza dentro del palo: as, tres, rey, caballo, sota, 7, 6, 5, 4, 2. Gana la baza la carta
 * más alta del triunfo o, si no hay triunfo, la más alta del palo que salió.
 */
import { suitOf, type Card } from './baraja';

/** Índice de la carta dentro del palo: 0 as, 1 dos, 2 tres, …, 6 siete, 7 sota, 8 caballo, 9 rey. */
export const idx = (c: Card) => c % 10;
const STRENGTH = [9, 0, 8, 1, 2, 3, 4, 5, 6, 7];
export const strength = (c: Card) => STRENGTH[idx(c)];

export interface Play {
  seat: number;
  card: Card;
}

/** ¿Gana `a` a `b`, dado el triunfo? (b va primero.) */
export function beats(a: Card, b: Card, trump: number): boolean {
  if (suitOf(a) === suitOf(b)) return strength(a) > strength(b);
  return suitOf(a) === trump;
}

export function trickWinner(plays: Play[], trump: number): number {
  let best = plays[0];
  for (const p of plays.slice(1)) if (beats(p.card, best.card, trump)) best = p;
  return best.seat;
}

/** Mano ordenada por palos (el triunfo al final) y de menor a mayor. */
export const sortHand = (trump: number) => (h: Card[]) =>
  [...h].sort((a, b) => {
    const sa = suitOf(a) === trump ? 9 : suitOf(a);
    const sb = suitOf(b) === trump ? 9 : suitOf(b);
    return sa - sb || strength(a) - strength(b);
  });

/**
 * Cartas que se pueden echar sobre una baza. Siempre hay que asistir al palo que salió. Con
 * `mount` (montar), además hay que ganar si se puede, y sin el palo, fallar con triunfo (y ganar al
 * triunfo que haya, si se puede).
 */
export function followLegal(hand: Card[], trick: Play[], trump: number, mount: boolean): Card[] {
  if (!trick.length) return hand;
  const lead = suitOf(trick[0].card);
  const bestSeat = trickWinner(trick, trump);
  const best = trick.find((p) => p.seat === bestSeat)!.card;
  const follow = hand.filter((c) => suitOf(c) === lead);
  if (follow.length) {
    if (!mount) return follow;
    const over = follow.filter((c) => beats(c, best, trump));
    return over.length ? over : follow;
  }
  if (!mount) return hand;
  const trumps = hand.filter((c) => suitOf(c) === trump);
  if (trumps.length) {
    const over = trumps.filter((c) => beats(c, best, trump));
    if (over.length) return over;
    if (suitOf(best) !== trump) return trumps;
  }
  return hand;
}
