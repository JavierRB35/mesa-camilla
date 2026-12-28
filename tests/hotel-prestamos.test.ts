import { describe, expect, it } from 'vitest';
import { selfPlay } from '../src/games/hotel/ai';
import { act, BANK_RATE, bankLends, canOwe, checkOffer, create, debtOf, doorsOf, LOANS, night, NT, owed, owes, pledged, quota, RATES, SAFE_ROUNDS, sellable, SMALL_PRINT, SQUARES, stop, TERMS, TOWNS, worth, type Act, type HState } from '../src/games/hotel/rules';

const ok = (r: HState | string): HState => {
  if (typeof r === 'string') throw new Error(r);
  return r;
};
const go = (s: HState, seat: number, a: Act): HState => ok(act(s, seat, a));
const [COMBARRO, CUDILLERO, BENIDORM, MARBELLA] = [0, 1, 7, 10];
const opts = { laps: 3, partners: false, race: true, plus: true, raw: true, perNight: true, doors: true, inspector: true, dear: true, loans: true };
/** Tres jugadores con 5.000 pesetas; el 0 tiene Combarro y Cudillero. */
const table = (more: Partial<HState> = {}, o = {}): HState => {
  const s = create(3, { ...opts, ...o }, 7);
  const owner = Array(NT).fill(-1) as number[];
  owner[COMBARRO] = owner[CUDILLERO] = 0;
  // Con dos estrellas, Combarro ya le vale de aval al banco.
  const stars = Array(NT).fill(0) as number[];
  stars[COMBARRO] = 2;
  return { ...s, cash: [5000, 5000, 5000], owner, stars, ...more };
};
const kinds = (s: HState) => s.log.map((x) => x.t);
/** El 0 acaba de pedir; vuelve a empezar su turno una ronda después con `cash`. */
function next(s: HState, cash = s.cash[0]): HState {
  // Juega el 2 y le toca al 0: el 2 para en su propio pueblo, sin obras que hacer.
  const c = structuredClone(s);
  c.turn = 2;
  c.phase = 'nights';
  c.town = c.owner.findIndex((o) => o === 1);
  c.cash[0] = cash;
  c.cash[2] = 90_000;
  return go(c, 2, { t: 'nights' });
}
const withRival = (s: HState): HState => {
  const c = structuredClone(s);
  c.owner[BENIDORM] = 1;
  return c;
};

