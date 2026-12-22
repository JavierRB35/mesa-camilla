import { finish, grain } from '../../ui/materials';
/**
 * Geometría del tablero de parchís para N brazos (4 o 6) en un cuadro de 972 × 972.
 * Centro: polígono de N lados de 3 casillas de ancho; cada brazo, 3 columnas × 8 filas.
 * Columna derecha (+1) hacia el brazo siguiente, izquierda (−1) hacia el anterior.
 */
import { ARM_LEN } from './rules';

export const SIZE = 972;
const C0 = SIZE / 2;

export interface Pt {
  x: number;
  y: number;
}

export interface Geom {
  n: number;
  c: number;
  ap: number;
  dir(a: number): Pt;
  perp(a: number): Pt;
  /** Centro de la celda del brazo `a`, columna k (−1, 0, 1), fila r (0 junto al centro). */
  cell(a: number, k: number, r: number): Pt;
  /** Centro de una casilla del recorrido (1…R). */
  square(n: number): Pt & { a: number };
  /** Casilla i (1…7) del pasillo del brazo a. */
  lane(a: number, i: number): Pt;
  home(a: number): Pt;
  meta(a: number): Pt;
  /** Posición del hueco k de casa o meta. */
  slot(center: Pt, k: number, total: number, spread: number): Pt;
}

export function geom(n: number): Geom {
  const c = n === 4 ? SIZE / 20.4 : SIZE / 2 / 11.4;
  const ap = (1.5 * c) / Math.tan(Math.PI / n);
  const ang = (a: number) => ((90 - (a * 360) / n) * Math.PI) / 180;
  const dir = (a: number) => ({ x: Math.cos(ang(a)), y: Math.sin(ang(a)) });
  const perp = (a: number) => {
    const t = ang(a) - Math.PI / 2;
    return { x: Math.cos(t), y: Math.sin(t) };
  };
  const cell = (a: number, k: number, r: number): Pt => {
    const d = dir(a);
    const p = perp(a);
    const u = ap + (r + 0.5) * c;
    return { x: C0 + d.x * u + p.x * k * c, y: C0 + d.y * u + p.y * k * c };
  };
  const square = (sq: number) => {
    const a = Math.floor(sq / ARM_LEN) % n;
    const off = sq % ARM_LEN;
    if (off === 0) return { ...cell(a, 0, 7), a };
    if (off <= 8) return { ...cell(a, 1, 8 - off), a };
    const b = (a + 1) % n;
    return { ...cell(b, -1, off - 9), a: b };
  };
  const lane = (a: number, i: number) => cell(a, 0, 7 - i);
  const bis = (a: number) => {
    const t = ang(a) - Math.PI / n;
    return { x: Math.cos(t), y: Math.sin(t) };
  };
  const home = (a: number) => {
    const b = bis(a);
    const d = n === 4 ? Math.SQRT2 * (ap + 4.1 * c) : 7.7 * c;
    return { x: C0 + b.x * d, y: C0 + b.y * d };
  };
  const meta = (a: number) => {
    const d = dir(a);
    return { x: C0 + d.x * ap * 0.55, y: C0 + d.y * ap * 0.55 };
  };
  const slot = (center: Pt, k: number, total: number, spread: number): Pt => {
    if (total <= 1) return center;
    const cols = total <= 2 ? 2 : 2;
    const rows = Math.ceil(total / cols);
    const col = k % cols;
    const row = Math.floor(k / cols);
    return { x: center.x + (col - (cols - 1) / 2) * spread, y: center.y + (row - (rows - 1) / 2) * spread };
  };
  return { n, c, ap, dir, perp, cell, square, lane, home, meta, slot };
}

const INK = '#2B211B';
const CREAM = '#FFF8E7';
const NEUTRAL = '#CDBFA6';

function quad(g: Geom, a: number, k: number, r: number, fill: string, extra = ''): string {
  const d = g.dir(a);
  const p = g.perp(a);
  const u0 = g.ap + r * g.c;
  const u1 = u0 + g.c;
  const pts = [
    [u0, k - 0.5],
    [u1, k - 0.5],
    [u1, k + 0.5],
    [u0, k + 0.5],
  ].map(([u, kk]) => `${(C0 + d.x * u + p.x * kk * g.c).toFixed(1)},${(C0 + d.y * u + p.y * kk * g.c).toFixed(1)}`);
  return `<polygon points="${pts.join(' ')}" fill="${fill}" stroke="${INK}" stroke-width="2" ${extra}/>`;
}

function lighten(hex: string, t: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const gg = (n >> 8) & 255;
  const b = n & 255;
  const m = (x: number) => Math.round(x + (255 - x) * t);
  return `rgb(${m(r)},${m(gg)},${m(b)})`;
}

