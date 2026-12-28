/** Una jugada de damas españolas: hay que encontrar la captura que más fichas se lleva. */
import { create, DEFAULT_VARIANTS, legalMoves, type DMove, type DState } from '../../damas/rules';
import type { Mecanica } from '../tipos';
import { bot, num } from './util';

export interface DDamas {
  /** Ocho filas. `b`, peón claro; `B`, dama clara; `n`, peón oscuro; `N`, dama oscura. */
  tablero: string[];
}
export interface SDamas {
  sel: number;
  /** Saltos ya dados. */
  k: number;
}
const PIEZA: Record<string, number> = { b: 1, B: 2, n: -1, N: -2 };
const estado = (d: DDamas, captura: 'maxima' | 'libre' = 'maxima'): DState => ({ ...create({ ...DEFAULT_VARIANTS, captura }), board: d.tablero.flatMap((f) => [...f].map((c) => PIEZA[c] ?? 0)) });
const jugada = (d: DDamas): DMove => legalMoves(estado(d))[0];
/** El tablero tras los primeros `k` saltos: una dama larga se lleva la que haya entre medias. */
function tras(d: DDamas, k: number): number[] {
  const m = jugada(d);
  const b = [...estado(d).board];
  const pieza = b[m.from];
  b[m.from] = 0;
  m.caps.slice(0, k).forEach((c) => (b[c] = 0));
  b[k ? m.path[k - 1] : m.from] = pieza;
  return b;
}
export const damas: Mecanica<DDamas, SDamas> = {
  crea: () => ({ sel: -1, k: 0 }),
  toca(d, s, a) {
    const c = num(a);
    const m = jugada(d);
    const b = tras(d, s.k);
    if (!s.k && b[c] > 0) {
      if (c === m.from) return { s: { sel: c, k: 0 }, son: 'clic' };
      const come = Math.max(0, ...legalMoves(estado(d, 'libre')).filter((x) => x.from === c).map((x) => x.caps.length));
      return { s, mal: come ? `Esa come ${come}, pero hay otra que come más, y en damas eso es obligatorio.` : 'Esa no puede comer ninguna.' };
    }
    if (s.sel < 0) return { s, dice: 'Primero elige una de las claras.' };
    if (c !== m.path[s.k]) return { s, mal: 'Por ahí no se lleva más fichas.' };
    return { s: { sel: c, k: s.k + 1 }, son: 'toc' };
  },
  hecha: (d, s) => s.k === jugada(d).path.length,
  pinta(d, s) {
    const b = tras(d, s.k);
    const pieza = (p: number) => (p ? `<span class="av-pz ${p > 0 ? 'cl' : 'os'}${Math.abs(p) === 2 ? ' da' : ''}">${Math.abs(p) === 2 ? '♛' : ''}</span>` : '');
    return `<div class="av-tab">${b.map((p, i) => ((Math.floor(i / 8) + i) % 2 ? bot(`c:${i}`, pieza(p), `av-c${s.sel === i ? ' on' : ''}`, 'aria-label="Casilla"') : '<span class="av-c vacia"></span>')).join('')}</div>`;
  },
  solucion: (d) => [`c:${jugada(d).from}`, ...jugada(d).path.map((c) => `c:${c}`)],
  repasa(d) {
    const ms = legalMoves(estado(d));
    return [...(ms.length === 1 ? [] : [`damas con ${ms.length} jugadas obligadas`]), ...(ms[0]?.caps.length >= 3 ? [] : ['come menos de tres']), ...(d.tablero.length === 8 && d.tablero.every((f) => f.length === 8) ? [] : ['tablero mal'])];
  },
};
