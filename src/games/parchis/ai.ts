/**
 * Rivales de la máquina en el parchís (algoritmos clásicos, sin IA):
 *  - Paseo: al azar entre las legales, evitando comer.
 *  - Tertulia: heurística (comer +, meta/seguro +, quedar a tiro −, romper la barrera −).
 *  - Maestro: lo mismo más el valor esperado de la respuesta de cada rival sobre su dado
 *    (expectimax a 2 niveles) y premio por levantar barreras delante de los rivales.
 */
import type { Level } from '../../core/players';
import { Rng } from '../../core/rng';
import { apply, isSafe, legalMoves, locOf, metaOf, occupancy, type Move, type PState } from './rules';

function squareNum(loc: string): number {
  return loc.startsWith('r') ? Number(loc.slice(1)) : -1;
}

/** Probabilidad (0–1) de que alguna ficha rival pueda comer la ficha que está en `loc` en su próximo turno. */
function danger(s: PState, seat: number, loc: string): number {
  const sq = squareNum(loc);
  if (sq < 0 || isSafe(sq, s.R)) return 0;
  let p = 0;
  s.pieces.forEach((ps, o) => {
    if (o === seat || s.partner[seat] === o || s.winners.includes(o)) return;
    ps.forEach((prog) => {
      if (prog < 0 || prog > s.R - 5) return;
      const from = squareNum(locOf(s.arms[o], prog, s.R));
      const dist = (sq - from + s.R) % s.R;
      // Sin cruzar su entrada al pasillo.
      if (dist >= 1 && dist <= 7 && prog + dist <= s.R - 5) p += dist === 7 ? 1 / 6 : 1 / 6;
    });
  });
  return Math.min(1, p);
}

function evalState(s: PState, seat: number): number {
  const meta = metaOf(s);
  let v = 0;
  const occ = occupancy(s);
  const mine = [seat, ...(s.partner[seat] >= 0 ? [s.partner[seat]] : [])];
  s.pieces.forEach((ps, o) => {
    const sign = mine.includes(o) ? 1 : -0.6;
    ps.forEach((prog) => {
      if (prog < 0) return void (v -= 30 * sign);
      if (prog >= meta) return void (v += (120 + 20) * sign);
      v += (prog * 1.0 + (prog > s.R - 5 ? 25 : 0)) * sign;
      if (mine.includes(o)) {
        const loc = locOf(s.arms[o], prog, s.R);
        v -= danger(s, o, loc) * (prog + 30);
        const sq = squareNum(loc);
        if (sq > 0 && isSafe(sq, s.R)) v += 6;
        const here = occ.get(loc);
        if (here && here.length === 2 && here[0][0] === here[1][0]) v += 8;
      }
    });
  });
  return v;
}

function heuristic(s: PState, m: Move): number {
  const { state } = apply(s, m);
  let v = evalState(state, m.seat) - evalState(s, m.seat);
  if (m.capture) v += 60;
  if (m.meta) v += 40;
  if (m.exit) v += 25;
  // Romper la propia barrera: un poco peor.
  const occ = occupancy(s);
  const fromLoc = locOf(s.arms[m.owner], m.from, s.R);
  const here = occ.get(fromLoc);
  if (here && here.length === 2 && here[0][0] === here[1][0]) v -= 10;
  return v;
}

/** Barreras que estorban a los rivales que vienen detrás (solo Maestro). */
function blockValue(s: PState, seat: number): number {
  let v = 0;
  const occ = occupancy(s);
  for (const [loc, arr] of occ) {
    if (arr.length !== 2 || arr[0][0] !== seat || arr[1][0] !== seat) continue;
    const sq = squareNum(loc);
    if (sq < 0) continue;
    s.pieces.forEach((ps, o) => {
      if (o === seat || s.partner[seat] === o) return;
      ps.forEach((prog) => {
        if (prog < 0 || prog > s.R - 5) return;
        const from = squareNum(locOf(s.arms[o], prog, s.R));
        const dist = (sq - from + s.R) % s.R;
        if (dist >= 1 && dist <= 12) v += 6;
      });
    });
  }
  return v;
}

export function chooseMove(s: PState, level: Level, seed = Date.now()): Move | null {
  const moves = legalMoves(s);
  if (!moves.length) return null;
  if (moves.length === 1) return moves[0];
  const rng = new Rng(seed);
  if (level === 'paseo') {
    const calm = moves.filter((m) => !m.capture);
    return rng.pick(calm.length ? calm : moves);
  }
  let best = moves[0];
  let bestV = -Infinity;
  for (const m of moves) {
    let v = heuristic(s, m) + rng.float() * 0.5;
    if (level === 'maestro') {
      const after = apply(s, m).state;
      v += blockValue(after, m.owner) - blockValue(s, m.owner);
      // Valor esperado de la mejor respuesta del siguiente rival a cada dado.
      if (after.phase === 'roll' && after.turn !== s.turn) {
        let exp = 0;
        for (let d = 1; d <= 6; d++) {
          const t: PState = { ...after, phase: 'move', dice: [d], rolled: [d], bonus: 0 };
          const replies = legalMoves(t);
          let worst = 0;
          for (const r of replies) if (r.capture && (r.capture[0] === m.seat || r.capture[0] === s.partner[m.seat])) worst = Math.max(worst, 40);
          exp += worst / 6;
        }
        v -= exp;
      }
    }
    if (v > bestV) {
      bestV = v;
      best = m;
    }
  }
  return best;
}
