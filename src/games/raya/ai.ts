/**
 * Máquina del cuatro en raya: minimax alfa-beta con tabla de transposición (algoritmo clásico).
 * Con tres lados, «paranoico»: los otros dos juegan contra la máquina.
 * Paseo: profundidad 1 con azar. Tertulia: 4. Maestro: hasta 10 con límite de tiempo.
 */
import type { Level } from '../../core/players';
import { Rng } from '../../core/rng';
import { apply, evaluate, legalMoves, type RState } from './rules';

function order(s: RState, ms: number[]): number[] {
  const mid = (s.gravity ? s.cols : s.cols * s.rows) / 2 - 0.5;
  return [...ms].sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
}

export function chooseMove(s: RState, level: Level, seed = Date.now(), timeMs = 500): number | null {
  const moves = legalMoves(s);
  if (!moves.length) return null;
  const rng = new Rng(seed);
  const side = s.turn;
  if (level === 'paseo') {
    // Gana si lo ve a la primera; si no, casi al azar (con algo de preferencia por el centro).
    for (const m of moves) if (apply(s, m).winner === side) return m;
    return rng.float() < 0.5 ? rng.pick(moves) : order(s, moves)[rng.int(Math.min(3, moves.length))];
  }
  const maxDepth = level === 'tertulia' ? 4 : s.gravity ? 10 : 9;
  const deadline = Date.now() + (level === 'tertulia' ? 1500 : timeMs);
  const tt = new Map<string, { d: number; v: number }>();
  let timeout = false;
  let nodes = 0;
  const search = (t: RState, depth: number, alpha: number, beta: number): number => {
    if ((++nodes & 1023) === 0 && Date.now() > deadline) timeout = true;
    if (timeout) return 0;
    if (depth === 0 || t.winner !== -1) return evaluate(t, side);
    const k = t.cells.join('') + t.turn;
    const hit = tt.get(k);
    if (hit && hit.d >= depth) return hit.v;
    const ms = order(t, legalMoves(t));
    let v: number;
    if (t.turn === side) {
      v = -Infinity;
      for (const m of ms) {
        v = Math.max(v, search(apply(t, m), depth - 1, alpha, beta));
        alpha = Math.max(alpha, v);
        if (alpha >= beta) break;
      }
    } else {
      v = Infinity;
      for (const m of ms) {
        v = Math.min(v, search(apply(t, m), depth - 1, alpha, beta));
        beta = Math.min(beta, v);
        if (alpha >= beta) break;
      }
    }
    if (!timeout && v > alpha - 1e9) tt.set(k, { d: depth, v });
    return v;
  };
  let best = order(s, moves)[0];
  for (let depth = 1; depth <= maxDepth; depth++) {
    tt.clear();
    let bestV = -Infinity;
    let cand: number[] = [];
    for (const m of [best, ...order(s, moves).filter((x) => x !== best)]) {
      const v = search(apply(s, m), depth - 1, -Infinity, Infinity);
      if (timeout) break;
      if (v > bestV) {
        bestV = v;
        cand = [m];
      } else if (v === bestV) cand.push(m);
    }
    if (timeout) break;
    best = cand.length ? cand[rng.int(cand.length)] : best;
    if (Math.abs(bestV) > 5e5) break;
  }
  return best;
}
