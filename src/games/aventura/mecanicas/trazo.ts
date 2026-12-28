/** A ciegas: Amparo dibuja un trazo de una vez y hay que reconocerlo. */
import type { Mecanica } from '../tipos';
import { bot, num } from './util';

export interface DTrazo {
  /** Cada dibujo, en trozos: van saliendo uno tras otro, como se dibuja. Lienzo de 600 × 400. */
  rondas: { trozos: string[]; ops: string[]; buena: number }[];
}
export interface STrazo {
  n: number;
  /** Cuántas veces se ha pedido otra vez: hace que se vuelva a dibujar. */
  vez: number;
  no: number[];
}
export const trazo: Mecanica<DTrazo, STrazo> = {
  crea: () => ({ n: 0, vez: 0, no: [] }),
  toca(d, s, a) {
    if (a === 'otra') return { s: { ...s, vez: s.vez + 1 }, son: 'chalk' };
    const r = d.rondas[s.n];
    const i = num(a);
    if (!r?.ops[i] || s.no.includes(i)) return { s };
    if (i !== r.buena) return { s: { ...s, no: [...s.no, i] }, mal: `¿${r.ops[i]}? Amparo se ofendería un poquito.` };
    return { s: { n: s.n + 1, vez: 0, no: [] }, dice: `¡${r.ops[i]}! Dibujado con los ojos cerrados.`, son: 'bell' };
  },
  hecha: (d, s) => s.n >= d.rondas.length,
  pinta(d, s) {
    const r = d.rondas[Math.min(s.n, d.rondas.length - 1)];
    return `<div class="av-pide"><span class="av-n">Dibujo ${Math.min(s.n + 1, d.rondas.length)} de ${d.rondas.length}</span></div>
      <div class="av-trazo" data-vez="${s.n}.${s.vez}"><svg viewBox="0 0 600 400" fill="none" stroke="#2b211b" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">${r.trozos.map((t, i) => `<path d="${t}" style="animation-delay:${i * 380}ms"/>`).join('')}</svg></div>
      <div class="av-ops c3">${r.ops.map((o, i) => bot(`o:${i}`, `<span>${o}</span>`, `av-op${s.no.includes(i) ? ' no' : ''}`)).join('')}</div>
      <div class="av-pie">${bot('otra', 'Que lo dibuje otra vez', 'av-t')}</div>`;
  },
  solucion: (d) => d.rondas.map((r) => `o:${r.buena}`),
  repasa: (d) => d.rondas.flatMap((r, i) => (r.ops[r.buena] && new Set(r.ops).size === r.ops.length ? [] : [`dibujo ${i + 1}`])),
};
