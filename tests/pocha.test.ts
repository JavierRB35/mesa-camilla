import { describe, expect, it } from 'vitest';
import { suitOf } from '../src/cards/baraja';
import { bid, cardsNow, collect, create, forbidden, legal, leaders, machineBid, machinePlay, makeSchedule, maxCards, nextRound, play, roundPoints, type Level, type PState } from '../src/games/pocha/rules';

function rnd(seed: number): () => number {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}

describe('La Pocha', () => {
  it('las rondas suben de una en una y vuelven a bajar', () => {
    expect(maxCards(4)).toBe(10);
    expect(maxCards(3)).toBe(10);
    expect(maxCards(5)).toBe(8);
    expect(maxCards(6)).toBe(6);
    expect(makeSchedule(4, true, 3)).toEqual([1, 2, 3, 2, 1]);
    expect(makeSchedule(4, false, 3)).toEqual([1, 2, 3]);
  });

  it('reparte las cartas de la ronda y descubre el triunfo; sin mazo, manda la última de quien reparte', () => {
    const s = create(4, { down: true, noSquare: true, mount: false }, 5);
    expect(s.hands.every((h) => h.length === 1)).toBe(true);
    expect(s.trumpInHand).toBe(false);
    expect(s.trump).toBe(suitOf(s.trumpCard));
    const full = create(4, { down: false, noSquare: true, mount: false, top: 10 }, 5);
    let t = full;
    while (cardsNow(t) < 10) t = { ...t, round: t.round + 1 };
    // Ronda de 10 con cuatro: no queda mazo.
    const r10 = nextRound({ ...t, round: t.round - 1, phase: 'round' }) as PState;
    expect(r10.hands.every((h) => h.length === 10)).toBe(true);
    expect(r10.trumpInHand).toBe(true);
    expect(r10.hands[r10.dealer]).toContain(r10.trumpCard);
  });

  it('el último no puede pedir lo que haría cuadrar la suma', () => {
    let s = create(3, { down: true, noSquare: true, mount: false, top: 3 }, 9);
    s = { ...s, round: 3 };
    s = nextRound({ ...s, round: 2, phase: 'round' }) as PState;
    expect(cardsNow(s)).toBe(3);
    const a = s.turn;
    s = bid(s, a, 1) as PState;
    s = bid(s, s.turn, 1) as PState;
    expect(forbidden(s, s.turn)).toBe(1);
    expect(bid(s, s.turn, 1)).toBe('No puedes pedir 1: la suma cuadraría con las cartas.');
    s = bid(s, s.turn, 0) as PState;
    expect(s.phase).toBe('play');
    const sinRegla = create(3, { down: true, noSquare: false, mount: false }, 9);
    let u = bid(sinRegla, sinRegla.turn, 0) as PState;
    u = bid(u, u.turn, 0) as PState;
    expect(forbidden(u, u.turn)).toBeNull();
  });

  it('hay que asistir al palo; montar obliga además a ganar o a fallar con triunfo', () => {
    const s = create(4, { down: true, noSquare: false, mount: false }, 3);
    // Una baza a mano: sale el 4 de oros (3); el siguiente tiene 2 de oros, as de oros y rey de copas.
    const base: PState = { ...s, phase: 'play', trump: 1, hands: [[3], [1, 0, 19], [25], [33]], trick: [], turn: 0, bids: [0, 0, 0, 0] };
    const t = play(base, 0, 3) as PState;
    expect(legal(t, 1).sort()).toEqual([0, 1]);
    const m = { ...t, mount: true };
    expect(legal(m, 1)).toEqual([0]);
    // Sin oros: con montar hay que fallar con triunfo (copas).
    const v = { ...m, hands: [[], [19, 25], [33], [35]] };
    expect(legal(v, 1)).toEqual([19]);
    expect(legal({ ...v, mount: false }, 1).sort()).toEqual([19, 25]);
  });

  it('acertar da 10 más 5 por baza; fallar resta 5 por cada baza de diferencia', () => {
    expect(roundPoints(0, 0)).toBe(10);
    expect(roundPoints(2, 2)).toBe(20);
    expect(roundPoints(1, 3)).toBe(-10);
    expect(roundPoints(3, 0)).toBe(-15);
  });

  for (const n of [3, 4, 5, 6])
    for (const lv of ['paseo', 'tertulia', 'maestro'] as Level[])
      it(`una partida de máquinas a ${n} (${lv}) acaba con todas las bazas repartidas`, () => {
        const R = rnd(n * 7 + lv.length);
        let s = create(n, { down: true, noSquare: true, mount: lv === 'maestro' }, n * 31 + lv.length);
        let rounds = 0;
        while (s.phase !== 'over') {
          if (s.phase === 'round') s = nextRound(s) as PState;
          while (s.phase === 'bid') {
            const r = bid(s, s.turn, machineBid(s, s.turn, lv, R));
            if (typeof r === 'string') throw new Error(r);
            s = r;
          }
          expect(s.bids.reduce<number>((a, b) => a + (b ?? 0), 0)).not.toBe(cardsNow(s));
          const k = cardsNow(s);
          while (s.phase === 'play') {
            if (s.trick.length === s.n) {
              s = collect(s) as PState;
              continue;
            }
            const r = play(s, s.turn, machinePlay(s, s.turn, lv, R));
            if (typeof r === 'string') throw new Error(r);
            s = r;
          }
          expect(s.won.reduce((a, b) => a + b, 0)).toBe(k);
          rounds++;
        }
        expect(rounds).toBe(s.schedule.length);
        expect(leaders(s).length).toBeGreaterThan(0);
      });
});
