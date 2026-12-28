/** Dominó de posiciones preparadas: rellenar los huecos de una cadena con las fichas de la mano. */
import type { Mecanica } from '../tipos';
import { bot, dib, num } from './util';

type Ficha = readonly [number, number];
export interface DDomino {
  /** La cadena, de izquierda a derecha; `null` es un hueco. */
  cadena: readonly (Ficha | null)[];
  mano: readonly Ficha[];
}
/** Para cada hueco, la ficha de la mano que se ha puesto. */
export interface SDomino {
  puestas: number[];
}
const PUNTOS: Record<number, number[]> = { 0: [], 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8], 7: [0, 2, 3, 4, 5, 6, 8] };
/** Una ficha tumbada. El siete solo existe en la de Amparo: su punto de más es un agujero. */
export function fichaSvg([a, b]: Ficha): string {
  const mitad = (n: number, x: number) => PUNTOS[n].map((p) => `<circle cx="${x + 22 + (p % 3) * 28}" cy="${22 + Math.floor(p / 3) * 28}" r="${n === 7 && p === 4 ? 9 : 8.5}" fill="${n === 7 && p === 4 ? '#d9a441' : '#2b211b'}"/>`).join('');
  return `<svg viewBox="0 0 208 104" width="208" height="104" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="6" width="202" height="96" rx="14" fill="#b9a67c"/><rect x="3" y="2" width="202" height="96" rx="14" fill="#fff8e7" stroke="#2b211b" stroke-width="3"/><path d="M104 12V88" stroke="#2b211b" stroke-width="3"/><circle cx="104" cy="50" r="6" fill="#d9a441"/>${mitad(a, 0)}${mitad(b, 104)}</svg>`;
}
const huecos = (d: DDomino) => d.cadena.flatMap((f, i) => (f ? [] : [i]));
/** La cadena con lo puesto, cada ficha girada como toca. `rota`: el primer sitio donde no casan. */
export function monta(d: DDomino, puestas: readonly number[]): { fichas: (Ficha | null)[]; rota: number } {
  const hs = huecos(d);
  const fichas: (Ficha | null)[] = [...d.cadena];
  let rota = -1;
  hs.forEach((h, k) => {
    const m = puestas[k];
    if (m === undefined) return;
    const f = d.mano[m];
    const izq = h ? fichas[h - 1]?.[1] : undefined;
    const der = d.cadena[h + 1]?.[0];
    const vale = (x: Ficha) => (izq === undefined || x[0] === izq) && (der === undefined || x[1] === der);
    const g: Ficha = [f[1], f[0]];
    fichas[h] = vale(f) ? f : vale(g) ? g : f;
    if (!vale(f) && !vale(g) && rota < 0) rota = k;
  });
  return { fichas, rota };
}
function soluciones(d: DDomino): number[][] {
  const n = huecos(d).length;
  const out: number[][] = [];
  const va = (p: number[]) => {
    if (monta(d, p).rota >= 0) return;
    if (p.length === n) return void out.push(p);
    d.mano.forEach((_, i) => !p.includes(i) && va([...p, i]));
  };
  va([]);
  return out;
}
export const domino: Mecanica<DDomino, SDomino> = {
  crea: () => ({ puestas: [] }),
  toca(d, s, a) {
    if (a === 'quita') return { s: { puestas: s.puestas.slice(0, -1) }, son: 'slide' };
    const i = num(a);
    if (!d.mano[i] || s.puestas.includes(i) || s.puestas.length >= huecos(d).length) return { s };
    const puestas = [...s.puestas, i];
    if (monta(d, puestas).rota >= 0) return { s, mal: 'Esa ficha no casa con la de al lado.' };
    const falta = huecos(d).length - puestas.length;
    if (falta && !d.mano.some((_, k) => !puestas.includes(k) && monta(d, [...puestas, k]).rota < 0)) return { s: { puestas }, dice: 'Casa, pero ahora ninguna vale para el hueco siguiente. Quita la última y prueba otra.', son: 'clac' };
    return { s: { puestas }, son: 'clac' };
  },
  hecha: (d, s) => s.puestas.length === huecos(d).length,
  pinta(d, s) {
    const { fichas } = monta(d, s.puestas);
    const toca = huecos(d)[s.puestas.length];
    return `<div class="av-cadena">${fichas.map((f, i) => (f ? `<span class="av-fi${d.cadena[i] ? '' : ' mia'}">${dib(fichaSvg(f))}</span>` : `<span class="av-fi hueco${i === toca ? ' toca' : ''}">${i === toca ? '?' : ''}</span>`)).join('')}</div>
      <div class="av-mano">${d.mano.map((f, i) => bot(`f:${i}`, dib(fichaSvg(f), '', `${f[0]} y ${f[1]}`), `av-ficha${s.puestas.includes(i) ? ' ida' : ''}`)).join('')}</div>
      <div class="av-pie">${bot('quita', 'Quitar la última', 'av-t', s.puestas.length ? '' : 'disabled')}</div>`;
  },
  solucion: (d) => (soluciones(d)[0] ?? []).map((i) => `f:${i}`),
  repasa(d) {
    const n = soluciones(d).length;
    return n === 1 ? [] : [`dominó con ${n} soluciones`];
  },
};
