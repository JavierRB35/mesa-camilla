import { describe, expect, it } from 'vitest';
import { compare, create, evaluate, handText, keepPlan, roll, shouldStand, stand, toggle, type PState } from '../src/games/poker/rules';

const S = (x: PState | string): PState => {
  if (typeof x === 'string') throw new Error(x);
  return x;
};

describe('Póker de dados', () => {
  it('valora y ordena las jugadas', () => {
    expect(evaluate([5, 5, 5, 5, 5]).kind).toBe(7);
    expect(evaluate([4, 4, 4, 4, 0]).kind).toBe(6);
    expect(evaluate([4, 4, 4, 0, 0]).kind).toBe(5);
    expect(evaluate([1, 2, 3, 4, 5]).kind).toBe(4);
    expect(evaluate([0, 1, 2, 3, 4]).kind).toBe(4);
    expect(evaluate([3, 3, 3, 0, 1]).kind).toBe(3);
    expect(evaluate([3, 3, 1, 1, 0]).kind).toBe(2);
    expect(evaluate([3, 3, 1, 2, 0]).kind).toBe(1);
    expect(evaluate([0, 1, 2, 3, 5]).kind).toBe(0);
    expect(compare(evaluate([4, 4, 4, 0, 0]), evaluate([3, 3, 3, 5, 5]))).toBeGreaterThan(0);
    expect(compare(evaluate([1, 2, 3, 4, 5]), evaluate([0, 1, 2, 3, 4]))).toBeGreaterThan(0);
    expect(compare(evaluate([5, 5, 0, 1, 2]), evaluate([5, 5, 0, 1, 3]))).toBeLessThan(0);
    expect(compare(evaluate([5, 5, 0, 1, 2]), evaluate([2, 1, 0, 5, 5]))).toBe(0);
    expect(handText([4, 4, 4, 0, 0])).toBe('Full de reyes y negros');
    expect(handText([1, 2, 3, 4, 5])).toBe('Escalera mayor');
  });

  it('tres tiradas como mucho, apartando dados, y se reparte la mano', () => {
    let s = create(2, 2, 3, 42);
    expect(roll(s)).not.toBeTypeOf('string');
    expect(stand(s)).toBeTypeOf('string');
    s = S(roll(s));
    const kept = s.dice[0];
    s = S(toggle(s, 0));
    s = S(roll(s));
    expect(s.dice[0]).toBe(kept);
    s = S(roll(s));
    expect(roll(s)).toBeTypeOf('string');
    s = S(stand(s));
    expect(s.turn).toBe(1);
    s = S(stand(S(roll(s))));
    expect(s.mano).toBe(2);
    expect(s.starter).toBe(1);
    expect(s.last?.winners.length).toBeGreaterThan(0);
    expect(s.wins.reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
  });

  it('acaba al llegar a las manos pactadas con un solo líder', () => {
    let s = create(2, 1, 1, 7);
    for (let k = 0; k < 20 && s.phase === 'play'; k++) s = S(stand(S(roll(s))));
    expect(s.phase).toBe('over');
    expect(Math.max(...s.wins)).toBeGreaterThanOrEqual(1);
    expect(s.wins.filter((w) => w === Math.max(...s.wins)).length).toBe(1);
  });

  it('la máquina guarda lo bueno y se planta con jugada alta', () => {
    expect(keepPlan([4, 4, 0, 1, 2], 'tertulia', Math.random)).toEqual([true, true, false, false, false]);
    expect(keepPlan([1, 2, 3, 4, 4], 'tertulia', Math.random).filter(Boolean).length).toBe(4);
    const s = { ...create(2, 3, 3, 1), dice: [4, 4, 4, 0, 0], rolls: 1 };
    expect(shouldStand(s, 'maestro')).toBe(true);
  });
});
