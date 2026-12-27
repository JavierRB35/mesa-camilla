import { describe, expect, it } from 'vitest';
import { HotelView } from '../src/games/hotel';
import { decide, selfPlay } from '../src/games/hotel/ai';
import { proyecto } from '../src/games/hotel/gracias';
import { act, AIRPORT, alive, canCard, canScoop, coastBribe, create, envelope, frontSaves, greasable, night, NT, pending, stop, TOWNS, type Act, type Dirty, type EventKind, type HState, type Step } from '../src/games/hotel/rules';

const ok = (r: HState | string): HState => {
  if (typeof r === 'string') throw new Error(r);
  return r;
};
const [COMBARRO, CADAQUES, TRUJILLO, BENIDORM, MARBELLA] = ['Combarro', 'Cadaqués', 'Trujillo', 'Benidorm', 'Marbella'].map((n) => TOWNS.findIndex((t) => t.name === n));
const BASE = { laps: 3, partners: false, race: true, plus: true, raw: true, perNight: true, doors: true, dirty: true };
const fresh = (n = 3, o = {}): HState => ({ ...create(n, { ...BASE, ...o }, 7), cash: Array(n).fill(20000) as number[], owner: Array(NT).fill(-1) as number[], round: 4 });
const owned = (s: HState, t: number, who: number, stars = 0): HState => {
  const c = structuredClone(s);
  c.owner[t] = who;
  c.stars[t] = stars;
  return c;
};
const dirty = (s: HState, d: Partial<Dirty>): HState => ({ ...structuredClone(s), dirty: { ...structuredClone(s.dirty!), ...d } });
/** Prueba semillas hasta que en el registro sale lo que se busca. */
function until<T extends Step['t']>(s: HState, seat: number, a: Act, t: T, good: (x: Extract<Step, { t: T }>) => boolean): [HState, Extract<Step, { t: T }>] {
  for (let seed = 1; seed < 4000; seed++) {
    const r = ok(act({ ...structuredClone(s), seed }, seat, a));
    const x = r.log.find((y) => y.t === t) as Extract<Step, { t: T }> | undefined;
    if (x && good(x)) return [r, x];
  }
  throw new Error(`no ha salido ${t}`);
}
/** En mitad de un suceso, a falta de que contesten los de `wait`. */
const event = (s: HState, kind: EventKind, options: number[], wait: number[]): HState => ({ ...structuredClone(s), phase: 'event', event: { kind, from: 'season', options }, secret: s.cash.map((_, i) => (wait.includes(i) ? -1 : -2)) });

describe('Pensión completa: el concejal', () => {
  const s = owned(fresh(), CADAQUES, 0, 1);
  it('por un sobre, una estrella; el sobre cuesta menos de la mitad de la obra', () => {
    const [r, x] = until(s, 0, { t: 'grease', town: CADAQUES }, 'grease', (y) => y.ok);
    expect(r.stars[CADAQUES]).toBe(2);
    expect(r.cash[0]).toBe(20000 - envelope(CADAQUES));
    expect(x.die).toBeGreaterThan(1);
    expect(r.phase).toBe('turn');
  });
  it('con un 1, ni estrella ni sobre, y multa', () => {
    const [r, x] = until(s, 0, { t: 'grease', town: CADAQUES }, 'grease', (y) => !y.ok);
    expect(x.die).toBe(1);
    expect(r.stars[CADAQUES]).toBe(1);
    expect(r.cash[0]).toBe(20000 - x.k - x.fine);
    expect(x.fine).toBeGreaterThan(x.k);
  });
  it('la multa nunca pasa de lo que lleva encima', () => {
    const [r] = until({ ...s, cash: [envelope(CADAQUES) + 10, 500, 500] }, 0, { t: 'grease', town: CADAQUES }, 'grease', (y) => !y.ok);
    expect(r.cash[0]).toBe(0);
  });
  it('una vez por temporada, en vez de obras o trato, y solo en lo que es solo suyo', () => {
    const [r] = until(s, 0, { t: 'grease', town: CADAQUES }, 'grease', (y) => y.ok);
    expect(act(r, 0, { t: 'build', town: CADAQUES })).toBeTypeOf('string');
    expect(act({ ...r, done: false }, 0, { t: 'grease', town: CADAQUES })).toBeTypeOf('string');
    expect(greasable({ ...r, round: 7 }, 0)).toEqual([CADAQUES]);
    expect(greasable(owned(s, CADAQUES, 1), 0)).toEqual([]);
    expect(greasable(owned(s, CADAQUES, 0, 4), 0)).toEqual([]);
    const half = structuredClone(s);
    half.half[CADAQUES] = 1;
    expect(greasable(half, 0)).toEqual([]);
  });
});

