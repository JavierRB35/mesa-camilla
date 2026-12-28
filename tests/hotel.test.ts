import { describe, expect, it } from 'vitest';
import type { Level } from '../src/core/players';
import { acceptsTrade, decide, outlook, selfPlay } from '../src/games/hotel/ai';
import { DARES, BLAMES, POSTCARD_ART, STAY_ART, TODAS, awards, saca, type Pila } from '../src/games/hotel/gracias';
import { PROP_ART, propUrl, vig } from '../src/games/hotel/dibujos';
import { ASKS, bankPrice, buildable, buildShare, cheapShare, sellable, HEAD_START, LAP_ROUNDS, LATE, ROUTES, routeBonus, act, bestBid, alive, climb, create, halfPrice, invested, leaders, NEWS, night, pending, POSTCARDS, PROPS, r10, RISE, RISE_FROM, rulings, shut, SQUARES, starCost, STAYS, stop, strides, TOWNS, worth, type Act, type HState } from '../src/games/hotel/rules';

const ok = (r: HState | string): HState => {
  if (typeof r === 'string') throw new Error(r);
  return r;
};
const make = (n = 3, o = {}) => create(n, { laps: 3, partners: true, race: true, ...o }, 7);
const BENIDORM = 7;
const COMBARRO = 0;
const CONSUEGRA = 8;

/** Deja al jugador en turno justo antes de la casilla `q` y tira hasta que cae en ella. */
function landOn(s: HState, q: number, patch: Partial<HState> = {}): HState {
  for (let seed = 1; seed < 4000; seed++) {
    const pos = [...s.pos];
    pos[s.turn] = (q - 7 + SQUARES.length) % SQUARES.length;
    const r = ok(act({ ...structuredClone(s), ...patch, pos, seed }, s.turn, { t: 'roll' }));
    const x = r.log[0];
    if (x.t === 'roll' && x.to === q) return r;
  }
  throw new Error('no ha salido un siete');
}
const owned = (s: HState, t: number, who: number, stars = 0, half = -1): HState => {
  const c = structuredClone(s);
  c.owner[t] = who;
  c.stars[t] = stars;
  c.half[t] = half;
  return c;
};
const sq = (t: number) => SQUARES.indexOf(t);

describe('Pensión completa: precios', () => {
  it('16 pueblos, 8 de playa y 8 de interior, en 36 casillas', () => {
    expect(TOWNS).toHaveLength(16);
    expect(TOWNS.filter((t) => t.kind === 'p')).toHaveLength(8);
    expect(SQUARES).toHaveLength(36);
    TOWNS.forEach((_, t) => expect(SQUARES).toContain(t));
  });
  it('la noche es la de la tabla aprobada, también en temporada', () => {
    const winter = { round: 4, heat: -1, stars: [] as number[] };
    const summer = { round: 1, heat: -1, stars: [] as number[] };
    expect([0, 1, 2, 3, 4].map((k) => night(winter, COMBARRO, k))).toEqual([20, 50, 100, 160, 240]);
    expect([0, 1, 2, 3, 4].map((k) => night(winter, BENIDORM, k))).toEqual([50, 120, 240, 380, 580]);
    expect([0, 1, 2, 3, 4].map((k) => night(summer, BENIDORM, k))).toEqual([70, 180, 360, 580, 860]);
    expect(night(winter, CONSUEGRA, 4)).toBeGreaterThan(night(summer, CONSUEGRA, 4));
    expect(starCost(BENIDORM)).toBe(290);
    expect(starCost(COMBARRO)).toBe(120);
  });
  it('con ola de calor, solo los hoteles con piscina cobran el doble', () => {
    const s = { round: 1, heat: 2, stars: [] as number[] };
    expect(night(s, BENIDORM, 2)).toBe(360);
    expect(night(s, BENIDORM, 3)).toBe(1160);
    expect(night({ ...s, round: 3 }, BENIDORM, 3)).toBe(580);
  });
});

describe('Pensión completa: el turno', () => {
  it('en un pueblo libre se compra, o sale a subasta en sobre cerrado', () => {
    const s = landOn(make(), sq(BENIDORM));
    expect(s.phase).toBe('buy');
    const b = ok(act(s, 0, { t: 'buy', yes: true }));
    expect(b.owner[BENIDORM]).toBe(0);
    expect(b.cash[0]).toBe(2000 - 480);
    expect(b.turn).toBe(1);
    let a = ok(act(s, 0, { t: 'buy', yes: false }));
    expect(pending(a)).toEqual([0, 1, 2]);
    const rev = a.rev;
    a = ok(act(a, 2, { t: 'bid', k: 150 }));
    expect(a.rev).toBe(rev);
    expect(act(a, 2, { t: 'bid', k: 200 })).toBeTypeOf('string');
    expect(act(a, 1, { t: 'bid', k: 2010 })).toBeTypeOf('string');
    a = ok(act(a, 0, { t: 'bid', k: 0 }));
    a = ok(act(a, 1, { t: 'bid', k: 140 }));
    expect(a.owner[BENIDORM]).toBe(2);
    expect(a.cash).toEqual([2000, 2000, 1850]);
    expect(a.turn).toBe(1);
  });
  it('si empatan los sobres, gana el primero en jugar; si nadie puja, sigue en venta', () => {
    expect(bestBid([100, 100, 100], 1)).toBe(1);
    expect(bestBid([0, 100, 100], 2)).toBe(2);
    expect(bestBid([0, 0, 0], 0)).toBe(-1);
  });
  it('en el de otro se paga la noche; en el suyo se descansa', () => {
    const s = landOn(owned(make(), BENIDORM, 1, 4), sq(BENIDORM));
    expect(s.cash).toEqual([1140, 2860, 2000]);
    expect(s.earned[1]).toBe(860);
    const m = landOn(owned(make(), BENIDORM, 0, 4), sq(BENIDORM));
    expect(m.cash[0]).toBe(2000);
    expect(m.turn).toBe(1);
  });
  it('si no llega, el banco recompra a mitad de precio y lo que falte se friega', () => {
    const base = owned(owned(make(), BENIDORM, 1, 4), COMBARRO, 0, 1);
    base.cash[0] = 10;
    const s = landOn(base, sq(BENIDORM));
    // 10 + 60 de la estrella + 100 de la parcela.
    expect(s.cash[0]).toBe(0);
    expect(s.cash[1]).toBe(2170);
    expect(s.owner[COMBARRO]).toBe(-1);
    expect(s.dishes[0]).toBe(1);
    expect(s.log.map((x) => x.t)).toEqual(['roll', 'sell', 'sell', 'pay', 'dishes']);
    expect(s.phase).toBe('turn');
  });
  it('por la Salida se cobran 300, y 200 más quien va último', () => {
    const s = make();
    s.cash = [1500, 2000, 2000];
    expect(landOn(s, 5).cash[0]).toBe(1500 + 500);
    s.cash = [2500, 2000, 2000];
    const r = landOn(s, 5);
    expect(r.cash[0]).toBe(2800);
    expect(r.lap[0]).toBe(1);
  });
  it('una obra por turno, donde sea, y nunca más de cuatro estrellas', () => {
    let s = owned(make(), BENIDORM, 0, 3);
    s = ok(act(s, 0, { t: 'build', town: BENIDORM }));
    expect(s.stars[BENIDORM]).toBe(4);
    expect(s.cash[0]).toBe(1710);
    expect(act(s, 0, { t: 'build', town: BENIDORM })).toMatch(/Solo una/);
    s.done = false;
    expect(act(s, 0, { t: 'build', town: BENIDORM })).toMatch(/Gran Hotel/);
    expect(act(s, 0, { t: 'build', town: 1 })).toMatch(/no es tuyo/);
  });
  it('el autobús lleva a cualquier pueblo sin pasar por la Salida', () => {
    let s = landOn(make(), SQUARES.indexOf('B'));
    expect(s.phase).toBe('bus');
    s = ok(act(s, 0, { t: 'bus', town: COMBARRO }));
    expect(s.pos[0]).toBe(1);
    expect(s.lap[0]).toBe(0);
    expect(s.cash[0]).toBe(2000);
    expect(s.phase).toBe('buy');
  });
  it('la inspección cobra 20 por estrella', () => {
    const s = landOn(owned(make(), BENIDORM, 0, 3), SQUARES.indexOf('I'));
    expect(s.cash[0]).toBe(1940);
  });
});

