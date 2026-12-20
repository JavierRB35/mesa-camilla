/**
 * Sopa de letras (docs/ESPECIFICACION.md, sección 9): rejilla al azar con semilla, palabras de un
 * tema, tres dificultades. Se marca una palabra con su primera y su última letra.
 */
import { Rng } from '../../core/rng';
import { THEMES } from './words';

export type Level = 'facil' | 'media' | 'dificil';

export const LEVELS: Record<Level, { cols: number; rows: number; count: number; maxLen: number; dirs: [number, number][] }> = {
  facil: { cols: 10, rows: 8, count: 7, maxLen: 7, dirs: [[1, 0], [0, 1]] },
  media: { cols: 13, rows: 10, count: 11, maxLen: 9, dirs: [[1, 0], [0, 1], [1, 1], [1, -1]] },
  dificil: { cols: 16, rows: 12, count: 15, maxLen: 11, dirs: [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1], [-1, 1]] },
};

/** Letras de relleno con la frecuencia aproximada del castellano. */
const FILL = 'AAAAAAAAAAAAEEEEEEEEEEEEEOOOOOOOOOIIIIIIUUUUSSSSSSSRRRRRRNNNNNNLLLLLDDDDDTTTTCCCCMMMPPBBGGVYQHFZJÑX';

export interface Word {
  w: string;
  cells: number[];
  /** Asiento que la encontró (null: pendiente). */
  by: number | null;
}

export interface SState {
  scene?: import('./escenas').Place;
  mode?: import('./retos').Challenge;
  round?: number;
  gold?: boolean;
  level: Level;
  theme: string;
  cols: number;
  rows: number;
  grid: string[];
  words: Word[];
  /** Letras encontradas por asiento. */
  scores: number[];
  found: number[];
  turn: number;
  rev: number;
  rng: number;
  /** Fallos seguidos (para la máquina y el humor). */
  misses: number;
}

export function create(nSeats: number, level: Level, theme: string, seed: number): SState {
  const rng = new Rng(seed);
  const L = LEVELS[level];
  const themes = Object.keys(THEMES);
  const pool = theme === 'variado' || !THEMES[theme] ? themes.flatMap((t) => THEMES[t].words) : THEMES[theme].words;
  // Varios intentos: si una palabra no cabe, se prueba otra.
  for (let attempt = 0; attempt < 40; attempt++) {
    const r = build(L, pool, rng);
    if (r) {
      return { level, theme, cols: L.cols, rows: L.rows, grid: r.grid, words: r.words, scores: Array(nSeats).fill(0), found: Array(nSeats).fill(0), turn: 0, rev: 0, rng: rng.seed, misses: 0 };
    }
  }
  throw new Error('No se pudo hacer la sopa');
}

function build(L: (typeof LEVELS)[Level], pool: string[], rng: Rng): { grid: string[]; words: Word[] } | null {
  const cand = rng.shuffle(pool.filter((w) => w.length >= 3 && w.length <= Math.min(L.maxLen, Math.max(L.cols, L.rows))));
  const grid: string[] = Array(L.cols * L.rows).fill('');
  const words: Word[] = [];
  // Primero las largas, que son las que más cuesta colocar.
  const chosen = cand.slice(0, L.count + 6).sort((a, b) => b.length - a.length);
  for (const w of chosen) {
    if (words.length >= L.count) break;
    if (words.some((x) => x.w.includes(w) || w.includes(x.w))) continue;
    const cells = place(grid, L, w, rng);
    if (cells) words.push({ w, cells, by: null });
  }
  if (words.length < L.count) return null;
  // Relleno: si por casualidad sale otra vez una palabra de la lista, se cambia esa letra.
  const empty = grid.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
  for (const i of empty) grid[i] = FILL[rng.int(FILL.length)];
  for (let pass = 0; pass < 30; pass++) {
    const extra = strayCells(grid, L.cols, L.rows, words);
    if (!extra.length) return { grid, words: rng.shuffle(words) };
    for (const i of extra) if (empty.includes(i)) grid[i] = FILL[rng.int(FILL.length)];
  }
  return null;
}

