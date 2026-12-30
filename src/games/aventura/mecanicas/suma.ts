/** La cuenta de la vieja: sumar justo lo que se pide. */
import type { Mecanica } from '../tipos';
import { bot, num } from './util';

export interface DSuma {
  fichas: { n: number; t?: string }[];
  /** `con`: cuántas fichas hacen falta exactamente. */
  rondas: { dice: string; suma: number; con: number; bien: string }[];
  /** En qué se cuenta. */
  de: string;
}
export interface SSuma {
  n: number;
  sel: number[];
}
const vale = (d: DSuma, r: DSuma['rondas'][number]): number[][] => {
  const out: number[][] = [];
  const va = (i: number, sel: number[], t: number) => {
    if (sel.length === r.con) return void (t === r.suma && out.push(sel));
    for (let k = i; k < d.fichas.length; k++) va(k + 1, [...sel, k], t + d.fichas[k].n);
  };
  va(0, [], 0);
  return out;
};
export const suma: Mecanica<DSuma, SSuma> = {
  crea: () => ({ n: 0, sel: [] }),
  toca(d, s, a) {
    const i = num(a);
    const r = d.rondas[s.n];
    if (!r || !d.fichas[i]) return { s };
    if (s.sel.includes(i)) return { s: { ...s, sel: s.sel.filter((x) => x !== i) }, son: 'slide' };
    const sel = [...s.sel, i];
    const t = sel.reduce((x, k) => x + d.fichas[k].n, 0);
    if (sel.length === r.con && t === r.suma) return { s: { n: s.n + 1, sel: [] }, dice: r.bien, son: 'bell' };
    if (sel.length >= r.con) return { s: { ...s, sel: [] }, mal: `Eso suma ${t} y tenían que ser ${r.suma}. Las cuentas claras y el chocolate espeso.` };
    return { s: { ...s, sel }, son: 'toc' };
  },
  hecha: (d, s) => s.n >= d.rondas.length,
  pinta(d, s) {
    const r = d.rondas[Math.min(s.n, d.rondas.length - 1)];
    const t = s.sel.reduce((x, k) => x + d.fichas[k].n, 0);
    return `<div class="av-pide"><span class="av-n">${Math.min(s.n + 1, d.rondas.length)} de ${d.rondas.length}</span> ${r.dice}</div><div class="av-total">${t} <small>de ${r.suma} ${d.de} · ${s.sel.length} de ${r.con} piezas</small></div><div class="av-cuentas">${d.fichas
      .map((f, i) => bot(`t:${i}`, `<b>${f.n}</b>${f.t ? `<small>${f.t}</small>` : ''}`, `av-cu${s.sel.includes(i) ? ' on' : ''}`))
      .join('')}</div>`;
  },
  solucion: (d) => d.rondas.flatMap((r) => (vale(d, r)[0] ?? []).map((i) => `t:${i}`)),
  repasa: (d) => d.rondas.flatMap((r, i) => (vale(d, r).length === 1 ? [] : [`la cuenta ${i + 1} sale de ${vale(d, r).length} maneras`])),
};
