/** El lápiz loco: seguir un camino con la mano cambiada. Izquierda es derecha y derecha es izquierda. */
import type { Mecanica } from '../tipos';
import { bot } from './util';

export interface DEspejo {
  /** `#`, pared; `S`, salida; `M`, meta; letras minúsculas, puntos por los que hay que pasar en orden. */
  mapa: string[];
}
export interface SEspejo {
  x: number;
  y: number;
  /** Puntos ya pasados. */
  p: number;
  va: [number, number][];
}
const halla = (d: DEspejo, c: string): [number, number] => {
  const y = d.mapa.findIndex((f) => f.includes(c));
  return [d.mapa[y]?.indexOf(c) ?? -1, y];
};
const puntos = (d: DEspejo) => [...'abcdefg'].filter((c) => d.mapa.some((f) => f.includes(c)));
/** Lo que hace de verdad cada flecha: los lados, al revés. */
const PASO: Record<string, [number, number]> = { left: [1, 0], right: [-1, 0], up: [0, -1], down: [0, 1] };
export const espejo: Mecanica<DEspejo, SEspejo> = {
  flechas: true,
  crea(d) {
    const [x, y] = halla(d, 'S');
    return { x, y, p: 0, va: [[x, y]] };
  },
  toca(d, s, a) {
    const v = PASO[a];
    if (!v) return { s };
    const [x, y] = [s.x + v[0], s.y + v[1]];
    const c = d.mapa[y]?.[x] ?? '#';
    if (c === '#') return { s, mal: 'El lápiz se ha salido del renglón. Recuerda que va al revés.' };
    const ps = puntos(d);
    const i = ps.indexOf(c);
    if (i > s.p) return { s, dice: `Antes hay que pasar por el ${s.p + 1}.` };
    const p = i === s.p ? s.p + 1 : s.p;
    if (c === 'M' && p < ps.length) return { s, dice: `Aún falta pasar por el ${p + 1}.` };
    return { s: { x, y, p, va: [...s.va, [x, y]] }, son: p > s.p ? 'bell' : 'chalk' };
  },
  hecha: (d, s) => d.mapa[s.y][s.x] === 'M',
  pinta(d, s) {
    const [w, h] = [d.mapa[0].length, d.mapa.length];
    const C = 60;
    const ps = puntos(d);
    const suelo = d.mapa.flatMap((f, y) => [...f].flatMap((c, x) => (c === '#' ? [] : [`<rect x="${x * C}" y="${y * C}" width="${C}" height="${C}" fill="#fff8e7"/>`]))).join('');
    const marca = (c: string, t: string, col: string) => {
      const [x, y] = halla(d, c);
      return `<circle cx="${x * C + 30}" cy="${y * C + 30}" r="22" fill="${col}" stroke="#2b211b" stroke-width="3"/><text x="${x * C + 30}" y="${y * C + 41}" text-anchor="middle" font-size="32" font-weight="700" fill="#fff8e7" font-family="sans-serif">${t}</text>`;
    };
    return `<div class="av-espejo" data-own-keys tabindex="0" data-focus-key="av-espejo" data-autofocus><svg viewBox="0 0 ${w * C} ${h * C}"><rect width="100%" height="100%" fill="#7a5b3c"/>${suelo}${marca('M', '★', '#7a2e2e')}${ps.map((c, i) => marca(c, String(i + 1), i < s.p ? '#8a9a80' : '#2f4a3a')).join('')}<polyline points="${s.va.map(([x, y]) => `${x * C + 30},${y * C + 30}`).join(' ')}" fill="none" stroke="#2f5d8a" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${s.x * C + 30}" cy="${s.y * C + 30}" r="17" fill="#d9a441" stroke="#2b211b" stroke-width="5"/></svg></div>
      <div class="av-pie">${[['left', '◀'], ['up', '▲'], ['down', '▼'], ['right', '▶']].map(([a, t]) => bot(a, t, 'av-t', `aria-label="Flecha"`)).join('')}</div>`;
  },
  solucion(d) {
    // Camino más corto pasando por los puntos en orden.
    const ps = puntos(d);
    const [sx, sy] = halla(d, 'S');
    const cola: { x: number; y: number; p: number; r: string[] }[] = [{ x: sx, y: sy, p: 0, r: [] }];
    const visto = new Set([`${sx},${sy},0`]);
    for (const e of cola) {
      if (d.mapa[e.y][e.x] === 'M') return e.r;
      for (const a of Object.keys(PASO)) {
        const s2 = espejo.toca(d, { x: e.x, y: e.y, p: e.p, va: [] }, a);
        const k = `${s2.s.x},${s2.s.y},${s2.s.p}`;
        if (visto.has(k)) continue;
        visto.add(k);
        cola.push({ x: s2.s.x, y: s2.s.y, p: s2.s.p, r: [...e.r, a] });
      }
    }
    return [];
  },
  repasa: (d) => [...(espejo.solucion(d).length ? [] : ['el lápiz no puede llegar']), ...(d.mapa.every((f) => f.length === d.mapa[0].length) ? [] : ['el camino no es rectangular'])],
};
