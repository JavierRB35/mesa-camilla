/** Hundir la flota sin disparar: con lo que dicen los bordes se sabe dónde está cada barco. */
import type { Mecanica } from '../tipos';
import { bot, num } from './util';

export interface DFlota {
  /** La solución: `#` es barco. Los barcos no se tocan, ni en diagonal. */
  mapa: string[];
  /** Casillas que se enseñan de salida. */
  dadas: number[];
}
export interface SFlota {
  /** 0, sin marcar; 1, barco; 2, agua. */
  c: number[];
}
const lado = (d: DFlota) => d.mapa.length;
const barco = (d: DFlota, i: number) => d.mapa[Math.floor(i / lado(d))][i % lado(d)] === '#';
/** Los tamaños de los barcos, de mayor a menor. */
export function tamanos(d: DFlota): number[] {
  const n = lado(d);
  const visto = new Set<number>();
  const out: number[] = [];
  for (let i = 0; i < n * n; i++) {
    if (!barco(d, i) || visto.has(i)) continue;
    let k = 0;
    const va = (j: number) => {
      if (visto.has(j) || !barco(d, j)) return;
      visto.add(j);
      k++;
      if (j % n) va(j - 1);
      if (j % n < n - 1) va(j + 1);
      if (j >= n) va(j - n);
      if (j < n * (n - 1)) va(j + n);
    };
    va(i);
    out.push(k);
  }
  return out.sort((a, b) => b - a);
}
const cuentas = (d: DFlota) => {
  const n = lado(d);
  const r = [...Array(n).keys()];
  return { filas: r.map((y) => r.filter((x) => barco(d, y * n + x)).length), cols: r.map((x) => r.filter((y) => barco(d, y * n + x)).length) };
};
/** Todas las colocaciones que cumplen los bordes y lo que se enseña. */
export function cuantas(d: DFlota, tope = 3): number {
  const n = lado(d);
  const { filas, cols } = cuentas(d);
  const ts = tamanos(d);
  const vistas = new Set<string>();
  const g: number[] = Array(n * n).fill(0);
  const cabe = (cs: number[]) =>
    cs.every((c) => {
      const [x, y] = [c % n, Math.floor(c / n)];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (x + dx >= 0 && x + dx < n && y + dy >= 0 && y + dy < n && g[(y + dy) * n + x + dx]) return false;
      return true;
    });
  const va = (k: number) => {
    if (vistas.size >= tope) return;
    if (k === ts.length) {
      const bien = filas.every((f, y) => g.slice(y * n, y * n + n).reduce((a, b) => a + b, 0) === f) && cols.every((c, x) => filas.reduce((a, _, y) => a + g[y * n + x], 0) === c) && d.dadas.every((i) => !!g[i] === barco(d, i));
      if (bien) vistas.add(g.join(''));
      return;
    }
    for (let i = 0; i < n * n; i++)
      for (const paso of ts[k] === 1 ? [1] : [1, n]) {
        const cs = Array.from({ length: ts[k] }, (_, j) => i + j * paso);
        if (paso === 1 ? (i % n) + ts[k] > n : cs[cs.length - 1] >= n * n) continue;
        if (!cabe(cs)) continue;
        for (const c of cs) g[c] = 1;
        if (filas.every((f, y) => g.slice(y * n, y * n + n).reduce((a, b) => a + b, 0) <= f)) va(k + 1);
        for (const c of cs) g[c] = 0;
      }
  };
  va(0);
  return vistas.size;
}
export const flota: Mecanica<DFlota, SFlota> = {
  crea: (d) => ({ c: d.mapa.flatMap((f, y) => [...f].map((_, x) => (d.dadas.includes(y * lado(d) + x) ? (barco(d, y * lado(d) + x) ? 1 : 2) : 0))) }),
  toca(d, s, a) {
    if (a === 'mira') {
      const mal = s.c.findIndex((v, i) => v && (v === 1) !== barco(d, i));
      if (mal < 0) return { s, dice: 'De momento, todo lo marcado está bien.' };
      const c = [...s.c];
      c[mal] = 0;
      return { s: { c }, mal: 'Una de las marcas estaba mal. Os la he borrado.' };
    }
    const i = num(a);
    if (s.c[i] === undefined || d.dadas.includes(i)) return { s, dice: 'Esa casilla ya venía en el plano.' };
    const c = [...s.c];
    c[i] = (c[i] + 1) % 3;
    return { s: { c }, son: c[i] === 1 ? 'toc' : 'water' };
  },
  hecha: (d, s) => s.c.every((v, i) => (v === 1) === barco(d, i)),
  pinta(d, s) {
    const n = lado(d);
    const { filas, cols } = cuentas(d);
    const lleva = (cs: number[]) => cs.filter((i) => s.c[i] === 1).length;
    const r = [...Array(n).keys()];
    return `<div class="av-flota"><div class="av-mar" style="--n:${n}"><i></i>${cols.map((c, x) => `<i class="${lleva(r.map((y) => y * n + x)) === c ? 'ok' : ''}">${c}</i>`).join('')}${r
      .map((y) => `<i class="${lleva(r.map((x) => y * n + x)) === filas[y] ? 'ok' : ''}">${filas[y]}</i>${r.map((x) => bot(`c:${y * n + x}`, s.c[y * n + x] === 1 ? '<b class="ba"></b>' : s.c[y * n + x] === 2 ? '<b class="ag">~</b>' : '', `av-c${d.dadas.includes(y * n + x) ? ' fija' : ''}`, `aria-label="Casilla"`)).join('')}`)
      .join('')}</div><div class="av-barcos"><p>Hay que encontrar:</p>${tamanos(d).map((t) => `<div>${'<b class="ba"></b>'.repeat(t)}</div>`).join('')}<p>No se tocan ni de esquina.</p>${bot('mira', '¿Vamos bien?', 'av-t')}</div></div>`;
  },
  solucion: (d) => d.mapa.flatMap((f, y) => [...f].flatMap((c, x) => (c === '#' && !d.dadas.includes(y * lado(d) + x) ? [`c:${y * lado(d) + x}`] : []))),
  repasa(d) {
    const n = cuantas(d);
    return n === 1 ? [] : [`la flota tiene ${n} soluciones`];
  },
};