describe('Pensión completa: tratos y sociedades', () => {
  const offer = (o = {}) => ({ t: 'offer', offer: { from: 0, to: 1, give: BENIDORM, get: COMBARRO, cash: -100, ...o } }) as Act;
  it('un trato cambia los pueblos con sus estrellas y el dinero, si el otro acepta', () => {
    const base = owned(owned(make(), BENIDORM, 0, 2), COMBARRO, 1, 1);
    const s = ok(act(base, 0, offer()));
    expect(pending(s)).toEqual([1]);
    const y = ok(act(s, 1, { t: 'answer', yes: true }));
    expect([y.owner[BENIDORM], y.owner[COMBARRO], y.stars[BENIDORM]]).toEqual([1, 0, 2]);
    expect(y.cash).toEqual([2100, 1900, 2000]);
    expect(act(y, 0, { t: 'build', town: COMBARRO })).toMatch(/Solo una/);
    const no = ok(act(s, 1, { t: 'answer', yes: false }));
    expect(no.owner).toEqual(base.owner);
    expect(act(no, 0, offer())).toMatch(/Ya has propuesto/);
    expect(ok(act(no, 0, { t: 'build', town: BENIDORM })).stars[BENIDORM]).toBe(3);
  });
  it('no deja ofrecer lo que no se tiene', () => {
    const base = owned(owned(make(), BENIDORM, 0), COMBARRO, 1);
    expect(act(base, 0, offer({ to: 0 }))).toBeTypeOf('string');
    expect(act(base, 0, offer({ give: 3 }))).toBeTypeOf('string');
    expect(act(base, 0, offer({ give: null, get: null }))).toBeTypeOf('string');
    expect(act(base, 0, offer({ cash: 3000 }))).toBeTypeOf('string');
    expect(act(base, 0, offer({ cash: -2010 }))).toBeTypeOf('string');
  });
  it('la máquina no regala: rechaza un mal trato y acepta uno bueno', () => {
    const base = owned(owned(make(), BENIDORM, 0), COMBARRO, 1);
    const o = { from: 0, to: 1, give: null, get: COMBARRO, cash: 100 };
    expect(acceptsTrade(base, 1, o, 'maestro')).toBe(false);
    expect(acceptsTrade(base, 1, { ...o, cash: 400 }, 'maestro')).toBe(true);
  });
  it('con cinco, quien duerme puede comprar la mitad y repartirse las noches', () => {
    let s = landOn(owned(make(5), BENIDORM, 1, 2), sq(BENIDORM));
    expect(s.phase).toBe('partner');
    expect(pending(s)).toEqual([0]);
    s = ok(act(s, 0, { t: 'half', yes: true }));
    expect(pending(s)).toEqual([1]);
    s = ok(act(s, 1, { t: 'half', yes: true }));
    expect(s.half[BENIDORM]).toBe(0);
    expect(s.cash[0]).toBe(2000 - 360 - 530);
    expect(worth(s, 0)).toBe(s.cash[0] + 530);
    expect(s.turn).toBe(1);
    // Otro duerme: mitad para cada uno. Y la obra, a medias.
    const c = [...s.cash];
    const t2 = landOn({ ...s, turn: 2 }, sq(BENIDORM));
    expect([t2.cash[0] - c[0], t2.cash[1] - c[1]]).toEqual([180, 180]);
    const b = ok(act({ ...s, turn: 0 }, 0, { t: 'build', town: BENIDORM }));
    expect([c[0] - b.cash[0], c[1] - b.cash[1]]).toEqual([145, 145]);
    expect(halfPrice(b, BENIDORM)).toBe(invested(b, BENIDORM) / 2);
  });
  it('con cuatro no hay sociedades', () => {
    expect(landOn(owned(make(4), BENIDORM, 1, 2), sq(BENIDORM)).phase).toBe('turn');
  });
});

describe('Pensión completa: sucesos', () => {
  const ev = (s: HState, kind: 'maleta' | 'puente' | 'boda', options: number[] = [], secret?: number[]): HState => ({ ...s, phase: 'event', event: { kind, from: 'square', options }, secret: secret ?? s.cash.map(() => -1) });
  it('la maleta es del primero que la coge', () => {
    let s = ev(make(), 'maleta');
    expect(pending(s)).toEqual([0, 1, 2]);
    s = ok(act(s, 2, { t: 'grab' }));
    expect(s.cash).toEqual([2000, 2000, 2100]);
    expect(act(s, 0, { t: 'grab' })).toBeTypeOf('string');
    expect(s.turn).toBe(1);
  });
  it('en el puente cobra el dueño del pueblo donde más coinciden', () => {
    let s = ev(owned(owned(make(4), BENIDORM, 3, 1), COMBARRO, 0, 4), 'puente', [0, 1, 2, 7]);
    s = ok(act(s, 0, { t: 'pick', town: 7 }));
    expect(act(s, 1, { t: 'pick', town: 5 })).toBeTypeOf('string');
    s = ok(act(s, 1, { t: 'pick', town: 7 }));
    s = ok(act(s, 2, { t: 'pick', town: 0 }));
    s = ok(act(s, 3, { t: 'pick', town: 7 }));
    expect(s.cash).toEqual([1820, 1820, 2000, 2360]);
  });
  it('la boda es del dueño más barato; si empatan, a repartir', () => {
    const base = owned(owned(make(), BENIDORM, 0), COMBARRO, 1);
    let s = ev(base, 'boda', [], [-1, -1, -2]);
    s = ok(act(s, 0, { t: 'price', k: 120 }));
    expect(ok(act(s, 1, { t: 'price', k: 110 })).cash).toEqual([2000, 2110, 2000]);
    expect(ok(act(s, 1, { t: 'price', k: 120 })).cash).toEqual([2060, 2060, 2000]);
    expect(act(s, 1, { t: 'price', k: 10 })).toBeTypeOf('string');
  });
  it('sin móviles no sale la maleta, que es de rapidez', () => {
    for (let seed = 0; seed < 300; seed++) {
      const s = { ...make(3, { race: false }), pos: [30, 0, 0], seed };
      const r = ok(act(s, 0, { t: 'roll' }));
      expect(r.event?.kind).not.toBe('maleta');
    }
  });
});

