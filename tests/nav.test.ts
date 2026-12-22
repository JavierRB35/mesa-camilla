import { describe, expect, it } from 'vitest';
import { pickNext, type Box } from '../src/ui/nav';

/** Rejilla de casillas que se tocan, con la enfocada un 8 % más grande (como en la tele). */
function wrongMoves(cols: number, rows: number, size: number): number {
  const box = (i: number, grow = 0): Box => {
    const g = size * grow;
    return { x: (i % cols) * size - g / 2, y: Math.floor(i / cols) * size - g / 2, w: size + g, h: size + g };
  };
  let bad = 0;
  for (const grow of [0, 0.08])
    for (let i = 0; i < cols * rows; i++) {
      const cands = Array.from({ length: cols * rows }, (_, id) => ({ id, box: box(id) })).filter((c) => c.id !== i);
      const moves: [[number, number], number, boolean][] = [
        [[0, 1], i + cols, i + cols < cols * rows],
        [[0, -1], i - cols, i >= cols],
        [[1, 0], i + 1, i % cols < cols - 1],
        [[-1, 0], i - 1, i % cols > 0],
      ];
      for (const [d, want, ok] of moves) if (ok && pickNext(box(i, grow), d, cands) !== want) bad++;
    }
  return bad;
}

describe('flechas del mando', () => {
  it.each([
    ['Palabras partidas', 4, 4, 233],
    ['Hundir la flota', 10, 10, 80],
    ['Sopa fácil', 10, 8, 106],
    ['Sopa difícil', 16, 12, 66],
  ])('%s: cada pulsación mueve una casilla en línea recta', (_, cols, rows, size) => {
    expect(wrongMoves(cols, rows, size)).toBe(0);
  });

  it('de una fila ancha a los botones de abajo sigue yendo al primero', () => {
    const row = { x: 0, y: 0, w: 1700, h: 100 };
    const cands = [0, 1, 2].map((id) => ({ id, box: { x: id * 600, y: 140, w: 400, h: 100 } }));
    expect(pickNext(row, [0, 1], cands)).toBe(0);
  });
});
