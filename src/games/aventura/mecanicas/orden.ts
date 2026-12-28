/** Poner unos pasos en orden. */
import type { Mecanica } from '../tipos';
import { bot, num } from './util';

export interface DOrden {
  /** En el orden bueno. */
  pasos: { t: string; img?: string }[];
  /** Cómo salen en la tele. */
  baraja: number[];
  malo: string;
}
export interface SOrden {
  n: number;
}
export const orden: Mecanica<DOrden, SOrden> = {
  crea: () => ({ n: 0 }),
  toca(d, s, a) {
    const i = num(a);
    if (i < s.n || !d.pasos[i]) return { s };
    return i === s.n ? { s: { n: s.n + 1 }, son: 'clac' } : { s, mal: d.malo };
  },
  hecha: (d, s) => s.n === d.pasos.length,
  pinta: (d, s, v) =>
    `<div class="av-pide"><span class="av-n">${s.n < d.pasos.length ? `¿Qué va en el puesto ${s.n + 1}?` : 'Todo en su sitio'}</span></div><div class="av-orden${d.pasos.some((p) => p.img) ? ' con' : ''}">${d.baraja
      .map((i) => bot(`p:${i}`, `<b>${i < s.n ? i + 1 : '·'}</b>${d.pasos[i].img ? `<img src="${v.img(d.pasos[i].img!)}" alt="" draggable="false">` : ''}<span>${d.pasos[i].t}</span>`, `av-pa${i < s.n ? ' ya' : ''}`))
      .join('')}</div>`,
  solucion: (d) => d.pasos.map((_, i) => `p:${i}`),
  repasa: (d) => ([...d.baraja].sort((a, b) => a - b).every((x, i) => x === i) && d.baraja.length === d.pasos.length && d.baraja.some((x, i) => x !== i) ? [] : ['la baraja no cuadra']),
};
