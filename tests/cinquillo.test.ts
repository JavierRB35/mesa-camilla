import { describe, expect, it } from 'vitest';
import { CINCO_OROS, create, legal, machineMove, nextRound, play, type CState } from '../src/games/cinquillo/rules';

describe('cinquillo', () => {
  it('reparte las 40 y empieza el cinco de oros', () => {
    for (const n of [3, 4, 5]) {
      const s = create(n, 3, 7);
      expect(s.hands.flat().length).toBe(40);
      expect(s.hands[s.turn]).toContain(CINCO_OROS);
      expect(legal(s)).toEqual([CINCO_OROS]);
    }
  });

  it('no deja pasar con jugada ni poner cartas sueltas', () => {
    const s = create(4, 3, 2);
    expect(typeof play(s, s.turn, null)).toBe('string');
    const bad = s.hands[s.turn].find((c) => c !== CINCO_OROS)!;
    expect(typeof play(s, s.turn, bad)).toBe('string');
    expect(typeof play(s, (s.turn + 1) % 4, CINCO_OROS)).toBe('string');
  });

  it('partidas completas con la máquina terminan', () => {
    for (let seed = 1; seed < 20; seed++) {
      let s: CState = create(3 + (seed % 3), 2, seed);
      let guard = 0;
      while (s.phase !== 'over' && guard++ < 5000) {
        if (s.phase === 'round') s = nextRound(s) as CState;
        else {
          const c = machineMove(s, seed % 2 ? 'maestro' : 'paseo', Math.random);
          const r = play(s, s.turn, c);
          expect(typeof r).not.toBe('string');
          s = r as CState;
        }
      }
      expect(s.phase).toBe('over');
      expect(Math.max(...s.wins)).toBe(2);
    }
  });
});