/** Tablero completo como SVG (para hornearlo una vez). `colors[a]`: color del brazo a (o null si no se usa). */
export function boardSvg(n: number, colors: (string | null)[]): string {
  const g = geom(n);
  const parts: string[] = [];
  parts.push(`<rect x="6" y="6" width="${SIZE - 12}" height="${SIZE - 12}" rx="34" fill="#8B5A2B" stroke="${INK}" stroke-width="6"/>`);
  parts.push(finish('maple', '#fff4d6', '#efd09b', '#d2a062'), grain());
  parts.push(`<rect x="22"  y="22" width="${SIZE - 44}" height="${SIZE - 44}" rx="22" fill="url(#maple)"/>
<rect x="22" y="22" width="${SIZE - 44}" height="${SIZE - 44}" rx="22" fill="url(#grain)"/>`);
  // Casas.
  for (let a = 0; a < n; a++) {
    const col = colors[a] ?? NEUTRAL;
    const h = g.home(a);
    if (n === 4) {
      const s = 6.6 * g.c;
      parts.push(`<rect x="${h.x - s / 2}" y="${h.y - s / 2 + 7}" width="${s}" height="${s}" rx="${g.c}" fill="#3a1d0e" opacity=".55"/>`);
      parts.push(`<rect x="${h.x - s / 2}" y="${h.y - s / 2}" width="${s}" height="${s}" rx="${g.c}" fill="${col}" stroke="${INK}" stroke-width="4"/><path d="M${h.x - s / 2 + 9} ${h.y + s / 2 - g.c}V${h.y - s / 2 + g.c}q0 ${9 - g.c} ${g.c - 9} ${9 - g.c}H${h.x + s / 2 - g.c}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".45"/>`);
      parts.push(`<circle cx="${h.x}" cy="${h.y}" r="${s * 0.33}" fill="${CREAM}" stroke="${INK}" stroke-width="3"/>`);
    } else {
      parts.push(`<circle cx="${h.x}" cy="${h.y}" r="${2.35 * g.c}" fill="${col}" stroke="${INK}" stroke-width="4"/>`);
      parts.push(`<circle cx="${h.x}" cy="${h.y}" r="${1.55 * g.c}" fill="${CREAM}" stroke="${INK}" stroke-width="3"/>`);
    }
    const rim = (n === 4 ? 2.58 : 1.94) * g.c;
    parts.push(`<g transform="translate(${h.x} ${h.y})" fill="none">
<circle r="${rim}" stroke="#422313" stroke-opacity=".38" stroke-width="9"/>
<circle r="${rim}" stroke="#ffe8a3" stroke-width="4" stroke-dasharray="14 5"/>
<path d="M${-rim} 0a${rim} ${rim} 0 0 1 ${rim} ${-rim}" stroke="#fff9dc" stroke-width="5"/></g>`);
  }
  // Sombra de la cruz sobre la madera: el recorrido parece una lámina encolada encima.
  for (let a = 0; a < n; a++) {
    const d = g.dir(a);
    const p = g.perp(a);
    const at = (u: number, k: number) => `${(C0 + d.x * u + p.x * k * g.c).toFixed(1)},${(C0 + d.y * u + p.y * k * g.c).toFixed(1)}`;
    const end = g.ap + 8 * g.c;
    parts.push(`<polygon points="${at(0, -1.5)} ${at(end, -1.5)} ${at(end, 1.5)} ${at(0, 1.5)}" transform="translate(3 6)" fill="#4a2410" stroke="#4a2410" stroke-width="8" stroke-linejoin="round" opacity=".32"/>`);
  }
  // Brazos.
  for (let a = 0; a < n; a++) {
    const col = colors[a] ?? NEUTRAL;
    for (let r = 0; r < 8; r++) {
      for (const k of [-1, 0, 1]) {
        let fill = CREAM;
        if (k === 0 && r < 7) fill = lighten(col, 0.25);
        if (k === 1 && r === 3) fill = col; // salida (T+5)
        if (k === -1 && r === 3) fill = '#E9DDC4'; // seguro (T+12 del anterior)
        if (k === 0 && r === 7) fill = '#E9DDC4'; // punta, seguro
        parts.push(quad(g, a, k, r, fill));
        if ((k === -1 && r === 3) || (k === 0 && r === 7) || (k === 1 && r === 3)) {
          const p = g.cell(a, k, r);
          parts.push(`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${(g.c * 0.3).toFixed(1)}" fill="none" stroke="${INK}" stroke-width="2.5" stroke-opacity=".55"/>`);
        }
      }
    }
  }
  // Centro (meta): un triángulo por brazo.
  const R0 = g.ap / Math.cos(Math.PI / n);
  for (let a = 0; a < n; a++) {
    const col = colors[a] ?? NEUTRAL;
    const d = g.dir(a);
    const p = g.perp(a);
    const v1 = { x: C0 + d.x * g.ap + p.x * 1.5 * g.c, y: C0 + d.y * g.ap + p.y * 1.5 * g.c };
    const v2 = { x: C0 + d.x * g.ap - p.x * 1.5 * g.c, y: C0 + d.y * g.ap - p.y * 1.5 * g.c };
    parts.push(`<polygon points="${C0},${C0} ${v1.x.toFixed(1)},${v1.y.toFixed(1)} ${v2.x.toFixed(1)},${v2.y.toFixed(1)}" fill="${col}" stroke="${INK}" stroke-width="3"/>`);
  }
  void R0;
  parts.push(`<circle cx="${C0}" cy="${C0}" r="${g.c * 0.5}" fill="${CREAM}" stroke="${INK}" stroke-width="3"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">${parts.join('')}</svg>`;
}
