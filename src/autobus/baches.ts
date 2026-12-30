/**
 * Baches: se esquivan, se pasan entre las ruedas o se cogen despacio. Deprisa, el autobús bota, y con él
 * las maletas y los de dentro. Sin DOM: se prueba en `tests/autobus.test.ts`.
 */
import type { Autobus } from './fisica';

export interface Bache {
  s: number;
  /** Del centro de la carretera, a la derecha. */
  x: number;
  /** Radio. */
  r: number;
}

/** Filas de una zona, y metros entre ellas. */
const FILAS = 6;
const ENTRE = 7.5;
/** Del centro del autobús al eje de delante, y a cada rueda. */
const EJE = 3.1;
const RUEDA = 0.95;
const GOMA = 0.12;
/** Más despacio que esto, ni se nota; y desde cuánto se nota del todo (m/s). */
export const SUAVE = 7;
const FUERTE = 23;

/** Una zona de baches desde el metro `s`: por el carril de la derecha, unos a un lado y otros al otro. */
export function socavones(s: number, r: () => number): Bache[] {
  const l: Bache[] = [];
  let lado = r() < 0.5 ? -1 : 1;
  for (let j = 0; j < FILAS; j++) {
    l.push({ s: s + j * ENTRE + r() * 2, x: 2.2 + lado * (0.95 + r() * 0.35), r: 0.5 + r() * 0.25 });
    if (r() < 0.45) l.push({ s: s + j * ENTRE + r() * 2, x: -1.2 - r() * 2.2, r: 0.4 + r() * 0.3 });
    if (r() < 0.75) lado = -lado;
  }
  return l;
}

/** Fuerza del bache que pisan las ruedas de delante al pasar del metro `antes` a donde está ahora: de 0 a 1. */
export function pisa(baches: readonly Bache[], antes: number, b: Autobus): number {
  if (b.v < SUAVE) return 0;
  let f = 0;
  for (const c of baches) {
    if (c.s <= antes + EJE || c.s > b.s + EJE) continue;
    if ([-RUEDA, RUEDA].some((q) => Math.abs(b.x + q - c.x) < c.r + GOMA)) f = Math.max(f, Math.min(1, 0.25 + (0.75 * (b.v - SUAVE)) / (FUERTE - SUAVE)) * (0.7 + 0.5 * (c.r - 0.4)));
  }
  return f;
}
