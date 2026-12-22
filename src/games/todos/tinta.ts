/**
 * Al pie de la letra: palabras de colores escritas con otra tinta, y se toca la tinta pedida (no lo
 * que dice la palabra). En la variante de formas, nombres de figuras dentro de otra figura, y se
 * toca la figura pedida.
 *
 * Normas de la ficha (hoja de ruta 9.5): tintas con contraste de sobra sobre el fondo claro y nada
 * de amarillo; quien acierta se marca con su insignia, nunca con su color, para no confundirlo con
 * las tintas.
 *
 * Una ficha se guarda como «c|ROJO|azul» (dice ROJO, en tinta azul) o «f|CÍRCULO|rombo» (dice
 * CÍRCULO, dentro de un rombo).
 */
import type { Rng } from '../../core/rng';
import type { Board } from './rules';

/**
 * `ink`: cómo se dice la tinta («tinta roja»).
 * Los tonos están elegidos para que se separen también por claridad, no solo por matiz: quien
 * confunde rojo y verde (o azul y morado) distingue el rojo claro del marrón oscuro y el azul
 * claro del morado oscuro. `tests/tinta.test.ts` mide la distancia entre todos, con vista normal
 * y simulando las dos formas corrientes de daltonismo.
 */
export const INKS: Record<string, { word: string; ink: string; color: string }> = {
  rojo: { word: 'ROJO', ink: 'roja', color: '#DC1F1A' },
  azul: { word: 'AZUL', ink: 'azul', color: '#1565C0' },
  verde: { word: 'VERDE', ink: 'verde', color: '#15803D' },
  morado: { word: 'MORADO', ink: 'morada', color: '#6A1B9A' },
  marron: { word: 'MARRÓN', ink: 'marrón', color: '#6D3B12' },
  negro: { word: 'NEGRO', ink: 'negra', color: '#111111' },
};

/** Figuras en un cuadro de 100 × 100. */
export const SHAPES: Record<string, { word: string; art: string; name: string; path: string }> = {
  circulo: { word: 'CÍRCULO', art: 'un', name: 'círculo', path: 'M50 6a44 44 0 1 0 0.01 0Z' },
  cuadrado: { word: 'CUADRADO', art: 'un', name: 'cuadrado', path: 'M10 10H90V90H10Z' },
  triangulo: { word: 'TRIÁNGULO', art: 'un', name: 'triángulo', path: 'M50 6L96 90H4Z' },
  estrella: { word: 'ESTRELLA', art: 'una', name: 'estrella', path: 'M50 4L61 37H96L68 58L79 93L50 71L21 93L32 58L4 37H39Z' },
  corazon: { word: 'CORAZÓN', art: 'un', name: 'corazón', path: 'M50 92C20 70 4 52 4 32C4 16 16 6 30 6C40 6 47 12 50 20C53 12 60 6 70 6C84 6 96 16 96 32C96 52 80 70 50 92Z' },
  rombo: { word: 'ROMBO', art: 'un', name: 'rombo', path: 'M50 3L95 50L50 97L5 50Z' },
};

export type TintaLevel = 'facil' | 'media' | 'dificil';

/** Rejilla, cuántas hay que encontrar y cuántas palabras dicen la tinta pedida sin serlo. */
export const TINTA: Record<TintaLevel, { cols: number; rows: number; find: number; lures: number }> = {
  facil: { cols: 4, rows: 3, find: 3, lures: 2 },
  media: { cols: 4, rows: 4, find: 4, lures: 3 },
  dificil: { cols: 5, rows: 4, find: 5, lures: 4 },
};

export interface Ficha {
  shapes: boolean;
  /** Lo que dice la palabra (clave de INKS o SHAPES). */
  says: string;
  /** La tinta o la figura de verdad. */
  is: string;
}

export function parse(t: string): Ficha {
  const [k, says, is] = t.split('|');
  return { shapes: k === 'f', says, is };
}

const code = (shapes: boolean, says: string, is: string) => `${shapes ? 'f' : 'c'}|${says}|${is}`;

/** Lo que dice una ficha, en mayúsculas («ROJO», «CÍRCULO»). */
export const wordOf = (f: Ficha) => (f.shapes ? SHAPES[f.says].word : INKS[f.says].word);
/** Su tinta o su figura, dicha en una frase: «en tinta azul», «en un rombo». */
export const whatIs = (f: Ficha) => (f.shapes ? `en ${SHAPES[f.is].art} ${SHAPES[f.is].name}` : `en tinta ${INKS[f.is].ink}`);

export const goalFor = (shapes: boolean, key: string) => (shapes ? `Toca cada ${SHAPES[key].name}` : `Toca la tinta ${INKS[key].ink}`);