describe('Pensión completa: el soplo', () => {
  const tip = (real: boolean, seat = 0) => dirty(fresh(), { tip: { seat, town: TRUJILLO, real } });
  it('solo lo compra quien lo sabe, desde donde esté y sin gastar el turno', () => {
    expect(canScoop(tip(true), 0)).toBe(true);
    const r = ok(act(tip(true), 0, { t: 'scoop' }));
    expect([r.owner[TRUJILLO], r.cash[0], r.phase, r.done]).toEqual([0, 20000 - TOWNS[TRUJILLO].price, 'turn', false]);
    expect(act(tip(true, 1), 0, { t: 'scoop' })).toBeTypeOf('string');
    expect(act(owned(tip(true), TRUJILLO, 2), 0, { t: 'scoop' })).toBeTypeOf('string');
    expect(act(fresh(), 0, { t: 'scoop' })).toBeTypeOf('string');
  });
  it('al cambiar la temporada se sabe: si era verdad, dos estrellas para quien lo tenga', () => {
    for (const real of [true, false]) {
      let s = owned(tip(real), TRUJILLO, 0);
      s = { ...s, round: 3, turn: 2, pos: [0, 0, 0] };
      let r = s;
      for (let k = 0; k < 60 && !r.log.some((x) => x.t === 'reveal'); k++) {
        const i = r.secret.findIndex((v) => v === -1);
        r = ok(act(r, r.phase === 'event' ? i : r.turn, r.phase === 'turn' ? { t: 'roll', n: 1 } : r.phase === 'buy' ? { t: 'buy', yes: false } : r.phase === 'auction' ? { t: 'bid', k: 0 } : r.phase === 'nights' ? { t: 'nights' } : r.phase === 'home' ? { t: 'home', yes: false } : r.phase === 'bus' ? { t: 'bus', town: TRUJILLO } : r.phase === 'prank' ? { t: 'prank', prop: r.prank!.options[0] } : r.event?.kind === 'maleta' ? { t: 'grab' } : r.event?.kind === 'boda' ? { t: 'price', k: 1000 } : r.event?.kind === 'hacienda' ? { t: 'declare', k: 0 } : r.event?.kind === 'puente' ? { t: 'pick', town: r.event.options[0] } : r.event?.kind === 'testaferro' || r.event?.kind === 'costas' ? { t: 'deal', yes: false } : { t: 'vote', who: (i + 1) % 3 }));
      }
      const x = r.log.find((y) => y.t === 'reveal');
      expect(x).toMatchObject({ seat: 0, town: TRUJILLO, real, stars: real ? 2 : 0 });
    }
  });
  it('hay proyectos de sobra para que no suenen siempre igual', () => {
    expect(new Set(TOWNS.map((_, t) => proyecto(t))).size).toBeGreaterThan(5);
  });
});

describe('Pensión completa: aeropuerto sin aviones', () => {
  const s = dirty(event(fresh(4), 'aeropuerto', [0, 1, 2, 3], [0, 1, 2, 3]), { airport: true, pot: { seat: 2, k: 4 * AIRPORT } });
  const vote = (picks: number[]) => picks.reduce((c, who, i) => ok(act(c, i, { t: 'vote', who })), s);
  it('si aciertan, devuelve el dinero y pone otro tanto, repartido', () => {
    const r = vote([2, 2, 0, 1]);
    expect(r.log.find((x) => x.t === 'planes')).toMatchObject({ seat: 2, caught: true, k: 1200 });
    expect(r.cash).toEqual([20800, 20800, 18800, 20800]);
    expect(r.dirty!.pot).toBeUndefined();
  });
  it('si no, se lo queda; con un solo voto no basta', () => {
    expect(vote([2, 3, 0, 1]).cash).toEqual([20000, 20000, 21200, 20000]);
    expect(vote([1, 0, 1, 1]).cash).toEqual([20000, 20000, 21200, 20000]);
  });
  it('nadie se vota a sí mismo', () => expect(act(s, 0, { t: 'vote', who: 0 })).toBeTypeOf('string'));
  it('si se termina la partida a medias, el dinero es de quien lo tenía', () => {
    const r = stop(s);
    expect(r.cash[2]).toBe(21200);
    expect(r.dirty!.pot).toBeUndefined();
  });
});

