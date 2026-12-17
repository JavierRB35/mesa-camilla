import { describe, expect, it } from 'vitest';
import { closeVote, create, guess, markSeen, nextClue, nextRound, speaker, vote, winners, wordOf, type IState } from '../src/games/impostor/rules';
import { CATEGORIES } from '../src/games/impostor/words';

const ok = (r: IState | string) => {
  expect(typeof r).not.toBe('string');
  return r as IState;
};

describe('El Impostor', () => {
  it('hay 300 palabras sin repetir', () => {
    const all = CATEGORIES.flatMap((c) => c.words);
    expect(all.length).toBe(300);
    expect(new Set(all).size).toBe(300);
  });

  it('el impostor no abre, y las opciones incluyen la palabra', () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = create(5, 3, 1, seed);
      expect(s.starter).not.toBe(s.impostor);
      expect(s.options).toContain(s.word);
      expect(new Set(s.options).size).toBe(6);
    }
  });

  it('una ronda completa: pillan al impostor y adivina', () => {
    let s = create(4, 2, 1, 3);
    for (let i = 0; i < 4; i++) s = ok(markSeen(s, i));
    expect(s.phase).toBe('clues');
    expect(nextClue(s, (speaker(s) + 1) % 4)).toBeTypeOf('string');
    for (let i = 0; i < 4; i++) s = ok(nextClue(s, speaker(s)));
    expect(s.phase).toBe('vote');
    const imp = s.impostor;
    expect(vote(s, imp, imp)).toBeTypeOf('string');
    for (let i = 0; i < 4; i++) s = ok(vote(s, i, i === imp ? (imp + 1) % 4 : imp));
    expect(s.phase).toBe('guess');
    s = ok(guess(s, imp, s.word));
    expect(s.result!.guessed).toBe(true);
    expect(s.scores[imp]).toBe(2);
    expect(s.scores.reduce((a, b) => a + b, 0)).toBe(2 + 3);
    s = ok(nextRound(s));
    expect(s.round).toBe(2);
    expect(wordOf(s)).toBeTruthy();
  });

  it('con empate arriba escapa el impostor; la partida acaba tras las rondas', () => {
    let s = create(4, 1, 1, 9);
    s = { ...s, phase: 'vote' };
    const imp = s.impostor;
    const a = (imp + 1) % 4;
    const b = (imp + 2) % 4;
    s = ok(vote(s, imp, a));
    s = ok(vote(s, a, b));
    s = ok(closeVote(s));
    expect(s.result!.accused).toBeNull();
    expect(s.scores[imp]).toBe(3);
    expect(s.phase).toBe('over');
    expect(winners(s)).toEqual([imp]);
  });
});