describe('Pensión completa: partidas enteras', () => {
  it('máquina contra máquina: siempre termina, sin dinero negativo ni perdido', () => {
    let x = 5;
    const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
    const lv: Level[] = ['paseo', 'tertulia', 'maestro'];
    for (let n = 2; n <= 6; n++)
      for (let k = 0; k < 40; k++) {
        const { s } = selfPlay(create(n, { laps: 3, partners: true, race: k % 2 === 0 }, k * 31 + n), Array.from({ length: n }, (_, i) => lv[(i + k) % 3]), rnd);
        expect(s.phase).toBe('over');
        expect(s.lap.some((l) => l >= 3)).toBe(true);
        for (let i = 0; i < n; i++) {
          expect(s.cash[i]).toBeGreaterThanOrEqual(0);
          expect(Number.isInteger(s.cash[i])).toBe(true);
        }
        s.owner.forEach((o, t) => {
          if (o < 0) expect([s.half[t], s.stars[t]]).toEqual([-1, 0]);
          expect(s.half[t] === o && o >= 0).toBe(false);
        });
        expect(leaders(s).length).toBeGreaterThan(0);
        expect(JSON.parse(JSON.stringify(s))).toEqual(s);
      }
  });
  it('el nivel maestro gana más a menudo que el de paseo', () => {
    let x = 11;
    const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
    let m = 0;
    const N = 200;
    for (let k = 0; k < N; k++) {
      const swap = k % 2;
      const { s } = selfPlay(create(2, { laps: 3, partners: false, race: false }, k), swap ? ['paseo', 'maestro'] : ['maestro', 'paseo'], rnd);
      if (leaders(s)[0] === (swap ? 1 : 0)) m++;
    }
    expect(m / N).toBeGreaterThan(0.6);
  });
});

describe('Pensión completa: hasta que quede uno', () => {
  const long = (n = 3, round = RISE_FROM): HState => ({ ...create(n, { laps: 0, partners: true, race: true }, 7), round });
  /** El 0, sin blanca, duerme en Benidorm (Gran Hotel del 1). */
  const broke = (s: HState): HState => {
    const b = owned(s, BENIDORM, 1, 4);
    b.cash[0] = 10;
    return landOn(b, sq(BENIDORM));
  };
  it('antes de la recta final nadie cae: se friegan platos', () => {
    const s = broke(long(3, RISE_FROM - 1));
    expect(s.out).toEqual([0, 0, 0]);
    expect(s.dishes[0]).toBe(1);
  });
  it('en la recta final las noches suben en cada ronda y la Salida no paga', () => {
    const s = owned(long(), BENIDORM, 1, 4);
    // 480 × 1,2 (Gran Hotel) × 1,5 (verano) × 1,75 (primera ronda de la recta final).
    expect(night(s, BENIDORM)).toBe(1510);
    expect(night({ ...s, round: RISE_FROM + 1 }, BENIDORM)).toBeGreaterThan(night(s, BENIDORM));
    const r = landOn(long(), 5);
    expect(r.lap[0]).toBe(1);
    expect(r.cash[0]).toBe(2000);
  });
  it('quien no puede pagar cae, entrega lo que tiene y vuelve como inspector', () => {
    const s = broke(owned(long(), COMBARRO, 0, 1));
    expect(s.out).toEqual([1, 0, 0]);
    expect(s.owner[COMBARRO]).toBe(-1);
    expect(s.cash[0]).toBe(0);
    expect(s.cash[1]).toBe(2000 + 170);
    expect(s.log.at(-1)).toMatchObject({ t: 'out', seat: 0, place: 3 });
    const mine = { ...s, turn: 0, phase: 'turn' as const };
    expect(pending(mine)).toEqual([0]);
    expect(act(mine, 0, { t: 'build', town: BENIDORM })).toBeTypeOf('string');
    expect(act(mine, 0, { t: 'rule', what: 'sube' })).toBeTypeOf('string');
  });
  /** El 0 ya es inspector y le toca; Benidorm es del 1. `stay`: lo que le va a pasar. */
  const inspector = (stay: number, n = 3): HState => ({ ...broke(long(n)), turn: 0, phase: 'turn', stays: [stay] });
  const FLY = STAYS.findIndex((x) => x.pct === 25 && !x.good);
  const ROACH = STAYS.findIndex((x) => x.grave);
  const NICE = STAYS.findIndex((x) => x.good && x.pct === 50);
  it('el inspector tira, visita el hotel donde cae y decide el precio, que se queda puesto', () => {
    const s = landOn(inspector(FLY), sq(BENIDORM));
    expect(s.phase).toBe('inspect');
    expect(s.visit).toEqual({ town: BENIDORM, stay: FLY });
    expect(s.log.map((x) => x.t)).toEqual(['roll', 'stay']);
    expect(rulings(s)).toEqual(['sube', 'baja']);
    expect(act(s, 0, { t: 'rule', what: 'cierra' })).toBeTypeOf('string');
    const before = night(s, BENIDORM);
    const up = ok(act(s, 0, { t: 'rule', what: 'sube' }));
    expect(night(up, BENIDORM)).toBe(r10(480 * 1.2 * 1.5 * (1 + RISE) * 1.25));
    expect(night(ok(act(s, 0, { t: 'rule', what: 'baja' })), BENIDORM)).toBeLessThan(before);
    expect(up.turn).toBe(1);
    // Quien duerme allí paga lo que ha dicho el inspector, y se cuenta cuánto costaba sin él.
    const slept = landOn({ ...up, turn: 2 }, sq(BENIDORM));
    expect(slept.log.find((x) => x.t === 'pay')).toMatchObject({ due: night(up, BENIDORM), plain: before, verdict: { by: 0, stay: FLY, pct: 25 } });
    expect(slept.verdicts![BENIDORM]).toMatchObject({ pct: 25 });
    // Aunque le haya ido de maravilla, puede bajarlo: el criterio es suyo.
    expect(ok(act(landOn(inspector(NICE), sq(BENIDORM)), 0, { t: 'rule', what: 'baja' })).verdicts![BENIDORM]!.pct).toBe(-50);
  });
  it('si donde cae no hay hotel abierto, sigue hasta el siguiente que tenga delante', () => {
    const s = landOn(inspector(FLY), sq(BENIDORM) - 1);
    expect(s.log.map((x) => x.t)).toEqual(['roll', 'cruise', 'stay']);
    expect([s.pos[0], s.visit!.town]).toEqual([sq(BENIDORM), BENIDORM]);
    const none = landOn({ ...inspector(FLY), stars: Array(16).fill(0) }, sq(BENIDORM));
    expect(none.log.at(-1)!.t).toBe('idle');
    expect([none.turn, none.phase]).toEqual([1, 'turn']);
  });
  it('si es grave puede cerrar: nadie paga hasta que acaba la ronda siguiente, y luego hay tregua', () => {
    const s = landOn(inspector(ROACH), sq(BENIDORM));
    expect(rulings(s)).toContain('cierra');
    const c = ok(act(s, 0, { t: 'rule', what: 'cierra' }));
    expect([shut(c, BENIDORM), night(c, BENIDORM)]).toEqual([true, 0]);
    const free = landOn({ ...c, turn: 2 }, sq(BENIDORM));
    expect(free.log.map((x) => x.t)).toEqual(['roll', 'shut', 'rise']);
    expect(free.cash[2]).toBe(c.cash[2]);
    expect(shut({ ...c, round: c.round + 1 }, BENIDORM)).toBe(true);
    const open = { ...c, round: c.round + 2 };
    expect([shut(open, BENIDORM), night(open, BENIDORM) > 0]).toEqual([false, true]);
    expect(rulings({ ...open, visit: s.visit })).not.toContain('cierra');
    expect(rulings({ ...open, round: c.round + 4, visit: s.visit })).toContain('cierra');
  });
  it('el inspector no puja y en el puente no paga', () => {
    let s = broke(long(3));
    s = owned(s, BENIDORM, 1, 1);
    const a = ok(act({ ...s, turn: 2, phase: 'buy', town: COMBARRO }, 2, { t: 'buy', yes: false }));
    expect(pending(a)).toEqual([1, 2]);
    let e: HState = { ...s, turn: 2, phase: 'event', event: { kind: 'puente', from: 'square', options: [0, 1, 2, BENIDORM] }, secret: [-1, -1, -1] };
    for (const i of [0, 1, 2]) e = ok(act(e, i, { t: 'pick', town: BENIDORM }));
    expect(e.cash[0]).toBe(0);
    expect(e.cash[2]).toBeLessThan(2000);
    expect([e.turn, e.phase, pending(e)]).toEqual([0, 'turn', [0]]);
  });
  it('con dos, la primera caída acaba la partida', () => {
    const s = broke(long(2));
    expect(s.phase).toBe('over');
    expect(leaders(s)).toEqual([1]);
  });
  it('se puede terminar antes: gana quien más tiene de los que siguen', () => {
    const s = stop({ ...long(), cash: [0, 500, 900], out: [1, 0, 0] });
    expect(s.phase).toBe('over');
    expect(leaders(s)).toEqual([2]);
  });
  it('máquina contra máquina: siempre termina con uno en pie', () => {
    let x = 5;
    const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
    const lv: Level[] = ['paseo', 'tertulia', 'maestro'];
    for (let n = 2; n <= 6; n++)
      for (let k = 0; k < 30; k++) {
        const { s } = selfPlay(create(n, { laps: 0, rise: k % 2 ? 7 : undefined, partners: true, race: k % 3 === 0 }, k * 31 + n), Array.from({ length: n }, (_, i) => lv[(i + k) % 3]), rnd);
        expect(s.phase).toBe('over');
        expect(alive(s)).toHaveLength(1);
        expect(s.round).toBeLessThan(60);
        expect([...s.out!].sort()).toEqual(Array.from({ length: n }, (_, i) => i));
        s.out!.forEach((o, i) => o && expect([s.cash[i], s.owner.includes(i), s.half.includes(i)]).toEqual([0, false, false]));
        expect(JSON.parse(JSON.stringify(s))).toEqual(s);
      }
  });
});

