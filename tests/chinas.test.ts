import { describe, expect, it } from 'vitest';
import { apply, arrived, cellAt, CELLS, create, legalMoves, machineMove, movesFrom, NEXT, POINTS, pointOf, type CState, type Level } from '../src/games/chinas/rules';

function rng(seed: number): () => number {
  let x = seed >>> 0 || 1;
  return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

function empty(n = 2): CState {
  const s = create(n);
  return { ...s, board: s.board.map(() => -1) };
}

describe('Damas chinas', () => {
  it('estrella de 121 agujeros con seis puntas de 10', () => {
    expect(CELLS.length).toBe(121);
    for (const p of POINTS) expect(p.length).toBe(10);
    expect(CELLS.filter((_, i) => pointOf(i) === -1).length).toBe(61);
    const s = create(6);
    for (let seat = 0; seat < 6; seat++) expect(s.board.filter((o) => o === seat).length).toBe(10);
  });

  it('pasos y saltos encadenados', () => {
    const s = empty();
    const a = cellAt(0, 0);
    s.board[a] = 0;
    expect(movesFrom(s, a).length).toBe(6);
    s.board[cellAt(1, 0)] = 1;
    s.board[cellAt(3, 0)] = 0;
    const ms = movesFrom(s, a);
    const far = ms.find((m) => m.to === cellAt(4, 0));
    expect(far?.path).toEqual([cellAt(2, 0), cellAt(4, 0)]);
    expect(ms.some((m) => m.to === cellAt(1, 0))).toBe(false);
  });

  it('gana al llenar la punta de enfrente; la ficha que entra ya no sale', () => {
    const s = empty();
    const goal = POINTS[0];
        // El hueco que falta, en el borde de la punta, y una ficha justo fuera.
    const last = goal.find((i) => NEXT[i].some((x) => x >= 0 && pointOf(x) === -1))!;
    s.board[last] = -1;
    goal.filter((i) => i !== last).forEach((i) => (s.board[i] = 0));
    const from = NEXT[last].find((x) => x >= 0 && pointOf(x) === -1)!;
    s.board[from] = 0;
    expect(arrived(s, 0)).toBe(false);
    const r = apply(s, { from, to: last, path: [last] });
    expect(typeof r).toBe('object');
    expect((r as CState).winner).toBe(0);
    const inside = goal.find((i) => i !== last)!;
    expect(movesFrom(s, inside).every((m) => pointOf(m.to) === 0)).toBe(true);
  });

  it('la máquina acaba las partidas a 2, 3, 4 y 6', () => {
    const levels: Level[] = ['maestro', 'tertulia', 'paseo'];
    for (const n of [2, 3, 4, 6]) {
      let s = create(n, 0, n);
      const r = rng(n * 7);
      for (let k = 0; k < 4000 && s.winner === null; k++) {
        const m = machineMove(s, levels[s.turn % 3], r, 50);
        expect(m).not.toBeNull();
        const t = apply(s, m!);
        expect(typeof t).toBe('object');
        s = t as CState;
        expect(s.board.filter((o) => o >= 0).length).toBe(10 * n);
      }
      expect(s.winner).not.toBeNull();
      expect(s.moves).toBeLessThan(300 * n);
      expect(legalMoves(create(n)).length).toBeGreaterThan(0);
    }
  });
});
