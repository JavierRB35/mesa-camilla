import { describe, expect, it } from 'vitest';
import { HotelView } from '../src/games/hotel';
import { selfPlay } from '../src/games/hotel/ai';
import { act, between, create, doorCost, DOOR_SQUARES, DOORS, doorsFor, doorsOf, hostOf, invested, MAX_DOORS, night, NT, placeOf, soleOf, SQUARES, TOWNS, upkeep, worth, type Act, type HState } from '../src/games/hotel/rules';

const ok = (r: HState | string): HState => {
  if (typeof r === 'string') throw new Error(r);
  return r;
};
const [COMBARRO, CADAQUES, BENIDORM, MARBELLA, RONDA] = [0, 4, 7, 10, 11];
const FERIA = SQUARES.indexOf('F');
/** Partida nueva, sin pueblos y con dinero de sobra. */
const fresh = (n = 3, o = {}): HState => ({ ...create(n, { laps: 3, partners: false, race: true, plus: true, raw: true, perNight: true, doors: true, ...o }, 7), cash: Array(n).fill(20000) as number[], owner: Array(NT).fill(-1) as number[] });
const owned = (s: HState, t: number, who: number, stars = 0, half = -1): HState => {
  const c = structuredClone(s);
  c.owner[t] = who;
  c.stars[t] = stars;
  c.half[t] = half;
  return c;
};
const gate = (s: HState, at: number, t: number): HState => {
  const c = structuredClone(s);
  c.gates![at] = t;
  return c;
};
/** Tira hasta caer en `q` con un siete, desde donde haga falta. `seed`: por dónde empezar a probar. */
function landOn(s: HState, q: number, seed = 1): HState {
  for (; seed < 9000; seed++) {
    const pos = [...s.pos];
    pos[s.turn] = (q - 7 + SQUARES.length) % SQUARES.length;
    const r = ok(act({ ...structuredClone(s), pos, seed }, s.turn, { t: 'roll' }));
    const x = r.log[0];
    if (x.t === 'roll' && x.to === q) return r;
  }
  throw new Error('no ha salido un siete');
}
const kinds = (s: HState) => s.log.map((x) => x.t);

describe('Pensión completa: tres categorías', () => {
  const summer = { round: 1, heat: -1, stars: [] as number[], perNight: true as const, gates: Array(SQUARES.length).fill(-1) as number[] };
  const winter = { ...summer, round: 4 };
  const full = (t: number) => night(TOWNS[t].kind === 'p' ? summer : winter, t, 4);
  it('con el hotel terminado y en temporada alta: unas 300, 600 y 1.200', () => {
    const mean = [0, 1, 2].map((r) => {
      const all = TOWNS.map((_, t) => t).filter((t) => TOWNS[t].rank === r);
      return all.reduce((a, t) => a + full(t), 0) / all.length;
    });
    expect(mean[0]).toBeGreaterThan(270);
    expect(mean[0]).toBeLessThan(330);
    expect(mean[1]).toBeGreaterThan(550);
    expect(mean[1]).toBeLessThan(660);
    expect(mean[2]).toBeGreaterThan(1050);
    expect(mean[2]).toBeLessThan(1250);
    expect(full(MARBELLA)).toBe(1200);
  });
  it('con las noches caras: un 50 % más con el hotel terminado y mucho más a medio hacer', () => {
    TOWNS.forEach((_, t) => {
      const w = TOWNS[t].kind === 'p' ? summer : winter;
      const times = [0, 1, 2, 3, 4].map((k) => night({ ...w, dear: true }, t, k) / night(w, t, k));
      expect(times[4]).toBeCloseTo(1.5, 1);
      expect(Math.min(...times)).toBeGreaterThan(1.4);
      for (const k of [0, 1, 2]) expect(times[k]).toBeGreaterThan(1.8);
      // La última estrella sigue siendo el salto grande.
      const jump = [1, 2, 3, 4].map((k) => night({ ...w, dear: true }, t, k) - night({ ...w, dear: true }, t, k - 1));
      expect(Math.max(...jump)).toBe(jump[3]);
    });
    expect(night({ ...summer, dear: true }, MARBELLA, 4)).toBe(1800);
  });
  it('con las noches caras hay más dinero, y las partidas guardadas siguen con lo suyo', () => {
    const o = { laps: 3, partners: false, race: true, plus: true, perNight: true, doors: true };
    expect(create(3, { ...o, dear: true }, 3).cash).toEqual([12000, 13500, 15000]);
    expect(create(3, o, 3).cash).toEqual([8000, 9500, 11000]);
    const paid = (s: HState) => { const r = landOn({ ...s, pos: [30, 0, 0] }, 2); const x = r.log.find((q) => q.t === 'salary'); return x?.t === 'salary' ? x.k - (x.help ? 600 : 0) : 0; };
    expect(paid(fresh(3, { dear: true }))).toBe(2400);
    expect(paid(fresh(3))).toBe(1200);
  });
  it('de verano a invierno hay menos distancia que antes', () => {
    expect(night(summer, MARBELLA, 4) / night(winter, MARBELLA, 4)).toBeCloseTo(1.5, 1);
  });
  it('las primeras estrellas suben poco y la última dobla', () => {
    TOWNS.forEach((_, t) => {
      const n = [0, 1, 2, 3, 4].map((k) => night(summer, t, k));
      expect(n[4] / n[3]).toBeGreaterThan(1.8);
      expect(n[4] - n[3]).toBeGreaterThan(n[3] - n[2]);
      expect(n[2]).toBeLessThan(n[4] / 3);
    });
  });
});