function place(grid: string[], L: (typeof LEVELS)[Level], w: string, rng: Rng): number[] | null {
  const letters = [...w];
  for (let t = 0; t < 300; t++) {
    const [dx, dy] = L.dirs[rng.int(L.dirs.length)];
    const x0 = rng.int(L.cols);
    const y0 = rng.int(L.rows);
    const cells: number[] = [];
    let ok = true;
    for (let k = 0; k < letters.length; k++) {
      const x = x0 + dx * k;
      const y = y0 + dy * k;
      if (x < 0 || y < 0 || x >= L.cols || y >= L.rows) {
        ok = false;
        break;
      }
      const i = y * L.cols + x;
      if (grid[i] && grid[i] !== letters[k]) {
        ok = false;
        break;
      }
      cells.push(i);
    }
    if (!ok) continue;
    cells.forEach((i, k) => (grid[i] = letters[k]));
    return cells;
  }
  return null;
}

const ALL_DIRS: [number, number][] = [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1], [-1, 1]];

/** Casillas de apariciones de palabras de la lista que no son la colocada. */
function strayCells(grid: string[], cols: number, rows: number, words: Word[]): number[] {
  const out = new Set<number>();
  for (const word of words) {
    const letters = [...word.w];
    const key = [...word.cells].sort((a, b) => a - b).join(',');
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++)
        for (const [dx, dy] of ALL_DIRS) {
          const cells: number[] = [];
          for (let k = 0; k < letters.length; k++) {
            const xx = x + dx * k;
            const yy = y + dy * k;
            if (xx < 0 || yy < 0 || xx >= cols || yy >= rows || grid[yy * cols + xx] !== letters[k]) break;
            cells.push(yy * cols + xx);
          }
          if (cells.length === letters.length && [...cells].sort((a, b) => a - b).join(',') !== key) cells.forEach((c) => out.add(c));
        }
  }
  return [...out];
}

/** Casillas en línea recta de a a b (horizontal, vertical o diagonal); null si no lo es. */
export function line(s: Pick<SState, 'cols' | 'rows'>, a: number, b: number): number[] | null {
  const n = s.cols * s.rows;
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0 || a >= n || b >= n) return null;
  const ax = a % s.cols;
  const ay = Math.floor(a / s.cols);
  const bx = b % s.cols;
  const by = Math.floor(b / s.cols);
  const dx = Math.sign(bx - ax);
  const dy = Math.sign(by - ay);
  const len = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
  if (dx !== 0 && dy !== 0 && Math.abs(bx - ax) !== Math.abs(by - ay)) return null;
  return Array.from({ length: len + 1 }, (_, k) => (ay + dy * k) * s.cols + ax + dx * k);
}

export type ClaimResult = { kind: 'found'; state: SState; index: number } | { kind: 'taken'; index: number } | { kind: 'miss' };

/** Marcar de a a b: la palabra de la lista que ocupa exactamente esas casillas (en cualquier sentido). */
export function claim(s: SState, seat: number, a: number, b: number): ClaimResult {
  const cells = s.mode ? [a,b] : line(s, a, b);
  if (!cells || cells.length < 2) return { kind: 'miss' };
  const key = cells.join(',');
  const rev = [...cells].reverse().join(',');
  const index = s.words.findIndex((w) => {
    if (s.mode && s.mode !== 'partidas') return a === b && w.cells.includes(a);
    const k = w.cells.join(',');
    return k === key || k === rev;
  });
  if (index < 0) return { kind: 'miss' };
  if (s.words[index].by !== null) return { kind: 'taken', index };
  const t: SState = { ...s, words: s.words.map((w) => ({ ...w })), scores: [...s.scores], found: [...s.found], rev: s.rev + 1, misses: 0 };
  t.words[index].by = seat;
  t.scores[seat] += s.mode ? 1 : [...s.words[index].w].length * (s.gold && index === 0 ? 3 : 1);
  t.found[seat]++;
  return { kind: 'found', state: t, index };
}

export const remaining = (s: SState) => s.words.filter((w) => w.by === null).length;
export const finished = (s: SState) => remaining(s) === 0;