/** Qué hay que hacer, dicho entero: «las fichas escritas en tinta roja». */
export function askOf(goal: string): string {
  const k = targetOf(goal);
  return SHAPES[k] ? `las figuras con forma de ${SHAPES[k].name}` : `las fichas escritas en tinta ${INKS[k]?.ink ?? ''}`;
}

/** Lo que se pide, sacado del objetivo. */
export function targetOf(goal: string): string {
  const last = goal.slice(goal.lastIndexOf(' ') + 1);
  const all = { ...INKS, ...SHAPES };
  return Object.keys(all).find((k) => INKS[k]?.ink === last || SHAPES[k]?.name === last) ?? '';
}

/**
 * Tablero: `find` fichas de la tinta (o figura) pedida, cada una diciendo otra cosa; `lures` que
 * dicen la pedida sin serlo, y el resto, todas con palabra y tinta distintas. `level` puede llevar
 * «-formas» detrás para la variante de figuras.
 */
export function tintaBoard(level: string, _round: number, rng: Rng, used: ReadonlySet<string> = new Set()): Board {
  const shapes = level.endsWith('-formas');
  const base = (shapes ? level.slice(0, -7) : level) as TintaLevel;
  const L = TINTA[base in TINTA ? base : 'media'];
  const keys = Object.keys(shapes ? SHAPES : INKS);
  const fresh = keys.filter((k) => !used.has(goalFor(shapes, k)));
  const target = rng.pick(fresh.length ? fresh : keys);
  const others = keys.filter((k) => k !== target);
  const tiles: string[] = [];
  for (let i = 0; i < L.find; i++) tiles.push(code(shapes, rng.pick(others), target));
  for (let i = 0; i < L.lures; i++) tiles.push(code(shapes, target, rng.pick(others)));
  while (tiles.length < L.cols * L.rows) {
    const is = rng.pick(others);
    tiles.push(code(shapes, rng.pick(keys.filter((k) => k !== is)), is));
  }
  const order = rng.shuffle(tiles.map((_, i) => i));
  const out = order.map((i) => tiles[i]);
  return {
    cols: L.cols,
    rows: L.rows,
    tiles: out,
    groups: out.map((t, i) => (parse(t).is === target ? [i] : [])).filter((g) => g.length),
    goal: goalFor(shapes, target),
  };
}

/** La ficha en HTML (la misma en la tele y en el móvil). */
export function fichaHtml(t: string): string {
  const f = parse(t);
  if (!f.shapes) return `<span class="tu-ink" style="color:${INKS[f.is].color}">${INKS[f.says].word}</span>`;
  return `<svg class="tu-shape" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet"><path d="${SHAPES[f.is].path}" fill="#F3E3C0" stroke="#2B211B" stroke-width="5" stroke-linejoin="round"/></svg><span class="tu-ink">${SHAPES[f.says].word}</span>`;
}

/** Muestra de lo que se pide, para comparar a ojo: una mancha de la tinta o la figura vacía. */
export function sampleHtml(goal: string): string {
  const k = targetOf(goal);
  if (INKS[k]) return `<span class="tu-muestra" aria-hidden="true"><i style="background:${INKS[k].color}"></i></span>`;
  if (SHAPES[k]) return `<span class="tu-muestra" aria-hidden="true"><svg viewBox="0 0 100 100"><path d="${SHAPES[k].path}" fill="#F3E3C0" stroke="#2B211B" stroke-width="7" stroke-linejoin="round"/></svg></span>`;
  return '';
}

const linear = (hex: string) => [1, 3, 5].map((i) => {
  const c = parseInt(hex.slice(i, i + 2), 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

/** Matrices de Machado (2009) para simular cómo ve un color quien no distingue bien rojo y verde. */
export const CVD: Record<string, number[][]> = {
  normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
};

/** Distancia entre dos colores (ΔE de CIE Lab) vistos con una de esas matrices. Menos de 10 apenas se nota. */
export function distance(a: string, b: string, how: keyof typeof CVD = 'normal'): number {
  const lab = (hex: string) => {
    const l = linear(hex);
    const [r, g, bl] = CVD[how].map((row) => Math.min(1, Math.max(0, row[0] * l[0] + row[1] * l[1] + row[2] * l[2])));
    const f = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
    const x = f((0.4124 * r + 0.3576 * g + 0.1805 * bl) / 0.95047);
    const y = f(0.2126 * r + 0.7152 * g + 0.0722 * bl);
    const z = f((0.0193 * r + 0.1192 * g + 0.9505 * bl) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  const [p, q] = [lab(a), lab(b)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

/** Contraste WCAG entre dos colores «#rrggbb». */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
