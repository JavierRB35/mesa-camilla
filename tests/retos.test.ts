import { expect, it } from 'vitest';
import { challenge } from '../src/games/sopa/retos';
import { claim, create, finished } from '../src/games/sopa/rules';

for (const mode of ['partidas', 'mercado', 'diferencias'] as const) {
  it(mode + ' admite seis jugadores y cada acierto puntúa una sola vez', () => {
    for (let seed = 1; seed <= 30; seed++) {
      let state = challenge(mode, 6, seed);
      expect(state.words.length).toBe(mode === 'partidas' ? 8 : mode === 'mercado' ? 10 : 7);
      for (const [i, word] of state.words.entries()) {
        const [a, b] = word.cells;
        if (mode === 'diferencias') expect(state.grid[a]).not.toBe(state.grid[b]);
        if (mode === 'partidas') expect(state.grid[a] + state.grid[b]).toBe(word.w);
        const end = mode === 'partidas' ? b : a;
        const result = claim(state, i % 6, a, end);
        if (result.kind !== 'found') throw Error('Acierto rechazado');
        state = result.state;
        expect(claim(state, (i + 1) % 6, a, end).kind).toBe('taken');
      }
      expect(finished(state)).toBe(true);
      expect(state.scores.reduce((a, b) => a + b)).toBe(state.words.length);
    }
  });
}
it('la estrella triplica la puntuación en los nuevos temas', () => {
  for (const theme of ['viaje', 'mar']) {
    const s = create(6, 'dificil', theme, 45);
    const w = s.words[0];
    const r = claim({ ...s, gold: true }, 0, w.cells[0], w.cells.at(-1)!);
    expect(r.kind === 'found' && r.state.scores[0]).toBe(w.w.length * 3);
  }
});

for (const scene of ['plaza', 'cocina', 'tienda']) {
  it(scene + ' mantiene siete diferencias en posiciones equivalentes', () => {
    const state = challenge('diferencias', 6, 42, scene);
    expect(state.scene).toBe(scene);
    expect(challenge('mercado', 6, 42, scene).scene).toBe(scene);
    const changed = state.grid.flatMap((item, i) =>
      i % 8 < 4 && item !== state.grid[i + 4] ? [[i, i + 4]] : []);
    expect(changed).toHaveLength(7);
    expect(changed).toEqual(expect.arrayContaining(state.words.map(w => w.cells)));
  });
}
