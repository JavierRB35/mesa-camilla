import { describe, expect, it } from 'vitest';
import { card } from '../src/cards/baraja';
import { arrange, canClose, create, discard, draw, isChinchon, machineDiscard, machineDraw, nextRound, type HState } from '../src/games/chinchon/rules';

describe('chinchón', () => {
  it('junta tríos y escaleras y cuenta lo suelto', () => {
    const hand = [card(0, 5), card(1, 5), card(2, 5), card(3, 1), card(3, 2), card(3, 3), card(0, 12)];
    const a = arrange(hand);
    expect(a.melds.length).toBe(2);
    expect(a.points).toBe(12);
    // Escalera que pasa del 7 a la sota.
    expect(arrange([card(1, 6), card(1, 7), card(1, 10)]).points).toBe(0);
    // Comodín que tapa un hueco.
    expect(arrange([card(2, 2), 40, card(2, 4)]).points).toBe(0);
    expect(arrange([40]).points).toBe(25);
  });

  it('chinchón y cierre', () => {
    const seven = [1, 2, 3, 4, 5, 6, 7].map((r) => card(1, r as 1));
    expect(isChinchon(seven)).toBe(true);
    expect(canClose([...seven, card(0, 12)], card(0, 12))).toBe(true);
    expect(canClose([card(0, 12), card(1, 12), card(2, 11), card(3, 10), card(0, 1), card(0, 2), card(0, 3), card(1, 4)], card(1, 4))).toBe(false);
  });

  it('partidas completas con la máquina terminan sin perder cartas', () => {
    for (let seed = 1; seed < 12; seed++) {
      let s: HState = create(2 + (seed % 3), 50, seed % 2 === 0, seed % 3 === 0, seed);
      const total = s.jokers ? 42 : 40;
      let guard = 0;
      while (s.phase !== 'over' && guard++ < 20000) {
        if (s.phase === 'round') s = nextRound(s) as HState;
        else if (s.phase === 'draw') s = draw(s, s.turn, machineDraw(s, 'tertulia')) as HState;
        else {
          const m = machineDiscard(s, seed % 2 ? 'maestro' : 'paseo', Math.random);
          const r = discard(s, s.turn, m.card, m.close);
          expect(typeof r).not.toBe('string');
          s = r as HState;
        }
        if (s.phase === 'draw' || s.phase === 'discard') expect(s.deck.length + s.discard.length + s.hands.flat().length).toBe(total);
      }
      expect(s.phase).toBe('over');
      expect(s.winner).not.toBeNull();
    }
  });
});