describe('Pensión completa: tarjeta opaca', () => {
  const s: HState = { ...owned(fresh(), BENIDORM, 1, 2), phase: 'nights', town: BENIDORM };
  it('si cuela, paga la empresa y el dueño cobra igual', () => {
    const [r, x] = until(s, 0, { t: 'nights', card: true }, 'card', (y) => y.ok);
    expect(r.cash[0]).toBe(20000);
    expect(r.cash[1]).toBe(20000 + x.nights * night(s, BENIDORM));
    expect(canCard(r, 0)).toBe(false);
    expect(act({ ...s, dirty: r.dirty }, 0, { t: 'nights', card: true })).toBeTypeOf('string');
  });
  it('si le pillan, paga el triple, y nadie se arruina por la multa', () => {
    const [r, x] = until(s, 0, { t: 'nights', card: true }, 'card', (y) => !y.ok);
    expect(r.cash[0]).toBe(20000 - 3 * x.k);
    const [p] = until({ ...s, cash: [10, 0, 0] }, 0, { t: 'nights', card: true }, 'card', (y) => !y.ok);
    expect(p.cash[0]).toBe(0);
  });
  it('en la recta final ya no vale', () => {
    const f = { ...s, laps: 0, rise: 3 } as HState;
    expect(canCard(f, 0)).toBe(false);
    expect(act(f, 0, { t: 'nights', card: true })).toBeTypeOf('string');
  });
});

describe('Pensión completa: cuñado, Costas y amnistía', () => {
  it('el cuñado: se ahorra una parte, pero a veces se queda lo que cobre', () => {
    const s = event(owned(fresh(), MARBELLA, 1, 3), 'testaferro', [MARBELLA], [1]);
    const k = frontSaves(s, MARBELLA);
    const [r] = until(s, 1, { t: 'deal', yes: true }, 'front', (x) => x.kept);
    expect(r.cash[1]).toBe(20000 + k);
    expect(r.dirty!.front).toEqual({ town: MARBELLA, until: 5 });
    const [stay] = until({ ...r, phase: 'nights', town: MARBELLA, event: null }, 0, { t: 'nights' }, 'pay', () => true);
    expect(stay.cash[1]).toBe(r.cash[1]);
    expect(stay.cash[0]).toBeLessThan(20000);
    const [later] = until({ ...r, round: 6, phase: 'nights', town: MARBELLA, event: null }, 0, { t: 'nights' }, 'pay', () => true);
    expect(later.cash[1]).toBeGreaterThan(r.cash[1]);
    expect(ok(act(s, 1, { t: 'deal', yes: false })).cash[1]).toBe(20000);
    expect(act(s, 0, { t: 'deal', yes: true })).toBeTypeOf('string');
  });
  it('Costas: derriba una estrella o paga un sobre, que a veces no sirve', () => {
    const s = event(owned(fresh(), COMBARRO, 0, 3), 'costas', [COMBARRO], [0]);
    expect(ok(act(s, 0, { t: 'deal', yes: false })).stars[COMBARRO]).toBe(2);
    const [a] = until(s, 0, { t: 'deal', yes: true }, 'coast', (x) => !x.down);
    expect([a.stars[COMBARRO], a.cash[0]]).toEqual([3, 20000 - coastBribe(COMBARRO)]);
    const [b] = until(s, 0, { t: 'deal', yes: true }, 'coast', (x) => x.down);
    expect([b.stars[COMBARRO], b.cash[0]]).toEqual([2, 20000 - coastBribe(COMBARRO)]);
  });
  it('Hacienda apunta lo escondido y las multas para la amnistía', () => {
    let s = event(fresh(), 'hacienda', [], [0, 1, 2]);
    for (const i of [0, 1, 2]) s = ok(act(s, i, { t: 'declare', k: i ? 20000 : 15000 }));
    expect(s.dirty!.hid).toEqual([5000, 0, 0]);
    const tax = s.log.find((x) => x.t === 'tax');
    expect(s.dirty!.fined[0]).toBe(tax?.t === 'tax' && tax.who === 0 ? tax.fine : 0);
  });
});

/** Una decisión de máquina. */
function step(s: HState, rnd: () => number): HState {
  const i = pending(s)[0];
  return ok(act(s, i, decide(s, i, (['tertulia', 'maestro', 'paseo'] as const)[i % 3], rnd)));
}

