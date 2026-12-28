/** La ficha del siete como visor: se apoya en el mapa y por sus siete agujeros se ve lo que hay debajo. */
import { signo } from '../letras';
import type { Mecanica } from '../tipos';
import { bot, dib, num } from './util';

export interface DVisor {
  /** El mapa en signos: una letra por casilla. */
  mapa: string[];
  /** Lo que tiene que verse por los siete agujeros. */
  signo: string;
}
export interface SVisor {
  /** Dónde está puesto el centro. */
  c: number;
}
/** Los agujeros del siete: las dos columnas de fuera y el del medio. */
export const AGUJEROS: readonly (readonly [number, number])[] = [[-1, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [1, 1]];
const ve = (d: DVisor, c: number): string[] | null => {
  const w = d.mapa[0].length;
  const [x, y] = [c % w, Math.floor(c / w)];
  if (x < 1 || y < 1 || x > w - 2 || y > d.mapa.length - 2) return null;
  return AGUJEROS.map(([dx, dy]) => d.mapa[y + dy][x + dx]);
};
const buenas = (d: DVisor) => Array.from({ length: d.mapa.length * d.mapa[0].length }, (_, i) => i).filter((i) => ve(d, i)?.every((l) => l === d.signo));
export const visor: Mecanica<DVisor, SVisor> = {
  crea: () => ({ c: -1 }),
  toca(d, s, a) {
    const c = num(a);
    const v = ve(d, c);
    if (!v) return { s, dice: 'Ahí la ficha se sale del mapa.' };
    const n = v.filter((l) => l === d.signo).length;
    if (n === 7) return { s: { c }, son: 'bolt' };
    return { s: { c }, son: 'clic', ...(n >= 4 ? { dice: `Se ven ${n} de los siete. Caliente.` } : { mal: n ? `Solo se ${n === 1 ? 've uno' : `ven ${n}`}. Frío.` : 'No se ve ninguno. Más frío que un domingo sin brasero.' }) };
  },
  hecha: (d, s) => buenas(d).includes(s.c),
  pinta(d, s) {
    const w = d.mapa[0].length;
    const [sx, sy] = [s.c % w, Math.floor(s.c / w)];
    const tapa = (i: number) => {
      if (s.c < 0) return '';
      const [dx, dy] = [(i % w) - sx, Math.floor(i / w) - sy];
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) return '';
      return AGUJEROS.some(([x, y]) => x === dx && y === dy) ? ' agu' : ' tapa';
    };
    return `<div class="av-visor" style="--n:${w}">${[...d.mapa.join('')].map((l, i) => bot(`c:${i}`, dib(signo(l)), `av-c${tapa(i)}`, 'aria-label="Casilla del mapa"')).join('')}</div>`;
  },
  solucion: (d) => buenas(d).slice(0, 1).map((c) => `c:${c}`),
  repasa: (d) => [...(buenas(d).length === 1 ? [] : [`el visor vale en ${buenas(d).length} sitios`]), ...(d.mapa.every((f) => f.length === d.mapa[0].length) ? [] : ['mapa torcido'])],
};
