/**
 * Cada oveja con su pareja: una rejilla de dibujos donde casi todos están repetidos dos veces y
 * unos pocos están sueltos. Se tocan los dos iguales (hoja de ruta 9.5). Los dibujos son los del
 * mercadillo; cada dibujo sale como mucho dos veces, así que cada pareja es única.
 */
import type { Rng } from '../../core/rng';
import { objects } from '../sopa/retos';
import type { Board } from './rules';

export type OvejaLevel = 'facil' | 'media' | 'dificil';

export const OVEJA: Record<OvejaLevel, { pairs: number; loose: number; cols: number; rows: number }> = {
  facil: { pairs: 5, loose: 2, cols: 4, rows: 3 },
  media: { pairs: 6, loose: 4, cols: 4, rows: 4 },
  dificil: { pairs: 8, loose: 4, cols: 5, rows: 4 },
};

export function ovejaBoard(level: string, _round: number, rng: Rng): Board {
  const L = OVEJA[(level in OVEJA ? level : 'facil') as OvejaLevel];
  const pick = rng.shuffle([...objects]).slice(0, L.pairs + L.loose);
  const twins = pick.slice(0, L.pairs);
  const tiles = rng.shuffle([...twins, ...twins, ...pick.slice(L.pairs)]);
  const groups = twins.map((t) => tiles.flatMap((x, i) => (x === t ? [i] : [])));
  return { cols: L.cols, rows: L.rows, tiles, groups, goal: `Busca las ${L.pairs} parejas` };
}

/** Cuántas veces sale un dibujo en el tablero (1: está suelto). */
export const copies = (tiles: string[], t: string) => tiles.filter((x) => x === t).length;