describe('Pensión completa: situaciones de risa', () => {
  const SIESTA = SQUARES.indexOf('Z');
  const POSTAL = SQUARES.lastIndexOf('P');
  it('quien se duerme acaba con algo en el coche, y se lo pega a quien pille en su casilla', () => {
    const s = landOn(make(3, { folk: [0, 2] }), SIESTA);
    expect(s.phase).toBe('prank');
    // Elige una persona si la hay (aquí, la otra), nunca quien duerme.
    expect(pending(s)).toEqual([2]);
    expect(s.prank!.options).toHaveLength(3);
    const prop = s.prank!.options[0];
    expect(act(s, 2, { t: 'prank', prop: 99 })).toBeTypeOf('string');
    const p = ok(act(s, 2, { t: 'prank', prop }));
    expect(p.props).toEqual([prop, -1, -1]);
    expect(p.turn).toBe(1);
    const pos = [0, 0, sq(BENIDORM)];
    const hit = landOn({ ...p, turn: 0, pos }, sq(BENIDORM));
    expect(hit.log.find((x) => x.t === 'stick')).toMatchObject({ seat: 0, to: 2, prop });
    expect(hit.props).toEqual([-1, -1, prop]);
  });
  const voting = (kind: 'culpa' | 'reto', cash = [500, 500, 500, 500]): HState => ({ ...make(4, { folk: [0, 1, 2, 3] }), cash, phase: 'event', event: { kind, from: 'square', options: [0, 1, 2, 3], ask: 0 }, secret: [-1, -1, -1, -1] });
  const votes = (s: HState, v: number[]): HState => v.reduce((a, who, i) => ok(act(a, i, { t: 'vote', who })), s);
  it('«¿Quién ha sido?»: el más señalado paga a quienes le señalan, sin quedarse en números rojos', () => {
    expect(act(voting('culpa'), 0, { t: 'vote', who: 0 })).toBeTypeOf('string');
    const r = votes(voting('culpa'), [3, 3, 3, 0]);
    expect(r.cash).toEqual([550, 550, 550, 350]);
    expect(r.blamed).toEqual([0, 0, 0, 1]);
    const poor = votes(voting('culpa', [500, 500, 500, 70]), [3, 3, 3, 0]);
    expect(poor.cash).toEqual([550, 520, 500, 0]);
    // Un voto para cada uno: no ha sido nadie.
    expect(votes(voting('culpa'), [1, 2, 3, 0]).cash).toEqual([500, 500, 500, 500]);
  });
  it('en el reto, el más votado se lleva el premio y si empatan lo reparten', () => {
    expect(votes(voting('reto'), [1, 0, 1, 1]).cash).toEqual([500, 600, 500, 500]);
    expect(votes(voting('reto'), [1, 0, 1, 0]).cash).toEqual([550, 550, 500, 500]);
  });
  it('los retos solo salen con tres personas o más', () => {
    const E = SQUARES.indexOf('E');
    const kinds = (folk: number[] | undefined) => {
      const seen = new Set<string>();
      for (let k = 1; k < 80; k++) {
        let s = make(4, { folk });
        s = landOn({ ...s, round: 1 }, E, { secret: Array(4).fill(-2) });
        for (let q = 0; q < k % 40; q++) s = landOn({ ...make(4, { folk }), lastEvent: s.lastEvent }, E);
        seen.add(s.log.find((x) => x.t === 'event')!.kind as string);
        if (k > 12) break;
      }
      return seen;
    };
    expect(kinds([0, 1])).not.toContain('reto');
    expect(kinds(undefined)).not.toContain('reto');
  });
  it('las postales que salpican a otro mueven dinero solo entre los dos', () => {
    POSTCARDS.forEach((p, card) => {
      if (!p.who) return;
      const s = landOn({ ...make(3), deck: [card] }, POSTAL);
      expect(s.cash.reduce((a, b) => a + b, 0)).toBe(6000);
      expect(s.cash[0] - 2000).toBe(p.k * (p.who === 'todos' ? 2 : 1));
      const x = s.log.find((q) => q.t === 'postal') as { other?: number };
      expect(x.other === undefined).toBe(p.who === 'todos');
      expect(p.text.includes('{otro}')).toBe(p.who === 'otro');
      if (p.swap) expect(s.pos[x.other!]).toBe(POSTAL);
    });
  });
  it('«Última hora» toca a todos los que siguen, sin dejar a nadie en números rojos', () => {
    const E = SQUARES.indexOf('E');
    NEWS.forEach((x, ask) => {
      // Con dos, sin móviles y sin hoteles solo pueden salir el puente y la noticia: se quita el puente.
      const base = { ...owned(owned(make(3, { race: false }), BENIDORM, 1, 2), COMBARRO, 2), asks: { culpa: [], reto: [], noticia: [ask] }, cash: [2000, 5, 900] };
      let r: HState | undefined;
      for (let seed = 1; seed < 400 && !r; seed++) {
        const pos = [E - 7 + (E < 7 ? 36 : 0), 0, 0];
        const s = act({ ...structuredClone(base), pos, seed, lastEvent: 'puente' }, 0, { t: 'roll' });
        if (typeof s !== 'string' && s.log.some((q) => q.t === 'news')) r = s;
      }
      const step = r!.log.find((q) => q.t === 'news') as { ask: number; paid: number[] };
      expect(step.ask).toBe(ask);
      expect(r!.cash.every((c) => c >= 0)).toBe(true);
      const all = { cabeza: [1, 1, 1], pueblo: [0, 1, 1], estrella: [0, 2, 0], primero: null, ultimo: null }[x.per];
      if (all) expect(step.paid).toEqual(all.map((q, i) => Math.max(q * x.k, -[2300, 5, 900][i]) || 0));
      else expect(step.paid.filter((p) => p !== 0)).toHaveLength(1);
      if (x.per === 'primero') expect(step.paid[0]).toBe(x.k);
    });
  });
  it('hay un dibujo y un texto para cada cosa que puede salir', () => {
    expect([BLAMES.length, DARES.length]).toEqual([ASKS.culpa, ASKS.reto]);
    expect([PROP_ART.length, propUrl.length]).toEqual([PROPS, PROPS]);
    expect([POSTCARD_ART.length, STAY_ART.length]).toEqual([POSTCARDS.length, STAYS.length]);
    for (const k of [...POSTCARD_ART, ...STAY_ART]) expect(vig(k)).toMatch(/^data:image/);
  });
  it('ninguna frase se repite hasta gastar su montón', () => {
    for (const k of Object.keys(TODAS) as Pila[]) {
      const all = TODAS[k];
      expect(new Set(all.map(() => saca(k))).size).toBe(all.length);
    }
  });
  it('los premios del final son tres como mucho y no repiten persona', () => {
    const s = { ...make(4), blamed: [2, 0, 0, 0], stage: [3, 0, 0, 0], dishes: [0, 2, 0, 0], naps: [0, 0, 4, 0], spent: [0, 0, 0, 900] };
    const a = awards(s);
    expect(a.map((x) => x.seat)).toEqual([0, 1, 2]);
    expect(awards(make(3))).toEqual([]);
  });
  it('una partida larga guardada con la versión anterior sigue sin romperse', () => {
    const { verdicts: _v, closed: _c, stays: _s, ...old } = create(3, { laps: 0, partners: true, race: true }, 7);
    const s: HState = { ...old, round: RISE_FROM, out: [1, 0, 0], cash: [0, 900, 900] };
    const r = landOn(owned(s, BENIDORM, 1, 2), sq(BENIDORM));
    expect(r.phase).toBe('inspect');
    expect(ok(act(r, 0, { t: 'rule', what: 'sube' })).turn).toBe(1);
  });
});

