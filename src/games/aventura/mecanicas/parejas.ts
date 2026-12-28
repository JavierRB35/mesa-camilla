/** Juntar lo de la izquierda con lo de la derecha: palabras partidas y cada oveja con su pareja. */
import { dibujoSvg } from '../../todos/dibujos';
import type { Mecanica } from '../tipos';
import { bot, num } from './util';

export interface DParejas {
  /** `a` va con la `b` de su mismo puesto; en la tele, las `b` salen en el orden de `baraja`. */
  a: string[];
  b: string[];
  baraja: number[];
  /** Dibujo para cada `a`. */
  dib?: string[];
  /** Al juntarse, se leen seguidas («ma» + «leta»). */
  pega?: true;
  /** Otras parejas que también valen (para avisar, no para darlas por buenas). */
  malo: string;
}
export interface SParejas {
  sel: number;
  hechas: number[];
}
export const parejas: Mecanica<DParejas, SParejas> = {
  crea: () => ({ sel: -1, hechas: [] }),
  toca(d, s, a) {
    const i = num(a);
    if (s.hechas.includes(i)) return { s };
    if (a[0] === 'a') return { s: { ...s, sel: s.sel === i ? -1 : i }, son: 'clic' };
    if (s.sel < 0) return { s, dice: 'Primero elige una de la izquierda.' };
    if (s.sel !== i) return { s: { ...s, sel: -1 }, mal: d.pega ? `¿«${d.a[s.sel]}${d.b[i]}»? ${d.malo}` : d.malo };
    return { s: { sel: -1, hechas: [...s.hechas, i] }, dice: d.pega ? `«${d.a[i]}${d.b[i]}». Esa va.` : 'Encajan.', son: 'clac' };
  },
  hecha: (d, s) => s.hechas.length === d.a.length,
  pinta(d, s) {
    const ya = (i: number) => (s.hechas.includes(i) ? ' ya' : '');
    return `<div class="av-parejas"><div>${d.a.map((x, i) => bot(`a:${i}`, `${d.dib ? `<span class="av-pdib">${dibujoSvg(d.dib[i], 0, 0, 74)}</span>` : ''}<span>${x}</span>`, `av-pa${s.sel === i ? ' on' : ''}${ya(i)}`)).join('')}</div><div>${d.baraja
      .map((i) => bot(`b:${i}`, `<span>${s.hechas.includes(i) && d.pega ? `<i>${d.a[i]}</i>` : ''}${d.b[i]}</span>`, `av-pa${ya(i)}`))
      .join('')}</div></div>`;
  },
  solucion: (d) => d.a.flatMap((_, i) => [`a:${i}`, `b:${i}`]),
  repasa: (d) => [
    ...(d.a.length === d.b.length && [...d.baraja].sort((x, y) => x - y).every((x, i) => x === i) && d.baraja.length === d.a.length ? [] : ['las parejas no cuadran']),
    ...(d.baraja.some((x, i) => x !== i) ? [] : ['salen ya ordenadas']),
    ...(d.pega && new Set(d.a).size !== d.a.length ? ['dos principios iguales'] : []),
  ],
};
