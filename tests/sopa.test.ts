import { describe, expect, it } from 'vitest';
import { claim, create, LEVELS, line, type Level } from '../src/games/sopa/rules';

describe('Sopa de letras', () => {
  for (const level of ['facil', 'media', 'dificil'] as Level[])
    it(`genera una sopa ${level} correcta`, () => {
      for (let seed = 1; seed < 25; seed++) {
        const s = create(2, level, 'variado', seed);
        const L = LEVELS[level];
        expect(s.grid).toHaveLength(L.cols * L.rows);
        expect(s.words).toHaveLength(L.count);
        expect(s.grid.every((c) => c.length === 1)).toBe(true);
        for (const w of s.words) {
          // Se lee en la rejilla, en línea recta y en una dirección permitida.
          expect(w.cells.map((i) => s.grid[i]).join('')).toBe(w.w);
          const a = w.cells[0];
          const b = w.cells[1];
          const d: [number, number] = [Math.sign((b % L.cols) - (a % L.cols)), Math.sign(Math.floor(b / L.cols) - Math.floor(a / L.cols))];
          expect(L.dirs.some(([x, y]) => x === d[0] && y === d[1])).toBe(true);
          expect(line(s, w.cells[0], w.cells[w.cells.length - 1])).toEqual(w.cells);
        }
      }
    });

  it('con la misma semilla sale la misma sopa', () => {
    expect(create(1, 'media', 'comida', 7)).toEqual(create(1, 'media', 'comida', 7));
    expect(create(1, 'media', 'comida', 7).grid).not.toEqual(create(1, 'media', 'comida', 8).grid);
  });

  it('marca la palabra en cualquier sentido, una sola vez', () => {
    const s = create(2, 'facil', 'animales', 3);
    const w = s.words[0];
    expect(claim(s, 0, w.cells[0], w.cells[1]).kind).toBe('miss');
    const r = claim(s, 1, w.cells[w.cells.length - 1], w.cells[0]);
    expect(r.kind).toBe('found');
    if (r.kind !== 'found') return;
    expect(r.state.words[0].by).toBe(1);
    expect(r.state.scores[1]).toBe([...w.w].length);
    expect(claim(r.state, 0, w.cells[0], w.cells[w.cells.length - 1]).kind).toBe('taken');
  });
});