describe('Pensión completa: entradas', () => {
  it('hay diez casillas de sucesos con sitio para una entrada, y cada pueblo llega a dos o más', () => {
    expect(DOOR_SQUARES).toHaveLength(10);
    TOWNS.forEach((_, t) => expect(DOOR_SQUARES.filter((at) => DOORS[at].includes(t)).length).toBeGreaterThanOrEqual(2));
    expect([placeOf(FERIA), between(FERIA)]).toEqual(['la feria', 'entre Aínsa y Cadaqués']);
  });
  it('al pasar por la Salida se pone una; luego sigue la jugada', () => {
    const s = landOn(owned(fresh(), CADAQUES, 0, 1), 1);
    expect(s.phase).toBe('door');
    const r = ok(act(s, 0, { t: 'door', at: FERIA, town: CADAQUES }));
    expect(r.gates![FERIA]).toBe(CADAQUES);
    expect(r.cash[0]).toBe(s.cash[0] - doorCost(CADAQUES));
    // Combarro está libre: ahora toca decidir si lo compra.
    expect([r.phase, r.town]).toEqual(['buy', COMBARRO]);
    const no = ok(act(s, 0, { t: 'door', at: -1, town: -1 }));
    expect([no.phase, no.cash[0], doorsOf(no, CADAQUES)]).toEqual(['buy', s.cash[0], []]);
  });
  it('una por casilla, dos por pueblo, con hotel y solo de lo suyo', () => {
    const s = owned(fresh(), CADAQUES, 0, 1);
    expect(doorsFor(owned(s, CADAQUES, 0, 0), 0)).toEqual([]);
    expect(doorsFor(s, 1)).toEqual([]);
    expect(doorsFor(s, 0).map((x) => x.at)).toEqual(DOOR_SQUARES.filter((at) => DOORS[at].includes(CADAQUES)));
    expect(doorsFor(gate(s, FERIA, BENIDORM), 0).map((x) => x.at)).not.toContain(FERIA);
    const [a, b] = doorsFor(s, 0).map((x) => x.at);
    expect(doorsOf(gate(gate(s, a, CADAQUES), b, CADAQUES), CADAQUES)).toHaveLength(MAX_DOORS);
    expect(doorsFor(gate(gate(s, a, CADAQUES), b, CADAQUES), 0)).toEqual([]);
    expect(act(landOn(s, 1), 0, { t: 'door', at: 27, town: CADAQUES })).toBeTypeOf('string');
  });
  it('en los de lujo cuestan más', () => {
    expect(doorCost(MARBELLA)).toBeGreaterThan(doorCost(COMBARRO) * 2);
  });
  it('quien cae: primero el suceso, luego el dado de noches y el pago', () => {
    const s = landOn(gate(owned(fresh(), CADAQUES, 1, 2), FERIA, CADAQUES), FERIA);
    // La feria puede pedir algo antes; sin eso, ya está en el hotel.
    let x = s;
    for (let seed = 1; x.phase !== 'nights' && seed < 9000; seed += 40) x = landOn(gate(owned(fresh(), CADAQUES, 1, 2), 24, CADAQUES), 24, seed);
    expect(x.phase).toBe('nights');
    expect(x.log.at(-1)).toMatchObject({ t: 'arrive', town: CADAQUES, door: x.pos[0] });
    expect(kinds(x).length).toBeGreaterThan(2);
    const r = ok(act(x, 0, { t: 'nights' }));
    const pay = r.log[0];
    if (pay.t !== 'pay') throw new Error(pay.t);
    expect(r.cash[1] - x.cash[1]).toBe(night(x, CADAQUES) * pay.nights!);
  });
  it('si es suya, solo el suceso', () => {
    const s = gate(owned(fresh(), CADAQUES, 0, 2), 24, CADAQUES);
    for (let seed = 1; seed < 900; seed += 60) expect(kinds(landOn(s, 24, seed))).not.toContain('arrive');
  });
  it('van con el pueblo: cuentan en su valor, cambian de dueño con él y se quitan si vuelve a estar en venta', () => {
    const s = gate(owned(fresh(), CADAQUES, 0, 2), FERIA, CADAQUES);
    expect(invested(s, CADAQUES)).toBe(invested(owned(fresh(), CADAQUES, 0, 2), CADAQUES) + doorCost(CADAQUES));
    expect(worth(s, 0)).toBe(20000 + invested(s, CADAQUES));
    let a = ok(act(s, 0, { t: 'auction', town: CADAQUES, k: 2000 }));
    a = ok(act(ok(act(a, 1, { t: 'bid', k: 2500 })), 2, { t: 'bid', k: 0 }));
    a = ok(act(a, 0, { t: 'sell', yes: true }));
    expect([a.owner[CADAQUES], hostOf(a, FERIA), soleOf(a, 1)]).toEqual([1, CADAQUES, [CADAQUES]]);
    // Sin un duro y con una noche carísima, el banco se queda el pueblo y levanta la alfombra.
    const poor = owned(s, MARBELLA, 1, 4);
    poor.cash[0] = 0;
    const b = ok(act({ ...landOn(poor, SQUARES.indexOf(MARBELLA)), seed: 5 }, 0, { t: 'nights' }));
    if (b.owner[CADAQUES] < 0) expect(b.gates![FERIA]).toBe(-1);
    else expect(invested(b, CADAQUES)).toBeLessThan(invested(s, CADAQUES));
  });
  it('en sociedad la pagan los dos', () => {
    const s = landOn(owned(fresh(5), CADAQUES, 0, 1, 3), 1);
    const r = ok(act(s, 0, { t: 'door', at: FERIA, town: CADAQUES }));
    expect([s.cash[0] - r.cash[0], s.cash[3] - r.cash[3]]).toEqual([doorCost(CADAQUES) / 2, doorCost(CADAQUES) / 2]);
  });
  it('las partidas guardadas de antes no tienen ni entradas, ni moda, ni mantenimiento', () => {
    const s = owned(fresh(3, { doors: false }), MARBELLA, 0, 4);
    expect([s.gates, s.vogue, upkeep(s, 0), doorsFor(s, 0)]).toEqual([undefined, undefined, 0, []]);
    expect(landOn(s, 1).phase).toBe('buy');
    expect(create(3, { laps: 3, partners: false, race: true, plus: true, perNight: true }, 3).cash).toEqual([6000, 7000, 8000]);
  });
});

