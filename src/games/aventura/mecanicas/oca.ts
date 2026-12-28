/** La oca con los dados ya tirados: hay que elegir en qué orden se usan para llegar justo a la meta. */
import type { Mecanica } from '../tipos';
import { bot, num, ordenes } from './util';

export interface DOca {
  meta: number;
  dados: number[];
  /** Casillas con efecto: a dónde llevan y qué son. */
  casillas: Readonly<Record<number, { a: number; dib: string; dice: string }>>;
}
export interface SOca {
  pos: number;
  /** Dados usados, por su puesto. */
  u: number[];
}
const anda = (d: DOca, pos: number, n: number) => {
  const q = pos + n;
  return q > d.meta ? null : (d.casillas[q]?.a ?? q);
};
/** Si se cae en lo malo se pierde lo andado, así que el orden importa. */
const llega = (d: DOca, orden: readonly number[]) => {
  let p: number | null = 0;
  for (const n of orden) {
    if (p === d.meta) return false;
    p = anda(d, p, n);
    if (p === null) return false;
  }
  return p === d.meta;
};
const buenos = (d: DOca) => [...new Set([...ordenes(d.dados)].filter((o) => llega(d, o)).map((o) => o.join()))];
export const oca: Mecanica<DOca, SOca> = {
  crea: () => ({ pos: 0, u: [] }),
  toca(d, s, a) {
    if (a === 'vuelve') return { s: oca.crea(d), son: 'slide' };
    const i = num(a);
    if (d.dados[i] === undefined || s.u.includes(i)) return { s };
    const p = anda(d, s.pos, d.dados[i]);
    if (p === null) return { s: oca.crea(d), mal: 'Os pasáis de la meta. A la salida, y esta vez en otro orden.' };
    const u = [...s.u, i];
    const cae = d.casillas[s.pos + d.dados[i]];
    if (u.length === d.dados.length && p !== d.meta) return { s: oca.crea(d), mal: `${cae ? `${cae.dice} ` : ''}Se han acabado los dados sin llegar. A la salida.` };
    return { s: { pos: p, u }, son: cae ? 'quack' : 'move', ...(cae && { dice: cae.dice }) };
  },
  hecha: (d, s) => s.pos === d.meta && s.u.length === d.dados.length,
  pinta(d, s) {
    return `<div class="av-oca">${Array.from({ length: d.meta + 1 }, (_, i) => `<span class="av-oc${i === s.pos ? ' aqui' : ''}${i === d.meta ? ' fin' : ''}${d.casillas[i] ? ' esp' : ''}"><i>${i || 'S'}</i>${d.casillas[i] ? `<b>${d.casillas[i].dib}</b>` : i === d.meta ? '<b>★</b>' : ''}</span>`).join('')}</div>
      <div class="av-dados">${d.dados.map((n, i) => bot(`d:${i}`, `<b>${n}</b>`, `av-dado${s.u.includes(i) ? ' ida' : ''}`, `aria-label="Avanzar ${n}"`)).join('')}${bot('vuelve', 'Desde la salida', 'av-t')}</div>`;
  },
  solucion(d) {
    const o = buenos(d)[0]?.split(',').map(Number) ?? [];
    const u: number[] = [];
    for (const n of o) u.push(d.dados.findIndex((x, i) => x === n && !u.includes(i)));
    return u.map((i) => `d:${i}`);
  },
  repasa(d) {
    const n = buenos(d).length;
    return n >= 1 && n <= 2 ? [] : [`la oca sale de ${n} maneras`];
  },
};
