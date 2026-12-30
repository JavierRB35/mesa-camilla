/** Sopa de letras con los signos de Amparo: el tablero va en jeroglífico y las palabras, en cristiano (o ni eso). */
import { Rng } from '../../../core/rng';
import { signo } from '../letras';
import type { Mecanica } from '../tipos';
import { bot, dib, num } from './util';

export interface DSopa {
  lado: number;
  palabras: { p: string; /** Si está, se enseña esto en lugar de la palabra. */ dice?: string }[];
  /** Con qué letras se rellena: solo las que ya se conocen. */
  relleno: string;
  semilla: number;
}
export interface SSopa {
  ini: number;
  bien: number[];
}
const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]] as const;
const hecho = new Map<string, { letras: string; sitios: number[][] }>();

/** Dónde aparece una palabra en el tablero, del derecho o del revés. */
export function halla(letras: string, lado: number, p: string): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < letras.length; i++)
    for (const [dx, dy] of DIRS) {
      const [x, y] = [i % lado, Math.floor(i / lado)];
      const [fx, fy] = [x + dx * (p.length - 1), y + dy * (p.length - 1)];
      if (fx >= lado || fy >= lado || fy < 0) continue;
      const cs = [...p].map((_, k) => i + k * (dx + dy * lado));
      const w = cs.map((c) => letras[c]).join('');
      if (w === p || w === [...p].reverse().join('')) out.push(cs);
    }
  return out;
}
/** El tablero sale siempre igual de su semilla, y cada palabra está una sola vez. */
export function tablero(d: DSopa): { letras: string; sitios: number[][] } {
  const k = JSON.stringify(d);
  const ya = hecho.get(k);
  if (ya) return ya;
  const { lado } = d;
  for (let vez = 0; vez < 500; vez++) {
    const r = new Rng(d.semilla + vez);
    const g: string[] = Array(lado * lado).fill('');
    let cabe = true;
    for (const { p } of [...d.palabras].sort((a, b) => b.p.length - a.p.length)) {
      let puesta = false;
      for (let t = 0; t < 200 && !puesta; t++) {
        const [dx, dy] = r.pick(DIRS);
        const [x, y] = [r.int(lado), r.int(lado)];
        const [fx, fy] = [x + dx * (p.length - 1), y + dy * (p.length - 1)];
        if (fx >= lado || fy >= lado || fy < 0) continue;
        const cs = [...p].map((_, i) => x + i * dx + (y + i * dy) * lado);
        if (cs.some((c, i) => g[c] && g[c] !== p[i])) continue;
        cs.forEach((c, i) => (g[c] = p[i]));
        puesta = true;
      }
      cabe &&= puesta;
    }
    if (!cabe) continue;
    const letras = g.map((c) => c || r.pick([...d.relleno])).join('');
    const sitios = d.palabras.map(({ p }) => halla(letras, lado, p));
    if (sitios.some((s) => s.length !== 1)) continue;
    const v = { letras, sitios: sitios.map((s) => s[0]) };
    hecho.set(k, v);
    return v;
  }
  throw new Error('No sale la sopa');
}
export const sopa: Mecanica<DSopa, SSopa> = {
  crea: () => ({ ini: -1, bien: [] }),
  toca(d, s, a) {
    const c = num(a);
    const { sitios } = tablero(d);
    if (s.ini < 0) return { s: { ...s, ini: c }, son: 'clic' };
    if (s.ini === c) return { s: { ...s, ini: -1 }, son: 'clic' };
    const k = sitios.findIndex((x) => (x[0] === s.ini && x.at(-1) === c) || (x[0] === c && x.at(-1) === s.ini));
    if (k < 0) return { s: { ...s, ini: -1 }, mal: 'Ahí no hay ninguna de las palabras. Marca el primer signo y después el último.' };
    if (s.bien.includes(k)) return { s: { ...s, ini: -1 }, dice: 'Esa ya la teníais.' };
    return { s: { ini: -1, bien: [...s.bien, k] }, dice: `¡${d.palabras[k].p}!`, son: 'chalk' };
  },
  hecha: (d, s) => s.bien.length === d.palabras.length,
  pinta(d, s) {
    const { letras, sitios } = tablero(d);
    const ya = new Set(s.bien.flatMap((k) => sitios[k]));
    return `<div class="av-sopa"><div class="av-rej" style="--n:${d.lado}">${[...letras].map((l, i) => bot(`c:${i}`, dib(signo(l)), `av-c${ya.has(i) ? ' ya' : ''}${s.ini === i ? ' on' : ''}`)).join('')}</div><ul>${d.palabras
      .map((p, k) => `<li class="${s.bien.includes(k) ? 'ya' : ''}">${s.bien.includes(k) || !p.dice ? p.p : p.dice}</li>`)
      .join('')}</ul></div>`;
  },
  solucion: (d) => tablero(d).sitios.flatMap((x) => [`c:${x[0]}`, `c:${x.at(-1)}`]),
  repasa(d) {
    const t = tablero(d);
    const usa = new Set(t.letras);
    return [...usa].filter((l) => !d.relleno.includes(l)).map((l) => `la letra ${l} aún no se conoce`);
  },
};