describe('Pensión completa: moda y mantenimiento', () => {
  it('el de moda cobra el doble y el que cae en desgracia, la mitad', () => {
    const s = owned(owned(fresh(), MARBELLA, 0, 4), COMBARRO, 1, 2);
    const v = { ...s, vogue: { up: COMBARRO, down: MARBELLA } };
    expect(night(v, COMBARRO) / night(s, COMBARRO)).toBeCloseTo(2, 0);
    expect(night(v, MARBELLA) / night(s, MARBELLA)).toBe(0.5);
  });
  it('cambia con cada temporada y suele ir contra el hotel más caro', () => {
    const start = [[MARBELLA, 0, 4], [RONDA, 1, 1], [COMBARRO, 2, 2]].reduce((s, [t, i, k]) => owned(s, t, i, k), { ...fresh(), round: 3, turn: 2 });
    let hit = 0;
    let all = 0;
    for (let seed = 1; seed < 400; seed++) {
      let r = ok(act({ ...structuredClone(start), pos: [0, 0, 0], seed }, 2, { t: 'roll' }));
      if (r.phase === 'buy') r = [2, 0, 1].reduce((x, i) => (x.phase === 'auction' ? ok(act(x, i, { t: 'bid', k: 0 })) : x), ok(act(r, 2, { t: 'buy', yes: false })));
      const x = r.log.find((y) => y.t === 'vogue');
      if (r.round !== 4 || x?.t !== 'vogue') continue;
      all++;
      expect([COMBARRO]).toContain(x.up);
      expect(r.vogue).toEqual({ up: x.up, down: x.down });
      expect(TOWNS[x.down].rank).toBe(2);
      if (x.down === MARBELLA) hit++;
    }
    expect(all).toBeGreaterThan(50);
    expect(hit / all).toBeGreaterThan(0.75);
    expect(hit).toBeLessThan(all);
  });
  it('al pasar por la Salida se paga una noche normal de cada hotel de lujo terminado; en sociedad, la mitad', () => {
    const s = owned(owned(fresh(), MARBELLA, 0, 4), COMBARRO, 0, 4);
    expect(upkeep(s, 0)).toBe(1000);
    const r = landOn(s, 1);
    expect(r.log.find((x) => x.t === 'upkeep')).toMatchObject({ seat: 0, k: 1000, towns: [MARBELLA] });
    expect(upkeep(owned(s, MARBELLA, 0, 4, 2), 0)).toBe(500);
    expect(upkeep(owned(s, MARBELLA, 0, 3), 0)).toBe(0);
  });
  it('en la recta final de la larga no hay sueldo ni mantenimiento', () => {
    const s = { ...owned(fresh(3, { laps: 0, rise: 13 }), MARBELLA, 0, 4), round: 14, rise: 13 };
    expect(kinds(landOn(s, 1))).not.toContain('upkeep');
  });
});

