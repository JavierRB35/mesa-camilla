import { describe, expect, it } from 'vitest';
import { bet, create, draw, half, isNatural, leaders, machineBet, machineDraws, MACHINE_BANK, nextHand, outcome, pointsText, stand, total, type Level, type SState } from '../src/games/siete/rules';

const ok = (r: SState | string): SState => {
  if (typeof r === 'string') throw new Error(r);
  return r;
};

/** Pone en lo alto del mazo las cartas dadas (la primera sale la primera). */
const stack = (s: SState, ...cards: number[]): SState => ({ ...s, deck: [...s.deck.filter((c) => !cards.includes(c)), ...[...cards].reverse()] });

describe('siete y media', () => {
  it('cuenta los puntos: del as al siete lo que marcan, las figuras media', () => {
    expect(half(0)).toBe(2); // as de oros
    expect(half(6)).toBe(14); // siete de oros
    expect(half(7)).toBe(1); // sota
    expect(half(39)).toBe(1); // rey de bastos
    expect(total([6, 9])).toBe(15);
    expect(pointsText(15)).toBe('7 y media');
    expect(pointsText(1)).toBe('media');
    expect(pointsText(8)).toBe('4');
    expect(isNatural([6, 17])).toBe(true);
    expect(isNatural([2, 3, 7])).toBe(false);
  });

  it('reparte una carta tapada a cada uno y a la banca de la máquina', () => {
    const s = create(3, { chips: 20, rotate: false, hands: 8 }, 7);
    expect(s.bank).toBe(MACHINE_BANK);
    expect(s.cards.map((c) => c.length)).toEqual([1, 1, 1]);
    expect(s.bankCards.length).toBe(1);
    expect(s.turn).toBe(0);
    expect(s.deck.length).toBe(36);
  });

  it('hay que poner garbanzos antes de pedir, de 1 a 3 y sin pasar de los que se tienen', () => {
    let s = create(2, { chips: 20, rotate: false, hands: 8 }, 1);
    expect(draw(s, 0)).toMatch(/garbanzos/);
    expect(bet(s, 0, 4)).toMatch(/de 1 a 3/);
    expect(bet(s, 1, 1)).toMatch(/turno/);
    s = ok(bet({ ...s, chips: [2, 20] }, 0, 2));
    expect(s.bets[0]).toBe(2);
    expect(bet(s, 0, 1)).toMatch(/Ya has puesto/);
  });

  it('quien se pasa pierde y pasa el turno; la banca juega la última', () => {
    let s = create(2, { chips: 20, rotate: false, hands: 8 }, 3);
    s = { ...s, cards: [[6], [0]], bankCards: [2] }; // siete tapado / as / tres
    s = ok(bet(s, 0, 3));
    s = ok(draw(stack(s, 5), 0)); // 7 + 6: se pasa
    expect(s.status[0]).toBe('bust');
    expect(s.turn).toBe(1);
    s = ok(bet(s, 1, 1));
    s = ok(draw(stack(s, 4), 1)); // as + cinco = 6
    s = ok(stand(s, 1));
    expect(s.phase).toBe('bank');
    expect(s.turn).toBe(MACHINE_BANK);
    s = ok(draw(stack(s, 13), MACHINE_BANK)); // tres + cuatro = 7
    s = ok(stand(s, MACHINE_BANK));
    expect(s.phase).toBe('hand');
    expect(s.delta).toEqual([-3, -1]);
    expect(s.chips).toEqual([17, 19]);
  });

  it('la banca gana los empates y siete y media con dos cartas cobra doble', () => {
    const base = create(2, { chips: 20, rotate: false, hands: 8 }, 5);
    const s: SState = { ...base, cards: [[6, 7], [4, 0]], bets: [2, 2], status: ['stand', 'stand'] };
    expect(outcome(s, 0, 14)).toBe(4); // siete y media de dos cartas: doble
    expect(outcome(s, 0, 15)).toBe(-2); // empate: gana la banca
    expect(outcome(s, 1, 12)).toBe(-2); // 6 contra 6: banca
    expect(outcome(s, 1, -1)).toBe(2); // la banca se ha pasado
  });

  it('si todos se pasan, la banca gana sin jugar', () => {
    let s = create(1, { chips: 20, rotate: false, hands: 8 }, 9);
    s = { ...s, cards: [[6]] };
    s = ok(bet(s, 0, 1));
    s = ok(draw(stack(s, 16), 0)); // siete de copas: 14 + 14
    expect(s.phase).toBe('hand');
    expect(s.chips[0]).toBe(19);
    expect(s.bankCards.length).toBe(1);
  });

  it('con banca de un asiento, la banca paga y cobra, y pasa a quien gana con siete y media de dos cartas', () => {
    let s = create(3, { chips: 20, rotate: true, hands: 8 }, 11);
    expect(s.bank).toBe(0);
    expect(s.turn).toBe(1);
    s = { ...s, cards: [[2], [6], [4]] }; // banca 3, jugador 1 un siete, jugador 2 un cinco
    s = ok(bet(s, 1, 2));
    s = ok(draw(stack(s, 7), 1)); // siete + sota = siete y media: se planta solo
    expect(s.status[1]).toBe('stand');
    expect(s.turn).toBe(2);
    s = ok(bet(s, 2, 3));
    s = ok(stand(s, 2));
    expect(s.phase).toBe('bank');
    expect(s.turn).toBe(0);
    s = ok(draw(stack(s, 13), 0)); // banca 3 + 4 = 7
    s = ok(stand(s, 0));
    expect(s.delta).toEqual([-1, 4, -3]);
    expect(s.chips).toEqual([19, 24, 17]);
    expect(s.bank).toBe(1);
    expect(s.newBank).toBe(1);
    s = ok(nextHand(s));
    expect(s.turn).toBe(2);
    expect(s.cards[1].length).toBe(1);
  });

  it('la partida acaba tras las manos pactadas y gana quien tiene más garbanzos', () => {
    let s = create(2, { chips: 20, rotate: false, hands: 1 }, 2);
    s = ok(bet(s, 0, 1));
    s = ok(stand(s, 0));
    s = ok(bet(s, 1, 1));
    s = ok(stand(s, 1));
    while (s.phase === 'bank') s = ok(machineDraws(s, 'tertulia', Math.random) ? draw(s, MACHINE_BANK) : stand(s, MACHINE_BANK));
    expect(s.phase).toBe('over');
    expect(leaders(s).length).toBeGreaterThan(0);
  });

  it('quien se queda sin garbanzos no juega la mano siguiente', () => {
    let s = create(2, { chips: 1, rotate: false, hands: 5 }, 4);
    s = { ...s, cards: [[6], [6 + 10]] };
    s = ok(bet(s, 0, 1));
    s = ok(draw(stack(s, 26), 0)); // se pasa
    s = ok(bet(s, 1, 1));
    s = ok(stand(s, 1));
    while (s.phase === 'bank') s = ok(stand(s, MACHINE_BANK));
    expect(s.chips[0]).toBe(0);
    s = ok(nextHand(s));
    expect(s.status[0]).toBe('out');
    expect(s.cards[0].length).toBe(0);
    expect(s.turn).toBe(1);
  });

  it('máquina contra máquina: nadie se atasca y los garbanzos cuadran con la banca de un asiento', () => {
    for (const level of ['paseo', 'tertulia', 'maestro'] as Level[]) {
      for (let seed = 1; seed <= 30; seed++) {
        let rnd = seed * 7;
        const r = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
        let s = create(4, { chips: 20, rotate: seed % 2 === 0, hands: 10 }, seed);
        for (let steps = 0; steps < 2000 && s.phase !== 'over'; steps++) {
          if (s.phase === 'hand') {
            if (s.rotate) expect(s.chips.reduce((a, c) => a + c, 0)).toBe(80);
            s = ok(nextHand(s));
          } else if (s.phase === 'play' && s.bets[s.turn] === 0) s = ok(bet(s, s.turn, machineBet(s, s.turn, level, r)));
          else s = ok(machineDraws(s, level, r) ? draw(s, s.turn) : stand(s, s.turn));
        }
        expect(s.phase).toBe('over');
      }
    }
  });
});
