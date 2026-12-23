/** Qué ficha mueve la máquina en la Oca de varias fichas. Reglas de andar por casa, sin mirar lejos. */
import { Rng } from '../../core/rng';
import type { Level } from '../../core/players';
import { barriers, move, moves, type OMove, type OState } from './rules';

/** Cuánto le gusta una jugada: avanzar, repetir tirada y hacer barrera; nada de pozos. */
function score(s: OState, m: OMove): number {
  const side = s.turn;
  const r = move(s, m.piece).state;
  if (r.winner === side) return 1000;
  const end = r.pos[side][m.piece];
  let v = end - m.from;
  if (end === 63) v += 40;
  if (r.turn === side && r.phase === 'roll') v += 12;
  const w = r.wait[side][m.piece];
  if (w < 0) v -= 30;
  else if (w > 0) v -= 6 * w;
  const before = [...barriers(s).values()].filter((x) => x === side).length;
  const after = [...barriers(r).values()].filter((x) => x === side).length;
  v += (after - before) * 8;
  // Mejor no dejar atrás a las rezagadas.
  v -= m.from / 20;
  return v;
}

export function chooseMove(s: OState, level: Level, seed: number): OMove | null {
  const ms = moves(s);
  if (!ms.length) return null;
  const rng = new Rng(seed);
  if (level === 'paseo' || (level === 'tertulia' && rng.float() < 0.25)) return ms[Math.floor(rng.float() * ms.length)];
  return ms.map((m) => ({ m, v: score(s, m) })).sort((a, b) => b.v - a.v)[0].m;
}