describe('Pensión completa: corrupción en partidas enteras', () => {
  const rnd = (seed: number) => {
    let k = seed;
    return () => ((k = (k * 16807) % 2147483647) - 1) / 2147483646;
  };
  it('las máquinas acaban; el aeropuerto sale una vez y, de los otros tres sucesos, como mucho dos', () => {
    const seen = new Set<string>();
    for (const laps of [3, 0])
      for (let seed = 1; seed <= 14; seed++) {
        const s0 = create(4, { ...BASE, laps }, seed);
        expect(s0.dirty!.plots).toHaveLength(2);
        let s = s0;
        const count: Record<string, number> = {};
        const roll = rnd(seed);
        // Una jugada cada vez, para ver el registro entero.
        for (let k = 0; k < 6000 && s.phase !== 'over'; k++) {
          s = step(s, roll);
          for (const x of s.log) if (x.t === 'event') count[x.kind] = (count[x.kind] ?? 0) + 1;
          for (const x of s.log) seen.add(x.t);
          expect(s.cash.every((c) => c >= 0)).toBe(true);
          expect(s.stars.every((c) => c >= 0 && c <= 4)).toBe(true);
        }
        expect(s.phase).toBe('over');
        expect(count.aeropuerto ?? 0).toBeLessThanOrEqual(1);
        expect(['testaferro', 'costas', 'amnistia'].filter((k) => count[k]).length).toBeLessThanOrEqual(2);
        for (const k of ['testaferro', 'costas', 'amnistia']) expect(count[k] ?? 0).toBeLessThanOrEqual(1);
      }
    for (const t of ['grease', 'tip', 'scoop', 'reveal', 'airport', 'planes', 'card', 'front', 'coast']) expect(seen).toContain(t);
  });
  it('sin la opción no hay nada de esto, ni en las partidas guardadas de antes', () => {
    const s = create(4, { ...BASE, dirty: false }, 3);
    expect('dirty' in s).toBe(false);
    expect(greasable(owned(s, CADAQUES, 0), 0)).toEqual([]);
    expect(canCard(s, 0)).toBe(false);
    expect(act(owned(s, CADAQUES, 0), 0, { t: 'grease', town: CADAQUES })).toBeTypeOf('string');
    const { s: end } = selfPlay(s, ['maestro', 'tertulia', 'maestro', 'paseo'], rnd(5));
    expect(end.phase).toBe('over');
  });
});

describe('Pensión completa: corrupción desde el móvil', () => {
  const view = (s: HState, did: Act[] = []) =>
    Object.create(HotelView.prototype, Object.getOwnPropertyDescriptors({
      alive: true, busy: false, flowing: false, state: s, shown: null, cash: s.cash, gone: s.cash.map(() => 0), news: [], lastText: '',
      cfg: { seats: s.cash.map((_, i) => ({ kind: 'persona', name: ['Mar', 'Javi', 'Lucía'][i], identity: i })) },
      seat: (i: number) => ({ kind: 'persona', identity: i }), name: (i: number) => ['Mar', 'Javi', 'Lucía'][i],
      phones: { hub: { paused: false } }, app: { hasDialog: () => false }, perform: (_: number, a: Act) => did.push(a),
    })) as HotelView;
  const send = (s: HState, seat: number, cmd: { t: string; [k: string]: unknown }) => {
    const did: Act[] = [];
    return [view(s, did).onCommand(seat, { ...cmd, key: String(s.rev) } as never).ok, did];
  };
  it('acepta el sobre, el soplo, la tarjeta y la respuesta al cuñado', () => {
    const s = dirty(owned(fresh(), CADAQUES, 0, 1), { tip: { seat: 0, town: TRUJILLO, real: true } });
    expect(send(s, 0, { t: 'grease', town: CADAQUES })).toEqual([true, [{ t: 'grease', town: CADAQUES }]]);
    expect(send(s, 0, { t: 'scoop' })).toEqual([true, [{ t: 'scoop' }]]);
    expect(send(s, 1, { t: 'scoop' })).toEqual([false, []]);
    const n: HState = { ...owned(fresh(), BENIDORM, 1), phase: 'nights', town: BENIDORM };
    expect(send(n, 0, { t: 'nights', card: true })).toEqual([true, [{ t: 'nights', card: true }]]);
    expect(send(event(s, 'testaferro', [CADAQUES], [0]), 0, { t: 'deal', yes: true })).toEqual([true, [{ t: 'deal', yes: true }]]);
  });
  it('el soplo y el dinero del aeropuerto solo los ve quien los tiene', () => {
    const s = dirty(fresh(), { tip: { seat: 1, town: TRUJILLO, real: false } });
    expect([0, 1, 2].map((i) => view(s).viewFor(i).tip?.town ?? '')).toEqual(['', 'Trujillo', '']);
    // Que sea mentira no lo sabe ni él.
    expect(Object.keys(view(s).viewFor(1).tip!)).not.toContain('real');
    const a = dirty(event(fresh(), 'aeropuerto', [0, 1, 2], [0, 1, 2]), { airport: true, pot: { seat: 2, k: 900 } });
    expect([0, 1, 2].map((i) => view(a).viewFor(i).pot)).toEqual([0, 0, 900]);
    expect(alive(a)).toEqual([0, 1, 2]);
  });
});