describe('Pensión completa: préstamos', () => {
  it('el banco presta con un pueblo de aval, al 25 % y en cinco turnos', () => {
    const s = go(table(), 0, { t: 'borrow', from: -1, k: 2000, town: COMBARRO });
    const x = s.log.find((q) => q.t === 'loan');
    const extra = x?.t === 'loan' && x.print !== undefined ? SMALL_PRINT[x.print].k : 0;
    expect(s.cash[0]).toBe(5000 + 2000 + extra);
    expect(debtOf(s, 0)).toMatchObject({ by: -1, k: 2000, town: COMBARRO, each: 500, left: TERMS });
    expect(owes(s, 0)).toBe(2500);
    expect(s.phase).toBe('turn');
    expect(s.turn).toBe(0);
  });
  it('se cobra al empezar cada turno, nunca en el que se pide, y a los cinco queda pagado', () => {
    let s = withRival(go(table(), 0, { t: 'borrow', from: -1, k: 2000, town: COMBARRO }));
    s = { ...s, print: undefined } as HState;
    for (let k = 1; k <= TERMS; k++) {
      s = next(s, 3000);
      expect(s.turn).toBe(0);
      expect(s.log.find((x) => x.t === 'quota')).toMatchObject({ seat: 0, by: -1, k: 500, left: TERMS - k });
      expect(s.cash[0]).toBe(2500);
    }
    expect(debtOf(s, 0)).toBeNull();
    expect(pledged(s, COMBARRO)).toBe(false);
    expect(kinds(next(s, 3000))).not.toContain('quota');
  });
  it('se pide a otro jugador: él pone el interés y el que pide firma o no', () => {
    let s = go(table(), 0, { t: 'borrow', from: 2, k: 2000, town: COMBARRO });
    expect(s.phase).toBe('credit');
    expect(act(s, 0, { t: 'lend', pct: 10 })).toBeTypeOf('string');
    expect(act(s, 2, { t: 'lend', pct: 15 })).toBeTypeOf('string');
    expect(act(s, 2, { t: 'lend', pct: 110 })).toBeTypeOf('string');
    s = go(s, 2, { t: 'lend', pct: 100 });
    expect(s.phase).toBe('terms');
    const no = go(s, 0, { t: 'accept', yes: false });
    expect(no.cash).toEqual([5000, 5000, 5000]);
    expect(act(no, 0, { t: 'borrow', from: 1, k: 2000, town: COMBARRO })).toBe('Ya has pedido dinero a alguien en este turno.');
    expect(bankLends(no, 0)).toBe(true);
    const yes = go(s, 0, { t: 'accept', yes: true });
    expect(yes.cash).toEqual([7000, 5000, 3000]);
    expect(debtOf(yes, 0)).toMatchObject({ by: 2, each: 800, left: TERMS });
    // El patrimonio: lo prestado con sus intereses cuenta para quien prestó y se le resta al que debe.
    expect(worth(yes, 2)).toBe(3000 + 4000);
    expect(owed(yes, 2)).toBe(owes(yes, 0));
    const after = next(withRival(yes), 1000);
    expect(after.cash[0]).toBe(200);
    expect(after.log.find((x) => x.t === 'quota')).toMatchObject({ by: 2, k: 800 });
  });
  it('el banco no se conforma con una parcela de nada', () => {
    expect(act(table(), 0, { t: 'borrow', from: -1, k: 2000, town: CUDILLERO })).toMatch(/al menos 400/);
    expect(act(table(), 0, { t: 'borrow', from: -1, k: 4000, town: COMBARRO })).toMatch(/al menos 800/);
    expect(go(table(), 0, { t: 'borrow', from: 1, k: 4000, town: CUDILLERO }).phase).toBe('credit');
    expect(bankLends(table({ stars: Array(NT).fill(0) }), 0)).toBe(false);
  });
  it('quien dice que no, no presta, y todas las cuotas salen redondas', () => {
    const s = go(go(table(), 0, { t: 'borrow', from: 1, k: 2000, town: COMBARRO }), 1, { t: 'lend', pct: 0 });
    expect(s.phase).toBe('turn');
    expect(s.log[0]).toMatchObject({ t: 'snub', seat: 0, to: 1 });
    for (const k of LOANS) for (const pct of [BANK_RATE, ...RATES]) expect(quota(k, pct) % 10).toBe(0);
  });
  it('uno a la vez, con aval solo suyo, y nunca en las últimas rondas ni a inspectores', () => {
    const one = go(table(), 0, { t: 'borrow', from: -1, k: 2000, town: COMBARRO });
    expect(act(one, 0, { t: 'borrow', from: -1, k: 2000, town: CUDILLERO })).toBe('Primero devuelve el préstamo que tienes.');
    expect(act(table(), 0, { t: 'borrow', from: -1, k: 3000, town: COMBARRO })).toBeTypeOf('string');
    expect(act(table(), 0, { t: 'borrow', from: -1, k: 2000, town: BENIDORM })).toBeTypeOf('string');
    expect(canOwe(table({ round: 12 }), 0)).toBe(true);
    expect(canOwe(table({ round: 13 }), 0)).toBe(false);
    expect(canOwe(table({ round: 13 }, { laps: 0 }), 0)).toBe(false);
    expect(canOwe(table({ owner: Array(NT).fill(-1) as number[] }), 0)).toBe(false);
    expect(canOwe(table({}, { loans: false }), 0)).toBe(false);
    expect(act(table({ cash: [5000, 1000, 5000] }), 0, { t: 'borrow', from: 1, k: 2000, town: COMBARRO })).toBe('No tiene tanto dinero.');
  });
  it('el aval no se vende, no se cambia y no se subasta', () => {
    const s = go(table(), 0, { t: 'borrow', from: -1, k: 2000, town: COMBARRO });
    expect(checkOffer(s, { from: 0, to: 1, give: COMBARRO, get: null, cash: -100 })).toContain('aval');
    expect(checkOffer(s, { from: 1, to: 0, give: null, get: COMBARRO, cash: 100 })).toContain('aval');
    expect(sellable(s, 0)).toEqual([CUDILLERO]);
    expect(act(s, 0, { t: 'auction', town: COMBARRO, k: 200 })).toContain('aval');
    // Al malvender para pagar, el banco se queda con lo demás.
    const c = { ...structuredClone(s), owner: s.owner.map((o, t) => (t === MARBELLA ? 1 : o)), stars: s.stars.map((_, t) => (t === MARBELLA ? 4 : 0)), cash: [10, 5000, 5000], phase: 'nights' as const, town: MARBELLA, round: 2 };
    const r = go(c, 0, { t: 'nights' });
    expect(r.owner[CUDILLERO]).toBe(-1);
    expect(r.owner[COMBARRO]).toBe(0);
    expect(debtOf(r, 0)).not.toBeNull();
  });
  it('si no puede pagar al banco, el aval sale a subasta entre los demás y sigue su turno', () => {
    let s = withRival(go(table(), 0, { t: 'borrow', from: -1, k: 2000, town: COMBARRO }));
    s.stars[COMBARRO] = 2;
    s = next(s, 300);
    expect(kinds(s)).toContain('seize');
    expect(s.phase).toBe('auction');
    expect(s.town).toBe(COMBARRO);
    expect(s.secret[0]).toBe(-2);
    s = go(go(s, 1, { t: 'bid', k: 100 }), 2, { t: 'bid', k: 400 });
    expect(s.log[0]).toMatchObject({ t: 'bids', winner: 2, seized: 0 });
    expect(s.owner[COMBARRO]).toBe(2);
    expect(s.stars[COMBARRO]).toBe(2);
    expect([s.phase, s.turn]).toEqual(['turn', 0]);
    expect(s.cash[0]).toBe(300);
    expect(debtOf(s, 0)).toBeNull();
    // Y el banco ya no le fía; los demás, si quieren, sí.
    expect(act(s, 0, { t: 'borrow', from: -1, k: 2000, town: CUDILLERO })).toContain('morosos');
    expect(canOwe(s, 0)).toBe(true);
  });
  it('si nadie puja, el pueblo vuelve a quedar libre, sin estrellas ni entradas', () => {
    let s = withRival(go(table(), 0, { t: 'borrow', from: -1, k: 2000, town: COMBARRO }));
    s.stars[COMBARRO] = 2;
    s.gates![4] = COMBARRO;
    s = next(s, 0);
    s = go(go(s, 1, { t: 'bid', k: 0 }), 2, { t: 'bid', k: 0 });
    expect(s.owner[COMBARRO]).toBe(-1);
    expect(s.stars[COMBARRO]).toBe(0);
    expect(doorsOf(s, COMBARRO)).toEqual([]);
    expect(s.phase).toBe('turn');
  });
  it('si prestó un jugador, se queda el pueblo con sus estrellas', () => {
    let s = go(go(go(table(), 0, { t: 'borrow', from: 2, k: 2000, town: COMBARRO }), 2, { t: 'lend', pct: 50 }), 0, { t: 'accept', yes: true });
    s = withRival(s);
    s.stars[COMBARRO] = 3;
    s = next(s, 100);
    expect([s.owner[COMBARRO], s.stars[COMBARRO], s.phase]).toEqual([2, 3, 'turn']);
    expect(s.cash[0]).toBe(100);
  });
  describe('ruina', () => {
    const broke = (s: HState): HState => {
      const c = structuredClone(s);
      c.owner[MARBELLA] = 1;
      c.stars[MARBELLA] = 4;
      c.owner[CUDILLERO] = -1;
      return { ...c, cash: c.cash.map((k, i) => (i === s.turn ? 10 : k)), phase: 'nights', town: MARBELLA, round: SAFE_ROUNDS + 1 };
    };
    it('el banco subasta el aval, el resto se perdona y pasa a inspector', () => {
      const s = go(broke(go(table(), 0, { t: 'borrow', from: -1, k: 2000, town: COMBARRO })), 0, { t: 'nights' });
      expect(s.out![0]).toBe(1);
      expect(debtOf(s, 0)).toBeNull();
      expect([s.phase, s.town, s.secret[0]]).toEqual(['auction', COMBARRO, -2]);
      const e = go(go(s, 1, { t: 'bid', k: 50 }), 2, { t: 'bid', k: 0 });
      expect([e.owner[COMBARRO], e.turn, e.phase]).toEqual([1, 1, 'turn']);
    });
    it('si se arruina quien prestó, se sigue pagando al banco', () => {
      const lent = go(go(go(table(), 0, { t: 'borrow', from: 2, k: 2000, town: COMBARRO }), 2, { t: 'lend', pct: 10 }), 0, { t: 'accept', yes: true });
      const s = go(broke({ ...lent, turn: 2 }), 2, { t: 'nights' });
      expect(s.out![2]).toBe(1);
      expect(debtOf(s, 0)).toMatchObject({ by: -1, each: 440 });
      expect(s.log.find((x) => x.t === 'cede')).toMatchObject({ seat: 2, from: 0 });
    });
  });
  it('si no le llega para las noches, puede pedir al banco antes de malvender', () => {
    const base = table({ round: 8 });
    base.owner[MARBELLA] = 1;
    base.stars[MARBELLA] = 1;
    let s: HState | null = null;
    for (let seed = 1; seed < 200 && !s; seed++) {
      const r = go({ ...structuredClone(base), seed, cash: [500, 5000, 5000], phase: 'nights', town: MARBELLA }, 0, { t: 'nights' });
      if (r.phase === 'short') s = r;
    }
    const at = s as HState;
    const due = night(at, MARBELLA) * at.bank!.short!.nights;
    expect(at.log.find((x) => x.t === 'short')).toMatchObject({ due });
    const k = LOANS.find((x) => 500 + x >= due) as number;
    const paid = go(at, 0, { t: 'rescue', k, town: COMBARRO });
    expect(paid.cash[0]).toBe(500 + k - due);
    expect(paid.owner[COMBARRO]).toBe(0);
    expect(paid.turn).toBe(1);
    const sold = go(at, 0, { t: 'rescue', k: 0, town: -1 });
    expect(kinds(sold)).toContain('sell');
    expect(debtOf(sold, 0)).toBeNull();
  });
  it('partidas enteras: nadie se queda en negativo y siempre acaban', () => {
    let loans = 0;
    for (const n of [2, 3, 4, 5, 6])
      for (const laps of [2, 3, 0])
        for (let g = 0; g < 12; g++) {
          let s = create(n, { ...opts, laps, partners: true, dirty: true, clock: true, folk: Array.from({ length: n }, (_, i) => i) }, g * 31 + n);
          let x = g + 1;
          const rnd = () => (x = (x * 48271) % 2147483647) / 2147483647;
          for (let k = 0; k < 4000 && s.phase !== 'over'; k++) {
            s = selfPlay(s, Array(n).fill(['paseo', 'tertulia', 'maestro'][g % 3]), rnd, 1).s;
            if (s.sky) s.sky.ms += 9000;
            loans += s.log.filter((q) => q.t === 'loan').length;
            expect(Math.min(...s.cash)).toBeGreaterThanOrEqual(0);
            s.bank!.debts.forEach((d, i) => d && expect(s.owner[d.town]).toBe(i));
          }
          expect(s.phase).toBe('over');
        }
    expect(loans).toBeGreaterThan(200);
  }, 60_000);
  it('dejarlo aquí a medias de un préstamo no rompe nada', () => {
    const s = stop(go(table(), 0, { t: 'borrow', from: 2, k: 2000, town: COMBARRO }));
    expect(s.phase).toBe('over');
    expect(s.bank?.plea).toBeNull();
  });
  it('las partidas guardadas de antes no tienen préstamos', () => {
    const s = table({}, { loans: false });
    expect(s.bank).toBeUndefined();
    expect(act(s, 0, { t: 'borrow', from: -1, k: 2000, town: COMBARRO })).toBeTypeOf('string');
    expect(TOWNS[COMBARRO].price).toBe(200);
    expect(SQUARES.length).toBe(36);
  });
});
