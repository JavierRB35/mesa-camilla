import { describe, expect, it } from 'vitest';
import { THEMES } from '../src/games/sopa/words';
import { base, BONUS, candidates, create, guess, leaders, letters, machineGuess, nextWord, pool, shown, themeWords, type HState, type Level } from '../src/games/ahorcado/rules';

function rnd(seed: number): () => number {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}

const opts = { mode: 'turnos' as const, maxMiss: 6, theme: 'animales', length: 'todas' as const, rounds: 3 };
const withWord = (s: HState, word: string, themeName = 'Animales'): HState => ({ ...s, word, themeName });

describe('Ahorcado', () => {
  it('las tildes no cuentan y la Ñ es una letra aparte', () => {
    expect(base('Á')).toBe('A');
    expect(base('Ü')).toBe('U');
    expect(base('Ñ')).toBe('Ñ');
    let s = withWord(create(2, opts, 1), 'ÁGUILA');
    s = guess(s, 0, 'A') as HState;
    expect(shown(s).join('')).toContain('Á');
    expect(s.last).toEqual({ seat: 0, letter: 'A', hits: 2, delta: -1 });
    let t = withWord(create(2, opts, 1), 'CIGÜEÑA');
    t = guess(t, 0, 'N') as HState;
    expect(t.misses).toBe(1);
    t = guess(t, 1, 'Ñ') as HState;
    expect(t.last?.hits).toBe(1);
  });

  it('la palabra sale de los temas, con su tilde, y respeta corta o larga', () => {
    const all = Object.keys(THEMES).flatMap((k) => themeWords(k).map((w) => letters(w).join('')));
    for (const { word } of pool('variado', 'todas')) expect(all).toContain(letters(word).join(''));
    expect(pool('comida', 'corta').every((p) => p.word.length <= 5)).toBe(true);
    expect(pool('comida', 'larga').every((p) => p.word.length >= 7)).toBe(true);
    expect(pool('comida', 'todas').map((p) => p.word)).toContain('JAMÓN');
  });

  it('acertar suma por cada letra y sigue; fallar dibuja y pasa el turno; la vocal cuesta un punto', () => {
    let s = withWord(create(2, opts, 3), 'GALLINA');
    s = guess(s, 0, 'L') as HState;
    expect(s.scores).toEqual([2, 0]);
    expect(s.turn).toBe(0);
    s = guess(s, 0, 'A') as HState;
    expect(s.scores).toEqual([1, 0]);
    s = guess(s, 0, 'T') as HState;
    expect(s.misses).toBe(1);
    expect(s.turn).toBe(1);
    expect(guess(s, 1, 'L')).toBe('La L ya ha salido.');
    expect(guess(s, 0, 'R')).toBe('No es tu turno.');
  });

  it('quien descubre la última letra gana la palabra y el extra', () => {
    let s = withWord(create(2, opts, 3), 'OSO');
    s = guess(s, 0, 'S') as HState;
    s = guess(s, 0, 'O') as HState;
    expect(s.phase).toBe('round');
    expect(s.solvedBy).toBe(0);
    expect(s.scores[0]).toBe(1 - 1 + BONUS);
    expect(s.wins).toEqual([1, 0]);
    const n = nextWord(s) as HState;
    expect(n.round).toBe(2);
    expect(n.turn).toBe(1);
    expect(n.used).toEqual([]);
  });

  it('con todos los fallos gana la figura; todos a una cuenta las palabras salvadas', () => {
    let s = withWord({ ...create(1, { ...opts, mode: 'juntos', rounds: 2 }, 4), maxMiss: 6 }, 'OCA');
    for (const l of 'BDEFGH') s = guess(s, 0, l) as HState;
    expect(s.phase).toBe('round');
    expect(s.solvedBy).toBeNull();
    expect(s.lost).toBe(1);
    expect(s.scores).toEqual([0]);
    s = withWord(nextWord(s) as HState, 'PATO');
    for (const l of 'PATO') s = guess(s, 0, l) as HState;
    expect(s.phase).toBe('over');
    expect(s.wins[0]).toBe(1);
  });

  it('la máquina lista mira qué palabras del tema encajan', () => {
    let s = withWord(create(2, opts, 5), 'PERRO');
    s = guess(s, 0, 'R') as HState;
    s = guess(s, 0, 'E') as HState;
    expect(candidates(s)).toEqual(['PERRO']);
    expect(machineGuess(s, 0, 'maestro', rnd(1))).toBe('P');
  });

  for (const mode of ['turnos', 'juntos'] as const)
    for (const lv of ['paseo', 'tertulia', 'maestro'] as Level[])
      it(`una partida de máquinas (${mode}, ${lv}) acaba siempre`, () => {
        const R = rnd(mode.length * 13 + lv.length);
        let s = create(3, { mode, maxMiss: 8, theme: 'variado', length: 'todas', rounds: 5 }, 77 + lv.length);
        let steps = 0;
        while (s.phase !== 'over') {
          if (s.phase === 'round') s = nextWord(s) as HState;
          const r = guess(s, s.turn, machineGuess(s, s.turn, lv, R));
          if (typeof r === 'string') throw new Error(r);
          s = r;
          expect(++steps).toBeLessThan(200);
        }
        expect(s.round).toBe(5);
        expect(leaders(s).length).toBeGreaterThan(0);
      });
});

describe('Ahorcado · palabras de sobra', () => {
  it('cada tema tiene al menos 8 cortas y 8 largas, sin repetir', async () => {
    const { pool, themeWords } = await import('../src/games/ahorcado/rules');
    for (const key of Object.keys(THEMES)) {
      const all = themeWords(key);
      expect(new Set(all).size, key).toBe(all.length);
      const cortas = pool(key, 'corta');
      const largas = pool(key, 'larga');
      expect(cortas.length, `${key} cortas`).toBeGreaterThanOrEqual(8);
      expect(largas.length, `${key} largas`).toBeGreaterThanOrEqual(8);
      expect(cortas.every((p) => p.word.length <= 5)).toBe(true);
      expect(largas.every((p) => p.word.length >= 7)).toBe(true);
    }
  });
});
