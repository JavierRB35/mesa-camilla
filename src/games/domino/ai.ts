/**
 * Máquina del dominó (reglas a mano, sin IA). Solo usa información pública: su mano, las fichas
 * jugadas y con qué números ha pasado cada uno. Nunca mira las manos ajenas.
 */
import type { Level } from '../../core/players';
import { Rng } from '../../core/rng';
import { apply, ends, isDouble, legalMoves, pips, tileA, tileB, type DomMove, type MState } from './rules';

export function chooseMove(s: MState, level: Level, seed = Date.now()): DomMove {
  const moves = legalMoves(s);
  if (moves.length === 1 || moves[0].t !== 'play') return moves[0];
  const rng = new Rng(seed);
  if (level === 'paseo') return rng.pick(moves);
  const seat = s.turn;
  const hand = s.hands[seat];
  const count = (v: number, h: number[]) => h.filter((t) => tileA(t) === v || tileB(t) === v).length;
  let best = moves[0];
  let bestV = -Infinity;
  for (const m of moves) {
    if (m.t !== 'play') continue;
    let v = pips(m.tile) * 2 + (isDouble(m.tile) ? 8 : 0);
    const rest = hand.filter((t) => t !== m.tile);
    const after = apply(s, m);
    const e = ends(after);
    if (e) {
      // Conservar variedad: que me queden fichas para los extremos que dejo.
      v += (count(e[0], rest) + count(e[1], rest)) * 3;
      if (level === 'maestro') {
        const next = (seat + 1) % s.n;
        const partner = s.teamOf.findIndex((t, i) => i !== seat && t === s.teamOf[seat]);
        // Bloquear al siguiente rival con los números que le faltan.
        if (s.teamOf[next] !== s.teamOf[seat]) for (const x of e) if (s.lacks[next].includes(x)) v += 12;
        // No dejarle a mi pareja números con los que ya pasó.
        if (partner >= 0) for (const x of e) if (s.lacks[partner].includes(x)) v -= 10;
        // Contar fichas: si de un número ya han salido casi todas, es un extremo seguro para cerrar.
        const played = s.line.map((p) => p.tile);
        for (const x of e) {
          const out = played.filter((t) => tileA(t) === x || tileB(t) === x).length + count(x, rest);
          if (out >= s.top) v += 4;
        }
      }
    }
    v += rng.float();
    if (v > bestV) {
      bestV = v;
      best = m;
    }
  }
  return best;
}