describe('Pensión completa: rutas, dados y salida igualada', () => {
  const plus = (n = 4, o = {}) => ({ ...make(n, { plus: true, ...o }), cash: Array(n).fill(2000) as number[], owner: Array(16).fill(-1) as number[] });
  const [HONDARRIBIA, CUDILLERO] = [2, 1];
  it('cada pueblo está en una ruta y solo en una', () => {
    expect(ROUTES.flatMap((r) => r.towns).sort((a, b) => a - b)).toEqual(TOWNS.map((_, t) => t));
  });
  it('dos pueblos de la misma ruta suben sus noches un 25 %; la ruta entera, un 50 %', () => {
    const one = owned({ ...plus(), round: 4 }, COMBARRO, 0, 4);
    expect(night(one, COMBARRO)).toBe(240);
    const two = owned(one, CUDILLERO, 0);
    expect([night(two, COMBARRO), routeBonus(two, COMBARRO)]).toEqual([300, 25]);
    const all = owned(two, HONDARRIBIA, 0);
    expect([night(all, COMBARRO), routeBonus(all, HONDARRIBIA)]).toEqual([360, 50]);
    // Lo de otro no suma, y en las partidas guardadas de antes no hay rutas.
    expect(routeBonus(owned(one, CUDILLERO, 1), COMBARRO)).toBe(0);
    expect(night({ ...all, plus: undefined }, COMBARRO)).toBe(240);
  });
  it('a medias, vale la ruta de cualquiera de los dos socios', () => {
    const s = owned(owned(plus(5), COMBARRO, 1, 1, 0), CUDILLERO, 0);
    expect(routeBonus(s, COMBARRO)).toBe(25);
  });
  it('al juntar o completar una ruta se cuenta, y solo entonces', () => {
    const buy = (s: HState, t: number) => ok(act({ ...s, phase: 'buy', town: t }, 0, { t: 'buy', yes: true })).log.map((x) => (x.t === 'route' ? `ruta ${x.all}` : x.t));
    const one = owned(plus(), COMBARRO, 0);
    expect(buy(plus(), COMBARRO)).toEqual(['buy']);
    expect(buy(one, CUDILLERO)).toEqual(['buy', 'ruta false']);
    expect(buy(owned(one, CUDILLERO, 0), HONDARRIBIA)).toEqual(['buy', 'ruta true']);
    // El tercero de una ruta de cuatro no cambia nada.
    expect(buy(owned(owned(plus(), CONSUEGRA, 0), 13, 0), 14)).toEqual(['buy']);
  });
  it('se puede tirar un dado o dos', () => {
    const r = ok(act(plus(), 0, { t: 'roll', n: 1 })).log[0] as { d: number[]; to: number };
    expect(r.d).toHaveLength(1);
    expect(r.to).toBe(r.d[0]);
    expect((ok(act(plus(), 0, { t: 'roll', n: 2 })).log[0] as { d: number[] }).d).toHaveLength(2);
    // En una partida de antes, siempre dos.
    expect((ok(act(make(), 0, { t: 'roll', n: 1 })).log[0] as { d: number[] }).d).toHaveLength(2);
  });
  it('la máquina que sabe tira un dado para esquivar un Gran Hotel', () => {
    const s = owned(owned(plus(), BENIDORM, 1, 4), CONSUEGRA, 1, 4);
    s.pos[0] = sq(BENIDORM) - 7;
    expect(outlook(s, 0, 1)).toBeGreaterThan(outlook(s, 0, 2));
    expect(decide({ ...s, done: true }, 0, 'maestro', () => 0.5)).toEqual({ t: 'roll', n: 1 });
  });
  it('en lo suyo se puede hacer una obra, además de las del turno', () => {
    const s = landOn(owned(plus(), BENIDORM, 0, 2), sq(BENIDORM));
    expect([s.phase, pending(s)]).toEqual(['home', [0]]);
    const yes = ok(act(s, 0, { t: 'home', yes: true }));
    expect([yes.stars[BENIDORM], yes.cash[0], yes.turn]).toEqual([3, 1710, 1]);
    const no = ok(act(s, 0, { t: 'home', yes: false }));
    expect([no.stars[BENIDORM], no.cash[0], no.turn]).toEqual([2, 2000, 1]);
    expect(landOn(owned(plus(), BENIDORM, 0, 4), sq(BENIDORM)).phase).toBe('turn');
  });
  it('dos obras por turno, en pueblos distintos', () => {
    let s = owned(owned(plus(), BENIDORM, 0), COMBARRO, 0);
    s = ok(act(s, 0, { t: 'build', town: BENIDORM }));
    expect(act(s, 0, { t: 'build', town: BENIDORM })).toMatch(/ya has hecho obra/);
    s = ok(act(s, 0, { t: 'build', town: COMBARRO }));
    expect(act(s, 0, { t: 'build', town: COMBARRO })).toMatch(/obras de este turno/);
  });
  it('quien tira más tarde empieza con más dinero, y con dos o tres hay pueblos de salida', () => {
    expect(create(4, { laps: 3, partners: true, race: true, plus: true }, 3).cash).toEqual([0, 1, 2, 3].map((i) => 2000 + LATE * i));
    for (const n of [2, 3, 4]) {
      const s = create(n, { laps: 3, partners: true, race: true, plus: true }, 3);
      for (let i = 0; i < n; i++) expect(s.owner.filter((o) => o === i)).toHaveLength(HEAD_START[n] ?? 0);
    }
  });
  it('la corta avisa de la última ronda y no pasa de cinco por vuelta', () => {
    const end = { ...plus(2), round: 3 * LAP_ROUNDS - 1, turn: 1 };
    const s = landOn(end, SQUARES.indexOf('L'));
    expect(s.log.map((x) => x.t)).toContain('last');
    expect(landOn({ ...s, turn: 1 }, SQUARES.indexOf('L')).phase).toBe('over');
    const lap = landOn({ ...plus(3), lap: [2, 1, 1], round: 9 }, 5);
    expect(lap.log.at(-1)).toMatchObject({ t: 'last', seat: 0 });
  });
  it('en la larga, cada uno que cae sube las noches otro escalón', () => {
    const s = { ...create(4, { laps: 0, partners: true, race: true, plus: true }, 3), round: RISE_FROM, out: [1, 0, 0, 0] };
    expect(climb(s)).toBe(2 * RISE);
  });
  it('partidas enteras con las reglas nuevas, cortas y largas: terminan y cuadran', { timeout: 30_000 }, () => {
    let x = 9;
    const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
    const lv: Level[] = ['paseo', 'tertulia', 'maestro'];
    for (const laps of [3, 0])
      for (let n = 2; n <= 6; n++)
        for (let k = 0; k < 15; k++) {
          const { s } = selfPlay(create(n, { laps, partners: true, race: true, plus: true, folk: [0, 1, 2].slice(0, n) }, k * 17 + n), Array.from({ length: n }, (_, i) => lv[(i + k) % 3]), rnd);
          expect(s.phase).toBe('over');
          if (laps) expect(s.round).toBeLessThanOrEqual(laps * LAP_ROUNDS);
          s.cash.forEach((c) => expect(c >= 0 && Number.isInteger(c)).toBe(true));
          s.owner.forEach((o, t) => o < 0 && expect([s.half[t], s.stars[t]]).toEqual([-1, 0]));
          expect(JSON.parse(JSON.stringify(s))).toEqual(s);
        }
  });
  // 400 partidas: en la máquina de GitHub rondan los 5 s que hay por defecto.
  it('empezar en un asiento o en otro no decide la partida', { timeout: 30_000 }, () => {
    let x = 21;
    const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
    const wins = [0, 0, 0, 0];
    const N = 400;
    for (let k = 0; k < N; k++) wins[leaders(selfPlay(create(4, { laps: 3, partners: true, race: true, plus: true }, k), Array(4).fill('maestro'), rnd).s)[0]]++;
    wins.forEach((w) => expect(w / N).toBeGreaterThan(0.17));
  });
});

