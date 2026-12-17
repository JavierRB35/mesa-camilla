import { describe, expect, it } from 'vitest';
import { card, DECK } from '../src/cards/baraja';
import { captures, create, machineMove, nextRound, play, value, type EState } from '../src/games/escoba/rules';

function total(s: EState): number {
  return s.deck.length + s.table.length + s.hands.flat().length + s.piles.flat().length;
}

describe('escoba', () => {
  it('valores y capturas que suman 15', () => {
    expect(value(card(0, 10))).toBe(8);
    expect(value(card(1, 12))).toBe(10);
    const table = [card(0, 3), card(1, 5), card(2, 2), card(3, 12)];
    const caps = captures(table, card(0, 7)); // falta 8: 3+5 o ... 
    expect(caps.map((c) => c.length)).toContain(2);
    expect(caps.every((c) => c.reduce((a, x) => a + value(x), 7) === 15)).toBe(true);
  });

  it('reparte bien y no pierde cartas en toda una ronda', () => {
    for (let seed = 1; seed < 30; seed++) {
      let s = create(3, false, 15, true, seed);
      expect(total(s)).toBe(40);
      let guard = 0;
      while (s.phase === 'play' && guard++ < 100) {
        const m = machineMove(s, 'maestro', Math.random);
        const r = play(s, s.turn, m.card, m.take);
        expect(typeof r).not.toBe('string');
        s = r as EState;
        expect(total(s)).toBe(40);
      }
      expect(s.phase).not.toBe('play');
      expect(s.piles.flat().length).toBe(40);
      expect(new Set(s.piles.flat()).size).toBe(40);
    }
  });

  it('rechaza jugadas falsas', () => {
    const s = create(2, false, 15, false, 5);
    const other = (s.turn + 1) % 2;
    expect(typeof play(s, other, s.hands[other][0], [])).toBe('string');
    const notMine = DECK.find((c) => !s.hands[s.turn].includes(c))!;
    expect(typeof play(s, s.turn, notMine, [])).toBe('string');
    if (s.table.length) expect(play(s, s.turn, s.hands[s.turn][0], [s.table[0], s.table[0]])).toBeTypeOf('string');
  });

  it('escoba al limpiar la mesa y puntos por parejas', () => {
    let s = create(4, true, 21, true, 9);
    s = { ...s, table: [card(0, 5), card(1, 3)], hands: [[card(2, 7)], [card(3, 1)], [card(1, 2)], [card(0, 4)]], deck: [], turn: 0 };
    const r = play(s, 0, card(2, 7), [card(0, 5), card(1, 3)]) as EState;
    expect(r.last?.escoba).toBe(true);
    expect(r.escobas[0]).toBe(1);
    // Partida entera a 21 por parejas: acaba con un ganador.
    let g = create(4, true, 21, true, 3);
    let guard = 0;
    while (g.phase !== 'over' && guard++ < 2000) {
      if (g.phase === 'round') g = nextRound(g) as EState;
      else {
        const m = machineMove(g, 'tertulia', Math.random);
        g = play(g, g.turn, m.card, m.take) as EState;
      }
    }
    expect(g.phase).toBe('over');
    expect(Math.max(...g.scores)).toBeGreaterThanOrEqual(21);
  });
});
