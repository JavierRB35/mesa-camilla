import { places } from './escenas';
import { Rng } from '../../core/rng';
import type { SState, Word } from './rules';

export const objects =
  'Manzana Flor Cereza Zanahoria Uvas Plátano Pescado Huevo Pizza Helado Tarta Croissant Café Copa Leche Lámpara Reloj Llave Gafas Cámara Paraguas Libro Tijeras Martillo Imán Regalo Campana Guitarra Corona Ancla Bicicleta Coche Avión Barco Tren Cohete'.split(
    ' ',
  );
const pairs =
  'CAM-PANA VEN-TANA ZA-PATO MA-LETA ÁR-BOL PA-LOMA TE-JADO CO-NEJO GI-RAFA CA-MISA NA-RANJA PE-LOTA RE-LOJ CE-REZA BAR-CO PIN-CEL SO-PA LU-NA RA-TÓN RO-SAL TA-ZA BO-TELLA FI-DEO HO-JA VE-LA DA-DO PU-ERTA CUA-DRO BAN-DEJA LI-BRO JA-BÓN CA-MINO MO-CHILA ES-COBA LÁ-PIZ TO-MATE BA-LÓN'.split(
    ' ',
  );
export type Challenge = 'partidas' | 'mercado' | 'diferencias';

export function challenge(mode: Challenge, n: number, seed: number, scene?: string): SState {
  const rng = new Rng(seed);
  const items = rng.shuffle([...objects]);
  let cols = 6,
    rows = 6,
    grid = items;
  const words: Word[] = [];
  if (mode === 'partidas') {
    cols = rows = 4;
    grid = [];
    for (const pair of rng.shuffle([...pairs])) {
      const [a, b] = pair.split('-');
      if (grid.includes(a) || grid.includes(b)) continue;
      grid.push(a, b);
      words.push({ w: a + b, cells: [], by: null });
      if (words.length === 8) break;
    }
    const parts = [...grid];
    rng.shuffle(grid);
    words.forEach((w, i) => (w.cells = parts.slice(i * 2, i * 2 + 2).map((x) => grid.indexOf(x))));
  } else if (mode === 'mercado') {
    for (const w of rng.shuffle([...items]).slice(0, 10)) words.push({ w, cells: [grid.indexOf(w)], by: null });
  } else {
    cols = 8;
    rows = 4;
    grid = items.slice(0, 32).map((_, i) => items[Math.floor(i / 8) * 4 + (i % 4)]);
    for (const pos of rng.shuffle(Array.from({ length: 16 }, (_, i) => i)).slice(0, 7)) {
      const a = Math.floor(pos / 4) * 8 + (pos % 4);
      grid[a + 4] = items[16 + words.length];
      words.push({ w: 'Cambio ' + (words.length + 1), cells: [a, a + 4], by: null });
    }
  }
  return {
    mode,
    scene: mode === "partidas" ? undefined : places.find(p=>p===scene) ?? rng.pick(places),
    level: 'facil',
    theme: 'variado',
    cols,
    rows,
    grid,
    words,
    scores: Array(n).fill(0),
    found: Array(n).fill(0),
    turn: 0,
    rev: 0,
    rng: rng.seed,
    misses: 0,
  };
}
