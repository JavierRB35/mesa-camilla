import { describe, expect, it } from 'vitest';
import { beats, collect, create, deckSize, legal, machineMove, nextRound, play, points, sing, singable, swap, trickWinner, type Mode, type TState } from '../src/games/tute/rules';

const ok = (r: TState | string) => {
  expect(typeof r).not.toBe('string');
  return r as TState;
};

/** Juega una partida entera con la máquina y comprueba que las cartas no se pierden. */
function full(mode: Mode, n: number, seed: number): TState {
  let s = create(mode, n, 2, seed);
  let rnd = seed;
  const r = () => ((rnd = (rnd * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  for (let k = 0; k < 5000 && s.phase !== 'over'; k++) {
    if (s.phase === 'round') {
      s = ok(nextRound(s));
      continue;
    }
    if (s.trick.length === n) {
      s = ok(collect(s));
      continue;
    }
    const total = s.hands.flat().length + s.deck.length + (s.trumpCard !== null ? 1 : 0) + s.won.flat().length + s.trick.length;
    expect(total).toBe(deckSize(n));
    const m = machineMove(s, s.turn, k % 2 ? 'maestro' : 'paseo', r);
    if (m.sing !== undefined) s = ok(sing(s, s.turn, m.sing));
    else if (m.swap) s = ok(swap(s, s.turn));
    else s = ok(play(s, s.turn, m.card!));
  }
  return s;
}

describe('Tute y Brisca', () => {
  it('valores y quién gana la baza', () => {
    expect(points(0) + points(2) + points(9) + points(8) + points(7)).toBe(30);
    // As de copas gana al tres de copas; cualquier triunfo gana a otro palo.
    expect(beats(10, 12, 0)).toBe(true);
    expect(beats(1, 10, 0)).toBe(true);
    expect(beats(21, 10, 0)).toBe(false);
    expect(trickWinner([{ seat: 0, card: 12 }, { seat: 1, card: 10 }, { seat: 2, card: 3 }], 0)).toBe(2);
  });

  it('en el arrastre hay que asistir y montar', () => {
    const s0 = create('tute', 4, 2, 5);
    const s: TState = { ...s0, hands: [[10, 15, 21], [11, 30], [22, 23], [3, 31]], trick: [{ seat: 3, card: 12 }], turn: 0, trump: 0 };
    expect(legal(s, 0)).toEqual([10]);
    expect(legal({ ...s, turn: 1, trick: [{ seat: 0, card: 25 }] }, 1)).toEqual([11, 30]);
  });

  it('cantes, tute y cambio del siete', () => {
    const s0 = create('tute', 2, 2, 7);
    const trump = s0.trump;
    const other = (trump + 1) % 4;
    let s: TState = { ...s0, hands: [[other * 10 + 9, other * 10 + 8, trump * 10 + 9, trump * 10 + 8, 1], s0.hands[1]], canSing: 0, turn: 0 };
    expect(singable(s, 0).suits.sort()).toEqual([trump, other].sort());
    s = ok(sing(s, 0, trump));
    expect(s.cantes[0]).toBe(40);
    expect(sing(s, 0, trump)).toBeTypeOf('string');
    const tute: TState = { ...s0, hands: [[9, 19, 29, 39, 1], s0.hands[1]], canSing: 0 };
    const t = ok(sing(tute, 0, 'tute'));
    expect(t.end!.tute).toBe(0);
    expect(t.wins[0]).toBe(1);
    const seven = s0.trump * 10 + 6;
    const sw: TState = { ...s0, hands: [[seven, ...s0.hands[0].filter((c) => c !== seven).slice(0, 7)], s0.hands[1].filter((c) => c !== seven)], trumpCard: s0.trump * 10 + 9, turn: 0 };
    const after = ok(swap(sw, 0));
    expect(after.trumpCard).toBe(seven);
    expect(after.hands[0]).toContain(s0.trump * 10 + 9);
  });

  it('una baza completa no admite otra carta ni un cambio de triunfo antes de recogerla', () => {
    for (const mode of ['tute', 'brisca'] as const) {
      for (const n of [2, 4]) {
        let s = create(mode, n, 2, 42);
        for (let i = 0; i < n; i++) s = ok(play(s, s.turn, legal(s, s.turn)[0]));
        expect(s.trick).toHaveLength(n);
        const snapshot = JSON.stringify(s);
        expect(play(s, s.turn, s.hands[s.turn][0])).toBeTypeOf('string');
        expect(swap(s, s.turn)).toBeTypeOf('string');
        expect(JSON.stringify(s)).toBe(snapshot);
        const collected = ok(collect(s));
        expect(collected.trick).toHaveLength(0);
        expect(collected.won.flat()).toHaveLength(n);
        expect(collect(collected)).toBeTypeOf('string');
        expect(collected.hands.flat().length + collected.deck.length +
          (collected.trumpCard === null ? 0 : 1) + collected.won.flat().length).toBe(40);
      }
    }
  });

  it('rechaza el cambio del siete aunque se tenga en mano si la baza está completa', () => {
    const s = create('tute', 2, 2, 7);
    const seven = s.trump * 10 + 6;
    const complete: TState = {
      ...s, turn: 0, trumpCard: s.trump * 10 + 9,
      hands: [[seven], s.hands[1]],
      trick: [{ seat: 0, card: 10 }, { seat: 1, card: 11 }],
    };
    expect(swap(complete, 0)).toBeTypeOf('string');
    expect(swap({ ...complete, trick: [] }, 0)).not.toBeTypeOf('string');
    expect(collect({ ...complete, phase: 'round' })).toBeTypeOf('string');
  });

  it('partidas enteras terminan sin perder cartas', () => {
    for (let seed = 1; seed <= 6; seed++)
      for (const [mode, n] of [['brisca', 2], ['brisca', 4], ['tute', 2], ['tute', 4]] as [Mode, number][]) {
        const s = full(mode, n, seed);
        expect(s.phase).toBe('over');
      }
  });

  it('a tres la mano entera termina: se aparta un dos y todos se quedan sin cartas a la vez', () => {
    for (const mode of ['tute', 'brisca'] as Mode[])
      for (let seed = 1; seed <= 6; seed++) {
        let s = create(mode, 3, 1, seed);
        expect(s.hands.flat().length + s.deck.length + 1).toBe(39);
        expect(s.hands.flat()).not.toContain(1);
        let rnd = seed;
        const r = () => ((rnd = (rnd * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
        let tricks = 0;
        for (let k = 0; k < 500 && s.phase === 'play'; k++) {
          if (s.trick.length === 3) {
            s = ok(collect(s));
            tricks++;
            // Tras recoger, todos tienen las mismas cartas: nadie se queda sin carta cuando le toca.
            expect(new Set(s.hands.map((h) => h.length)).size).toBe(1);
            continue;
          }
          expect(legal(s, s.turn).length).toBeGreaterThan(0);
          const m = machineMove(s, s.turn, 'tertulia', r);
          if (m.sing !== undefined) s = ok(sing(s, s.turn, m.sing));
          else if (m.swap) s = ok(swap(s, s.turn));
          else s = ok(play(s, s.turn, m.card!));
        }
        expect(s.phase).not.toBe('play');
        expect(s.end).not.toBeNull();
        if (s.end!.tute === null) {
          expect(tricks).toBe(13);
          expect(s.won.flat().length).toBe(39);
          expect(s.end!.cards.reduce((a, b) => a + b, 0)).toBe(120);
        }
      }
  });

  it('partidas enteras a tres también terminan', () => {
    for (let seed = 1; seed <= 6; seed++) for (const mode of ['brisca', 'tute'] as Mode[]) expect(full(mode, 3, seed).phase).toBe('over');
  });
});