describe('Pensión completa: capitalismo descarnado', () => {
  const raw = (n = 4, o = {}): HState => ({ ...make(n, { plus: true, raw: true, partners: false, ...o }), cash: Array(n).fill(1000) as number[], owner: Array(16).fill(-1) as number[] });
  const sum = (s: HState) => s.cash.reduce((a, b) => a + b, 0);

  it('subastar un pueblo propio: cobra quien vende, y luego tira', () => {
    let s = ok(act(owned(raw(), BENIDORM, 0, 2), 0, { t: 'auction', town: BENIDORM, k: 600 }));
    expect([s.phase, pending(s)]).toEqual(['auction', [1, 2, 3]]);
    expect(act(s, 1, { t: 'bid', k: 590 })).toContain('desde 600');
    s = ok(act(s, 1, { t: 'bid', k: 0 }));
    s = ok(act(s, 2, { t: 'bid', k: 650 }));
    s = ok(act(s, 3, { t: 'bid', k: 620 }));
    // Con los sobres abiertos, decide quien vende: hasta entonces no cambia nada.
    expect([s.phase, pending(s), s.owner[BENIDORM], s.cash, s.best]).toEqual(['sell', [0], 0, [1000, 1000, 1000, 1000], { seat: 2, k: 650, bids: [-2, 0, 650, 620] }]);
    expect(act(s, 2, { t: 'sell', yes: true })).toBeTypeOf('string');
    s = ok(act(s, 0, { t: 'sell', yes: true }));
    expect([s.owner[BENIDORM], s.stars[BENIDORM], s.cash]).toEqual([2, 2, [1650, 1000, 350, 1000]]);
    // Una por turno, en lugar de obras o trato, y ya solo queda tirar.
    expect([s.phase, s.turn, s.done, s.lot]).toEqual(['turn', 0, true, null]);
    expect(sellable(s, 0)).toEqual([]);
    expect(ok(act(s, 0, { t: 'roll', n: 1 })).log[0].t).toBe('roll');
  });
  it('quien vende puede decir que no: no hay venta y no vuelve a subasta hasta la próxima temporada', () => {
    let s = ok(act(owned(raw(3), BENIDORM, 0), 0, { t: 'auction', town: BENIDORM, k: 320 }));
    for (const i of [1, 2]) s = ok(act(s, i, { t: 'bid', k: 400 }));
    s = ok(act(s, 0, { t: 'sell', yes: false }));
    expect([s.phase, s.turn, s.done, s.lot, s.best, s.owner[BENIDORM], s.cash]).toEqual(['turn', 0, true, null, null, 0, [1000, 1000, 1000]]);
    expect(s.log.map((x) => x.t)).toEqual(['sold']);
    expect(act({ ...s, done: false }, 0, { t: 'auction', town: BENIDORM, k: 320 })).toContain('próxima temporada');
    expect(sellable({ ...s, done: false, round: s.round + 3 }, 0)).toEqual([BENIDORM]);
  });
  it('si nadie puja sigue siendo suyo, y hasta la próxima temporada no vuelve a subasta', () => {
    let s = ok(act(owned(raw(3), BENIDORM, 0), 0, { t: 'auction', town: BENIDORM, k: 320 }));
    for (const i of [1, 2]) s = ok(act(s, i, { t: 'bid', k: 0 }));
    expect([s.owner[BENIDORM], s.cash]).toEqual([0, [1000, 1000, 1000]]);
    const again = { ...s, done: false };
    expect(act(again, 0, { t: 'auction', town: BENIDORM, k: 320 })).toContain('próxima temporada');
    expect(sellable({ ...again, round: s.round + 3 }, 0)).toEqual([BENIDORM]);
  });
  it('límites: ni por debajo del banco, ni a medias, ni tras una obra, ni en la última ronda de la corta', () => {
    const s = owned(raw(5, { partners: true }), BENIDORM, 0, 1);
    expect(bankPrice(s, BENIDORM)).toBe(390);
    const go = (x: HState, k = 450) => act(x, 0, { t: 'auction', town: BENIDORM, k });
    expect(go(s, 380)).toContain('El banco');
    expect(go(s, 455)).toContain('diez en diez');
    expect(go(s, 1010)).toContain('Nadie lleva');
    expect(go(owned(s, BENIDORM, 0, 1, 2))).toContain('a medias');
    expect(go(owned(s, BENIDORM, 1, 1))).toContain('no es tuyo');
    expect(go(ok(act(owned(s, COMBARRO, 0), 0, { t: 'build', town: COMBARRO })))).toContain('En cada turno');
    expect(go({ ...s, lap: [0, 3, 0, 0, 0] })).toContain('última ronda');
    expect(go({ ...s, raw: undefined })).toContain('antes de tirar');
  });
  it('con dos jugadores solo puja uno', () => {
    const s = ok(act(owned(raw(2), BENIDORM, 0), 0, { t: 'auction', town: BENIDORM, k: 320 }));
    expect(pending(s)).toEqual([1]);
    expect(ok(act(ok(act(s, 1, { t: 'bid', k: 330 })), 0, { t: 'sell', yes: true })).cash).toEqual([1330, 670]);
  });
  it('los becarios cobran la mitad y con un uno o un dos se cae la obra', () => {
    const s = owned(raw(), BENIDORM, 0, 1);
    expect([buildShare(s, BENIDORM), cheapShare(s, BENIDORM)]).toEqual([290, 145]);
    const seen = new Map<number, number>();
    for (let seed = 1; seed < 60; seed++) {
      const r = ok(act({ ...s, seed }, 0, { t: 'build', town: BENIDORM, cheap: true }));
      const x = r.log[0];
      if (x.t !== 'build' && x.t !== 'crash') throw new Error(x.t);
      expect(r.cash[0]).toBe(855);
      expect(r.works).toBe(BENIDORM);
      expect([x.t, r.stars[BENIDORM]]).toEqual((x.die ?? 0) <= 2 ? ['crash', 1] : ['build', 2]);
      seen.set(x.die ?? 0, 1);
    }
    expect(seen.size).toBe(6);
    // Si solo llega para becarios, también se puede.
    expect(buildable({ ...s, cash: [200, 0, 0, 0] }, 0)).toEqual([BENIDORM]);
    expect(act({ ...s, cash: [200, 0, 0, 0] }, 0, { t: 'build', town: BENIDORM })).toContain('No te llega');
  });
  it('Hacienda cobra el 10 % de lo declarado y, a quien pilla, el doble de lo escondido', () => {
    const start: HState = { ...raw(3), cash: [1000, 905, 5], phase: 'event', event: { kind: 'hacienda', from: 'square', options: [] }, secret: [-1, -1, 0] };
    expect(act(start, 0, { t: 'declare', k: 1010 })).toContain('más de lo que llevas');
    const who = new Set<number>();
    for (let seed = 1; seed < 40; seed++) {
      const r = ok(act(ok(act({ ...start, seed }, 0, { t: 'declare', k: 800 })), 1, { t: 'declare', k: 900 }));
      const x = r.log.find((y) => y.t === 'tax');
      if (x?.t !== 'tax') throw new Error('sin Hacienda');
      who.add(x.who);
      expect(r.cash).toEqual([x.who === 0 ? 520 : 920, 815, 5]);
      expect([x.hidden, x.fine]).toEqual(x.who === 0 ? [200, 400] : [0, 0]);
    }
    expect([...who].sort()).toEqual([0, 1, 2]);
  });
  it('la multa se lleva, como mucho, lo que se lleva encima: por Hacienda no se arruina nadie', () => {
    const start: HState = { ...raw(2, { laps: 0 }), round: RISE_FROM + 1, cash: [1000, 50], phase: 'event', event: { kind: 'hacienda', from: 'square', options: [] }, secret: [-1, -1] };
    for (let seed = 1; seed < 20; seed++) {
      const r = ok(act(ok(act({ ...start, seed }, 0, { t: 'declare', k: 0 })), 1, { t: 'declare', k: 0 }));
      expect(Math.min(...r.cash)).toBe(0);
      expect([r.phase === 'over', r.out]).toEqual([false, [0, 0]]);
    }
  });
  it('antes de la sentencia, el dueño puede pasarle un sobre al inspector, que hace lo que quiere', () => {
    const s: HState = { ...owned(raw(3, { laps: 0 }), BENIDORM, 1, 2), out: [1, 0, 0], round: RISE_FROM, cash: [0, 400, 900] };
    const r = landOn(s, sq(BENIDORM));
    expect([r.phase, pending(r)]).toEqual(['bribe', [1]]);
    expect(act(r, 1, { t: 'bribe', k: 500 })).toContain('No tienes');
    expect(act(r, 1, { t: 'bribe', k: 70 })).toContain('Elige');
    const paid = ok(act(r, 1, { t: 'bribe', k: 200 }));
    expect([paid.phase, pending(paid), paid.cash, paid.bites]).toEqual(['inspect', [0], [0, 200, 900], [200, 0, 0]]);
    expect(ok(act(paid, 0, { t: 'rule', what: 'baja' })).verdicts?.[BENIDORM]?.pct).toBeLessThan(0);
    // Sin un duro no hay nada que ofrecer.
    expect(landOn({ ...s, cash: [0, 40, 900] }, sq(BENIDORM)).phase).toBe('inspect');
  });
  it('sin la regla, nada de esto aparece', () => {
    const s = owned({ ...raw(4, { laps: 0 }), raw: undefined }, BENIDORM, 0, 1);
    expect([sellable(s, 0), act(s, 0, { t: 'build', town: BENIDORM, cheap: true })].map((x) => (Array.isArray(x) ? x.length : typeof x === 'string' ? x : x.log[0].t))).toEqual([0, 'build']);
  });
  it('partidas enteras: terminan, cuadran y usan todas las reglas', { timeout: 30_000 }, () => {
    const seen: Record<string, number> = {};
    const levels: Level[] = ['maestro', 'tertulia', 'paseo', 'maestro', 'tertulia', 'paseo'];
    for (let g = 0; g < 60; g++) {
      const n = 2 + (g % 5);
      let s = create(n, { laps: g % 2 ? 0 : 3, partners: true, race: true, plus: true, raw: true, perNight: g % 3 > 0, folk: Array.from({ length: n }, (_, i) => i) }, g + 1);
      const rng = ((x) => () => ((x = (x * 16807) % 2147483647) / 2147483647))(g + 11);
      for (let k = 0; s.phase !== 'over'; k++) {
        if (k > 6000) throw new Error('no termina');
        const i = pending(s)[0];
        const before = s;
        s = ok(act(s, i, decide(s, i, levels[i], rng)));
        expect(Math.min(...s.cash)).toBeGreaterThanOrEqual(0);
        expect(s.cash.every((c) => c % 5 === 0)).toBe(true);
        for (const x of s.log) {
          seen[x.t] = (seen[x.t] ?? 0) + 1;
          if (x.t === 'bids' && x.lot) expect(sum(s)).toBe(sum(before));
        }
      }
    }
    for (const t of ['lot', 'sold', 'tax', 'crash', 'bribe', 'arrive']) expect(seen[t], t).toBeGreaterThan(10);
  });
});

