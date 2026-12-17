import { describe, expect, it } from 'vitest';
import { allClaims, beats, challenge, classify, confirm, correct, create, expose, hide, look, matches, nextRound, propose, rank, roll, rollAll, type Claim, type MState } from '../src/games/mentiroso/rules';

const ok = (r: MState | string): MState => {
  if (typeof r === 'string') throw new Error(r);
  return r;
};
const F = { n: 0, t: 1, J: 2, Q: 3, K: 4, A: 5 };
const set = (s: MState, faces: number[]): MState => ({ ...s, dice: faces.map((face) => ({ face, visible: false, rolled: false })) });

describe('El Mentiroso · jugadas', () => {
  it('cuenta las 7.776 tiradas por clase (oráculo de la guía)', () => {
    const count: Record<string, number> = {};
    const truths = new Set<string>();
    for (let i = 0; i < 6 ** 5; i++) {
      const faces = [0, 1, 2, 3, 4].map((k) => Math.floor(i / 6 ** k) % 6);
      const c = classify(faces);
      const key = c ? String(c.kind) : 'nada';
      count[key] = (count[key] ?? 0) + 1;
      if (c) truths.add(JSON.stringify(c));
    }
    expect(count).toEqual({ nada: 720, 0: 3600, 1: 1800, 2: 1200, 3: 150, 4: 150, 5: 150, 6: 6 });
    expect(truths.size).toBe(111);
    expect(allClaims()).toHaveLength(117);
  });

  it('la coincidencia es exacta', () => {
    expect(matches({ kind: 2, a: F.K, b: F.Q }, [F.K, F.K, F.K, F.A, F.n])).toBe(false);
    expect(matches({ kind: 1, a: F.K, b: F.J }, [F.J, F.K, F.n, F.J, F.K])).toBe(true);
    expect(matches({ kind: 2, a: F.K, b: F.J }, [F.K, F.K, F.K, F.J, F.J])).toBe(false);
    expect(classify([F.K, F.K, F.K, F.J, F.J])).toEqual({ kind: 4, a: F.K, b: F.J });
    expect(classify([F.J, F.J, F.J, F.K, F.K])).toEqual({ kind: 3, a: F.J, b: F.K });
    expect(classify([0, 1, 2, 3, 4])).toBeNull();
  });

  it('todo full mayor supera a todo full menor', () => {
    const low: Claim = { kind: 3, a: F.K, b: F.A };
    const high: Claim = { kind: 4, a: F.t, b: F.n };
    expect(beats(high, low)).toBe(true);
    expect(rank({ kind: 2, a: F.K, b: F.A })).toBeGreaterThan(rank({ kind: 2, a: F.K, b: F.Q }));
  });
});

describe('El Mentiroso · ronda', () => {
  it('abre, enseña, anuncia, acusa y reparte la letra', () => {
    let s = ok(rollAll(create(3, 7)));
    expect(s.phase).toBe('accepted');
    expect(typeof expose(s, [0, 1, 2, 3, 4])).toBe('string');
    s = ok(expose(s, [0, 1]));
    expect(typeof hide(s, [0])).toBe('string'); // ya tirados en la apertura
    s = set(s, [F.K, F.K, F.K, F.J, F.n]);
    s = ok(propose(s, { kind: 5, a: F.K, b: F.A }, false));
    expect(typeof roll(s, [3], true)).toBe('string'); // tras anunciar no se toca
    s = ok(correct(s));
    s = ok(propose(s, { kind: 5, a: F.K, b: F.A }, false));
    const opener = s.turn;
    s = ok(confirm(s));
    expect(s.phase).toBe('receive');
    expect(typeof propose(s, { kind: 0, a: F.A }, true)).toBe('string'); // no supera
    s = ok(challenge(s));
    expect(s.reveal!.truth).toBe(false);
    expect(s.letters[opener]).toBe(1);
    s = ok(nextRound(s));
    expect(s.turn).toBe(opener);
    expect(s.phase).toBe('open');
  });

  it('al mirar se acepta, se tira cada dado una vez y se puede renovar los cinco', () => {
    let s = ok(rollAll(create(2, 3)));
    s = ok(propose(s, { kind: 0, a: F.n }, false));
    s = ok(confirm(s));
    s = ok(look(s));
    expect(typeof challenge(s)).toBe('string');
    s = ok(roll(s, [0], false));
    expect(typeof roll(s, [0], true)).toBe('string');
    expect(typeof rollAll(s)).toBe('string');
    let s2 = ok(confirm(ok(propose(ok(rollAll(ok(look(ok(confirm(ok(propose(ok(rollAll(create(2, 9))), { kind: 0, a: 0 }, false)))))))), { kind: 0, a: 1 }, false))));
    expect(s2.dice.every((d) => !d.rolled)).toBe(true);
    s2 = ok(propose(s2, { kind: 0, a: 2 }, true));
    expect(s2.via).toBe('blind');
    s2 = ok(correct(s2));
    expect(typeof look(s2)).toBe('string'); // corregir no reabre mirar ni acusar
    expect(typeof challenge(s2)).toBe('string');
  });

  it('repóquer de ases: se destapa y si es verdad pierde el siguiente', () => {
    let s = ok(rollAll(create(3, 1)));
    s = set({ ...s, phase: 'accepted' }, [5, 5, 5, 5, 5]);
    const who = s.turn;
    s = ok(confirm(ok(propose(s, { kind: 6, a: 5 }, false))));
    expect(s.phase).toBe('reveal');
    expect(s.reveal!.loser).toBe((who + 1) % 3);
  });

  it('pierde quien completa MENTIROSO', () => {
    let s = create(2, 5);
    s = { ...s, letters: [8, 0] };
    s = ok(rollAll({ ...s, turn: 0 }));
    s = set(s, [0, 1, 2, 3, 4]);
    s = ok(confirm(ok(propose(s, { kind: 6, a: 5 }, false))));
    expect(s.phase).toBe('over');
    expect(s.loser).toBe(0);
  });
});
