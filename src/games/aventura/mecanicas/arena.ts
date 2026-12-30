/** Quitar la arena de una placa hasta ver lo que tapa. */
import { signo } from '../letras';
import type { Mecanica } from '../tipos';
import { bot, dib, num } from './util';

export interface DArena {
  ancho: number;
  alto: number;
  /** Qué letra (en signos) hay bajo cada casilla; las demás, piedra. */
  debajo: Readonly<Record<number, string>>;
}
export interface SArena {
  q: number[];
}
export const arena: Mecanica<DArena, SArena> = {
  crea: () => ({ q: [] }),
  toca(d, s, a) {
    const i = num(a);
    if (s.q.includes(i)) return { s };
    // Un manotazo quita la casilla y las dos de los lados.
    const x = i % d.ancho;
    const quita = [i, ...(x ? [i - 1] : []), ...(x < d.ancho - 1 ? [i + 1] : [])].filter((k) => !s.q.includes(k));
    const halla = quita.filter((k) => d.debajo[k]).length;
    return { s: { q: [...s.q, ...quita] }, son: 'swish', ...(halla && { dice: halla === 1 ? 'Ahí asoma un sello.' : `Asoman ${halla} sellos.` }) };
  },
  hecha: (d, s) => Object.keys(d.debajo).every((k) => s.q.includes(Number(k))),
  pinta: (d, s) =>
    `<div class="av-arena" style="--n:${d.ancho}">${Array.from({ length: d.ancho * d.alto }, (_, i) => (s.q.includes(i) ? `<span class="av-c piedra">${d.debajo[i] ? dib(signo(d.debajo[i], '#f3e9d2')) : ''}</span>` : bot(`c:${i}`, '', 'av-c are', 'aria-label="Arena"'))).join('')}</div>`,
  solucion: (d) => {
    const q = new Set<number>();
    const out: string[] = [];
    for (const k of Object.keys(d.debajo).map(Number)) {
      if (q.has(k)) continue;
      out.push(`c:${k}`);
      const x = k % d.ancho;
      for (const j of [k, ...(x ? [k - 1] : []), ...(x < d.ancho - 1 ? [k + 1] : [])]) q.add(j);
    }
    return out;
  },
  repasa: () => [],
};
