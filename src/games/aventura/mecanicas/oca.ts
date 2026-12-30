/** La oca con los dados ya tirados: hay que elegir en qué orden se usan para llegar justo a la meta. */
import type { Mecanica } from '../tipos';
import { bot, dib, num, ordenes } from './util';

/** Los dibujos de las casillas, propios: los de la tele cambian según la fuente que traiga. */
const R = 'stroke="#2b211b" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
const DIBS = {
  oca: `<path d="M34 88c-22-6-26-30-8-42 14-8 26 0 36-6 6-6-4-20 4-28 10-8 24 0 20 14-6 14 4 30-4 46-6 12-24 20-48 16Z" fill="#fff8e7" ${R}/><path d="M86 18l12 8-14 4Z" fill="#e08a2c" ${R}/><path d="M30 60q16 14 34-2" fill="none" ${R}/><circle cx="76" cy="19" r="3.5" fill="#2b211b"/>`,
  laberinto: `<path d="M50 52c0-6 10-6 10 3 0 13-22 13-22-4 0-21 35-21 35 6 0 30-49 28-49-8 0-33 44-40 60-18" fill="none" stroke="#2f5d8a" stroke-width="9" stroke-linecap="round"/>`,
  puente: `<path d="M6 40q44-30 88 0v40H78q0-26-28-26T22 80H6Z" fill="#b5694a" ${R}/><path d="M8 88q10-8 20 0t20 0 20 0 24 0" fill="none" stroke="#2f7f96" stroke-width="7" stroke-linecap="round"/>`,
  calavera: `<path d="M50 8c-28 0-40 18-38 38 0 12 8 18 14 22v20h48V68c6-4 14-10 14-22 2-20-10-38-38-38Z" fill="#fff8e7" ${R}/><circle cx="34" cy="46" r="10" fill="#2b211b"/><circle cx="66" cy="46" r="10" fill="#2b211b"/><path d="M50 58l-6 10h12ZM42 76v12M58 76v12" fill="#2b211b" ${R}/>`,
  pozo: `<path d="M18 44h64v44H18Z" fill="#a9a08c" ${R}/><ellipse cx="50" cy="44" rx="32" ry="10" fill="#2b211b"/><path d="M22 44V20M78 44V20M10 24L50 4l40 20Z" fill="#8e1c24" ${R}/>`,
};
const dibujo = (k: keyof typeof DIBS) => dib(`<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${DIBS[k]}</svg>`);

export interface DOca {
  meta: number;
  dados: number[];
  /** Casillas con efecto: a dónde llevan y qué son. */
  casillas: Readonly<Record<number, { a: number; dib: keyof typeof DIBS; dice: string }>>;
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
    return `<div class="av-oca">${Array.from({ length: d.meta + 1 }, (_, i) => `<span class="av-oc${i === s.pos ? ' aqui' : ''}${i === d.meta ? ' fin' : ''}${d.casillas[i] ? ' esp' : ''}"><i>${i || 'S'}</i>${d.casillas[i] ? `<b>${dibujo(d.casillas[i].dib)}</b>` : i === d.meta ? '<b>★</b>' : ''}</span>`).join('')}</div>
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