describe('Cuánto se suma o se quita al poner una cantidad', () => {
  it('va de diez y cien con poco dinero, y de cincuenta y quinientos con mucho', () => {
    expect(strides(0, 1500)).toEqual([10, 100]);
    expect(strides(480, 3360)).toEqual([10, 100]);
    expect(strides(0, 11240)).toEqual([50, 500]);
  });
});

describe('Pensión completa: noches con dado', () => {
  const nights = (n = 3, o = {}): HState => ({ ...make(n, { plus: true, raw: true, perNight: true, partners: false, ...o }), cash: Array(n).fill(20000) as number[], owner: Array(16).fill(-1) as number[] });
  it('al caer en el pueblo de otro se tira un dado y se paga por noche', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed < 80; seed++) {
      const s = landOn(owned(nights(), BENIDORM, 1, 2), sq(BENIDORM));
      const each = night(s, BENIDORM);
      expect([s.phase, pending(s), s.cash[0]]).toEqual(['nights', [0], 20000]);
      expect(s.log.at(-1)).toMatchObject({ t: 'arrive', seat: 0, town: BENIDORM, k: each });
      expect(act(s, 0, { t: 'roll' })).toBeTypeOf('string');
      expect(act(s, 1, { t: 'nights' })).toBeTypeOf('string');
      const r = ok(act({ ...s, seed }, 0, { t: 'nights' }));
      const x = r.log[0];
      if (x.t !== 'pay') throw new Error(x.t);
      expect(x).toMatchObject({ rolled: true, each, k: each * x.nights!, due: each * x.nights! });
      expect(r.cash).toEqual([20000 - x.k, 20000 + x.k, 20000]);
      expect(r.turn).toBe(1);
      seen.add(x.nights!);
    }
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it('las sociedades se proponen después de pagar', () => {
    const s = landOn(owned(nights(5, { partners: true }), BENIDORM, 1, 2), sq(BENIDORM));
    expect(s.phase).toBe('nights');
    expect(ok(act(s, 0, { t: 'nights' })).phase).toBe('partner');
  });
  it('en un hotel cerrado no hay dado ni se paga', () => {
    const s = owned(nights(3, { laps: 0 }), BENIDORM, 1, 2);
    s.closed![BENIDORM] = 5;
    const r = landOn(s, sq(BENIDORM));
    expect([r.log.at(-1)?.t, r.cash[0], r.turn]).toEqual(['shut', 20000, 1]);
  });
  it('en los puentes son siempre tres noches', () => {
    let s: HState = { ...owned(nights(), BENIDORM, 2, 1), phase: 'event', event: { kind: 'puente', from: 'square', options: [0, 1, 2, BENIDORM] }, secret: [-1, -1, -1] };
    const each = night(s, BENIDORM);
    for (const i of [0, 1, 2]) s = ok(act(s, i, { t: 'pick', town: i === 2 ? 0 : BENIDORM }));
    expect(s.cash).toEqual([20000 - 3 * each, 20000 - 3 * each, 20000 + 6 * each]);
  });
  it('sin entradas (partidas guardadas), unos pueblos son mucho más caros que otros, y más según la época del año', () => {
    const by = [...TOWNS].sort((a, b) => a.price - b.price);
    expect([by[0].name, by.at(-1)!.name, by.at(-2)!.name]).toEqual(['Aínsa', 'Marbella', 'Benidorm']);
    const [marbella, ainsa] = [10, 3];
    const summer = { round: 1, heat: -1, stars: [] as number[], perNight: true as const };
    const winter = { ...summer, round: 4 };
    expect(night(summer, marbella, 4)).toBeGreaterThan(night(winter, marbella, 4) * 2);
    expect(night(winter, ainsa, 4)).toBeGreaterThan(night(summer, ainsa, 4) * 2);
    expect(night(summer, marbella, 4)).toBeGreaterThan(night(summer, ainsa, 4) * 5);
  });
  it('hay el triple de dinero fuera de las noches; las partidas de antes siguen igual', () => {
    const cash = (o: object) => create(3, { laps: 3, partners: true, race: true, plus: true, ...o }, 3).cash;
    expect(cash({ perNight: true })).toEqual([6000, 7000, 8000]);
    expect(cash({})).toEqual([2000, 2200, 2400]);
    expect(landOn(nights(), 5).cash[0]).toBe(20000 + 900);
    expect(landOn(owned(nights(), BENIDORM, 0, 3), SQUARES.indexOf('I')).cash[0]).toBe(20000 - 180);
    const old = landOn(owned(make(), BENIDORM, 1, 2), sq(BENIDORM));
    expect(old.log.at(-1)).toMatchObject({ t: 'pay', k: 360 });
    expect(old.log.at(-1)).not.toHaveProperty('nights');
  });
});
