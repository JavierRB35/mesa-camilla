/**
 * Máquina de las damas: minimax con poda alfa-beta (algoritmo clásico, sin IA).
 * Paseo: al azar. Tertulia: profundidad 3. Maestro: profundización iterativa hasta 8 con límite de tiempo.
 */
import type { Level } from '../../core/players';
import { Rng } from '../../core/rng';
import { apply, evaluate, legalMoves, type DMove, type DState } from './rules';

function search(s: DState, depth: number, alpha: number, beta: number, side: 0 | 1, deadline: number, stats: { nodes: number; timeout: boolean }): number {
  stats.nodes++;
  if ((stats.nodes & 255) === 0 && Date.now() > deadline) stats.timeout = true;
  if (stats.timeout) return 0;
  if (depth <= 0 || s.result !== -1) return evaluate(s, side);
  const moves = legalMoves(s);
  // Las capturas primero: poda mejor.
  moves.sort((a, b) => b.caps.length - a.caps.length);
  if (s.turn === side) {
    let v = -Infinity;
    for (const m of moves) {
      v = Math.max(v, search(apply(s, m), depth - 1, alpha, beta, side, deadline, stats));
      alpha = Math.max(alpha, v);
      if (alpha >= beta) break;
    }
    return v;
  }
  let v = Infinity;
  for (const m of moves) {
    v = Math.min(v, search(apply(s, m), depth - 1, alpha, beta, side, deadline, stats));
    beta = Math.min(beta, v);
    if (alpha >= beta) break;
  }
  return v;
}

export function chooseMove(s: DState, level: Level, seed = Date.now(), timeMs = 500): DMove | null {
  const moves = legalMoves(s);
  if (!moves.length) return null;
  const rng = new Rng(seed);
  if (moves.length === 1) return moves[0];
  if (level === 'paseo') return rng.pick(moves);
  const side = s.turn;
  const maxDepth = level === 'tertulia' ? 3 : 8;
  const deadline = Date.now() + (level === 'tertulia' ? 2000 : timeMs);
  let best: DMove = moves[0];
  for (let depth = 1; depth <= maxDepth; depth++) {
    const stats = { nodes: 0, timeout: false };
    let bestV = -Infinity;
    let cand: DMove[] = [];
    // El mejor de la vuelta anterior, primero.
    const ordered = [best, ...moves.filter((m) => m !== best)];
    for (const m of ordered) {
      const v = search(apply(s, m), depth - 1, -Infinity, Infinity, side, deadline, stats);
      if (stats.timeout) break;
      if (v > bestV) {
        bestV = v;
        cand = [m];
      } else if (v === bestV) cand.push(m);
    }
    if (stats.timeout) break;
    best = cand.length ? rng.pick(cand) : best;
    if (Math.abs(bestV) > 50000) break;
  }
  return best;
}
