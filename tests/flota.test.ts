import { describe, expect, it } from 'vitest';
import { create, fire, FLEET, machineShot, place, randomFleet, rng, shipCells, validFleet, type FState, type Level } from '../src/games/flota/rules';

const ok = (r: FState | string) => {
  expect(typeof r).not.toBe('string');
  return r as FState;
};

describe('Hundir la flota', () => {
  it('flotas al azar válidas, con y sin tocarse', () => {
    for (let seed = 1; seed < 30; seed++) {
      for (const touch of [true, false]) {
        const f = randomFleet(rng(seed), touch);
        expect(f.map((x) => x.length)).toEqual(FLEET);
        expect(validFleet(f, touch)).toBe(true);
      }
    }
  });

  it('rechaza flotas mal puestas', () => {
    const f = randomFleet(rng(3), false);
    expect(validFleet(f.slice(1), false)).toBe(false);
    const bent = f.map((x) => [...x]);
    bent[0] = [0, 1, 2, 12];
    expect(validFleet(bent, true)).toBe(false);
    // Dos barcos pegados no valen sin la variante de tocarse.
    const touching = [shipCells(0, 4, false)!, shipCells(10, 3, false)!, ...randomFleet(rng(5), false).slice(2)];
    expect(validFleet(touching, false)).toBe(false);
  });

  it('tocado, hundido, repetir y fin', () => {
    let s = create(true, true, 1);
    const a = randomFleet(rng(1), true);
    const b = randomFleet(rng(2), true);
    s = ok(place(s, 0, a));
    expect(s.phase).toBe('place');
    s = ok(place(s, 1, b));
    expect(s.phase).toBe('play');
    const big = b[0];
    s = ok(fire(s, 0, big[0]));
    expect(s.last!.res).toBe('tocado');
    expect(s.turn).toBe(0);
    expect(fire(s, 0, big[0])).toBeTypeOf('string');
    for (const c of big.slice(1)) s = ok(fire(s, 0, c));
    expect(s.last!.res).toBe('hundido');
    for (const ship of b.slice(1)) for (const c of ship) s = ok(fire(s, 0, c));
    expect(s.phase).toBe('over');
    expect(s.winner).toBe(0);
  });

  it('la máquina siempre termina, y el maestro gana más que el paseo', () => {
    const turns = (level: Level) => {
      let total = 0;
      for (let seed = 1; seed <= 12; seed++) {
        let s = create(false, false, seed);
        s = ok(place(s, 0, randomFleet(rng(seed), false)));
        s = ok(place(s, 1, randomFleet(rng(seed + 100), false)));
        const r = rng(seed * 7);
        let n = 0;
        while (s.phase === 'play' && n < 200) {
          s = { ...s, turn: 0 };
          s = ok(fire(s, 0, machineShot(s, 0, level, r)));
          n++;
        }
        expect(s.phase).toBe('over');
        total += n;
      }
      return total / 12;
    };
    const paseo = turns('paseo');
    const maestro = turns('maestro');
    expect(maestro).toBeLessThan(paseo - 15);
  });
});
