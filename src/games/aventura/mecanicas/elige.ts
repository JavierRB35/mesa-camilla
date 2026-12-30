/** Elegir la buena entre varias: el intruso, la puja, la declaración y el careo. */
import { dibujoSvg } from '../../todos/dibujos';
import type { Mecanica } from '../tipos';
import { bot, num } from './util';

export interface DElige {
  rondas: { pide: string; ops: readonly { t: string; dib?: string; img?: string }[]; buena: number; /** Lo que se dice al acertar. */ bien: string; /** Lo que se dice al fallar, si no vale lo de siempre. */ mal?: Readonly<Record<number, string>> }[];
  /** Columnas. */
  cols: 1 | 2 | 3;
  malo: string;
}
export interface SElige {
  n: number;
  /** Lo ya probado en esta ronda. */
  no: number[];
}
export const elige: Mecanica<DElige, SElige> = {
  crea: () => ({ n: 0, no: [] }),
  toca(d, s, a) {
    const r = d.rondas[s.n];
    const i = num(a);
    if (!r?.ops[i] || s.no.includes(i)) return { s };
    if (i !== r.buena) return { s: { n: s.n, no: [...s.no, i] }, mal: r.mal?.[i] ?? d.malo };
    return { s: { n: s.n + 1, no: [] }, dice: r.bien, son: 'bell' };
  },
  hecha: (d, s) => s.n >= d.rondas.length,
  pinta(d, s, v) {
    const r = d.rondas[Math.min(s.n, d.rondas.length - 1)];
    const cuenta = d.rondas.length > 1 ? `<span class="av-n">${Math.min(s.n + 1, d.rondas.length)} de ${d.rondas.length}</span> ` : '';
    return `<div class="av-pide">${cuenta}${r.pide}</div><div class="av-ops c${d.cols}">${r.ops
      .map((o, i) => {
        const mal = s.no.includes(i);
        const dib = o.dib ? `<span class="av-odib">${dibujoSvg(o.dib, 0, 0, 120)}</span>` : o.img ? `<span class="av-odib grande"><img src="${v.img(o.img)}" alt="" draggable="false"></span>` : '';
        return bot(`o:${i}`, `${dib}<span>${o.t}</span>`, `av-op${mal ? ' no' : ''}${dib ? ' con' : ''}`);
      })
      .join('')}</div>`;
  },
  solucion: (d) => d.rondas.map((r) => `o:${r.buena}`),
  repasa: (d) => d.rondas.flatMap((r, i) => [...(r.ops[r.buena] ? [] : [`la ronda ${i + 1} no tiene buena`]), ...(new Set(r.ops.map((o) => o.t)).size === r.ops.length ? [] : [`la ronda ${i + 1} repite respuestas`])]),
};