describe('Pensión completa: entradas desde el móvil y con máquinas', () => {
  it('el móvil manda la casilla y el pueblo, o que no', () => {
    const s = landOn(owned(fresh(), CADAQUES, 0, 1), 1);
    const send = (seat: number, cmd: { t: string; at?: unknown; town?: number }) => {
      const did: Act[] = [];
      const v = Object.create(HotelView.prototype, Object.getOwnPropertyDescriptors({
        alive: true, busy: false, flowing: false, state: s, seat: () => ({ kind: 'persona' }),
        phones: { hub: { paused: false } }, app: { hasDialog: () => false }, perform: (_: number, a: Act) => did.push(a),
      })) as HotelView;
      return [v.onCommand(seat, { ...cmd, key: String(s.rev) }).ok, did];
    };
    expect(send(0, { t: 'door', at: FERIA, town: CADAQUES })).toEqual([true, [{ t: 'door', at: FERIA, town: CADAQUES }]]);
    expect(send(0, { t: 'door', at: -1 })).toEqual([true, [{ t: 'door', at: -1, town: -1 }]]);
    expect(send(0, { t: 'door', at: 'x', town: CADAQUES })).toEqual([false, []]);
    expect(send(1, { t: 'door', at: FERIA, town: CADAQUES })).toEqual([false, []]);
  });
  it('las máquinas acaban sus partidas y ponen entradas', () => {
    let doors = 0;
    for (const laps of [3, 0]) {
      for (let seed = 1; seed <= 12; seed++) {
        let k = seed;
        const rnd = () => ((k = (k * 16807) % 2147483647) - 1) / 2147483646;
        const { s } = selfPlay(create(4, { laps, partners: false, race: true, plus: true, raw: true, perNight: true, doors: true }, seed), ['tertulia', 'maestro', 'paseo', 'maestro'], rnd);
        expect(s.phase).toBe('over');
        doors += s.gates!.filter((t) => t >= 0).length;
        s.gates!.forEach((t) => t >= 0 && expect(s.owner[t]).toBeGreaterThanOrEqual(0));
      }
    }
    expect(doors).toBeGreaterThan(24);
  });
});
