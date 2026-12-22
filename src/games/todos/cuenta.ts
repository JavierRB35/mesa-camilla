/**
 * La cuenta de la vieja: una rejilla de números y un objetivo; se tocan dos que sumen el objetivo.
 * Los números son distintos y nunca sale la mitad del objetivo, así cada número tiene un único
 * compañero y el tablero siempre se resuelve entero (hoja de ruta 9.5).
 */
import type { Rng } from '../../core/rng';
import type { Board } from './rules';

export type CuentaLevel = 'facil' | 'media' | 'dificil';

export const CUENTA: Record<CuentaLevel, { targets: number[]; pairs: number; cols: number; rows: number; min: number }> = {
  facil: { targets: [10, 12, 15], pairs: 5, cols: 5, rows: 2, min: 0 },
  media: { targets: [20, 25, 30, 40], pairs: 8, cols: 4, rows: 4, min: 1 },
  dificil: { targets: [50, 75, 100], pairs: 10, cols: 5, rows: 4, min: 1 },
};

export function cuentaBoard(level: string, _round: number, rng: Rng): Board {
  const L = CUENTA[(level in CUENTA ? level : 'facil') as CuentaLevel];
  const target = rng.pick(L.targets);
  const halves: number[] = [];
  for (let a = L.min; a * 2 < target; a++) halves.push(a);
  const chosen = rng.shuffle(halves).slice(0, L.pairs);
  const nums = rng.shuffle(chosen.flatMap((a) => [a, target - a]));
  const at = (v: number) => nums.indexOf(v);
  return {
    cols: L.cols,
    rows: L.rows,
    tiles: nums.map(String),
    groups: chosen.map((a) => [at(a), at(target - a)]),
    goal: `Suman ${target}`,
  };
}

/** El objetivo de un tablero («Suman 20» → 20). */
export const targetOf = (goal: string) => Number(goal.replace(/\D+/g, ''));
