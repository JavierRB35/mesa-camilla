import { describe, expect, it } from 'vitest';
import { act, alive, create, elapse, inSeason, isOut, leaders, night, pending, PEAK, QUIET, SAFE_ROUNDS, season, SEASON_MS, skyOf, STAYS, TOWNS, WARN_MS, warm, type HState, type Step } from '../src/games/hotel/rules';
import { decide } from '../src/games/hotel/ai';
import { STAY_ART, TODAS } from '../src/games/hotel/gracias';
import { Rng } from '../src/core/rng';

const opts = { laps: 3, partners: false, race: false, plus: true, perNight: true, doors: true, inspector: true, clock: true };
const game = (n = 3, seed = 5, more = {}): HState => create(n, { ...opts, ...more }, seed);
const ok = (r: HState | string): HState => {
  if (typeof r === 'string') throw new Error(r);
  return r;
};
/** `who` ha caído en el pueblo 10 (Marbella) terminado, que es de `owner`, y no le queda nada. */
const broke = (s0: HState, who: number, owner: number, round: number): HState => {
  const s = structuredClone(s0);
  s.owner = s.owner.map((_, t) => (t === 10 ? owner : -1));
  s.stars = s.stars.map((_, t) => (t === 10 ? 4 : 0));
  s.half = s.half.map(() => -1);
  return { ...s, round, turn: who, phase: 'nights', town: 10, cash: s.cash.map((c, i) => (i === who ? 0 : c)) };
};
const steps = <T extends Step['t']>(s: HState, t: T) => s.log.filter((x): x is Extract<Step, { t: T }> => x.t === t);
/** Juegan las máquinas. `ms`: lo que tarda cada jugada. */
function machines(n: number, seed: number, ms: number, more = {}): { end: HState; log: Step[] } {
  const rng = new Rng(seed);
  let s = game(n, seed, { raw: true, dirty: true, ...more });
  const log: Step[] = [];
  for (let k = 0; k < 9000 && s.phase !== 'over'; k++) {
    const i = pending(s)[0];
    s = ok(act(s, i, decide(s, i, 'tertulia', () => rng.float())));
    elapse(s, ms);
    log.push(...s.log);
  }
  return { end: s, log };
}

describe('Inspector en la partida corta', () => {
  it('quien no puede pagar y no tiene nada que vender pasa a ser inspector, y sigue jugando', () => {
    const s = ok(act(broke(game(), 1, 0, SAFE_ROUNDS + 1), 1, { t: 'nights' }));
    expect(steps(s, 'out')).toMatchObject([{ seat: 1, place: 3 }]);
    expect(steps(s, 'dishes')).toHaveLength(0);
    expect(isOut(s, 1)).toBe(true);
    // En su turno visita el hotel que haya y decide.
    let t = ok(act({ ...structuredClone(s), phase: 'turn', event: null, turn: 1 }, 1, { t: 'roll' }));
    expect(t.phase).toBe('inspect');
    expect(t.visit?.town).toBe(10);
    t = ok(act(t, 1, { t: 'rule', what: 'baja' }));
    expect(t.verdicts?.[10]?.pct).toBeLessThan(0);
  });

  it('quien se queda a cero pero tiene pueblos no se arruina: los vende', () => {
    const s0 = broke(game(), 1, 0, 9);
    for (const t of [7, 8, 9]) {
      s0.owner[t] = 1;
      s0.stars[t] = 4;
    }
    s0.stars[10] = 0;
    const s = ok(act(s0, 1, { t: 'nights' }));
    expect(steps(s, 'sell').length).toBeGreaterThan(0);
    expect(isOut(s, 1)).toBe(false);
  });

  it('en las primeras rondas se friegan platos, y en las partidas guardadas de antes, siempre', () => {
    expect(steps(ok(act(broke(game(), 1, 0, SAFE_ROUNDS), 1, { t: 'nights' })), 'dishes')).toHaveLength(1);
    const old = game(3, 5, { inspector: false });
    expect(old.out).toBeUndefined();
    expect(steps(ok(act(broke(old, 1, 0, 12), 1, { t: 'nights' })), 'dishes')).toHaveLength(1);
  });

  it('si solo queda uno en pie, la partida acaba ahí y gana', () => {
    const s = ok(act(broke(game(2), 1, 0, 9), 1, { t: 'nights' }));
    expect(s.phase).toBe('over');
    expect(leaders(s)).toEqual([0]);
  });

  it('cuarenta sucesos, la mitad buenos y la mitad malos, de dos en dos y sin repetir', () => {
    expect(STAYS).toHaveLength(40);
    expect(STAYS.filter((x) => x.good)).toHaveLength(20);
    expect(new Set(STAYS.map((x) => x.text)).size).toBe(40);
    expect(STAY_ART).toHaveLength(40);
    const avg = (good: boolean) => STAYS.filter((x) => !!x.good === good).reduce((a, x) => a + x.pct, 0) / 20;
    expect(Math.abs(avg(true) - avg(false))).toBeLessThan(5);
    let seen = 0;
    for (let g = 1; g <= 40; g++) {
      const { log } = machines(5, g, 20_000);
      const all = log.filter((x) => x.t === 'stay').map((x) => x.stay);
      const first = all.slice(0, 40);
      expect(new Set(first).size).toBe(first.length);
      for (let k = 0; k + 1 < first.length; k += 2) expect(STAYS[first[k]].good).not.toBe(STAYS[first[k + 1]].good);
      seen += all.length;
    }
    expect(seen).toBeGreaterThan(40);
  });

  it('las cortas acaban siempre, y gana alguien que no se ha arruinado', () => {
    for (let g = 1; g <= 60; g++) {
      const { end } = machines(2 + (g % 5), g, 12_000);
      expect(end.phase).toBe('over');
      expect(alive(end).length).toBeGreaterThan(0);
      expect(leaders(end).every((i) => !isOut(end, i))).toBe(true);
    }
  });
});

describe('Estaciones por minutos', () => {
  const next = (s0: HState): HState => {
    // Un turno que no hace nada: la casilla de descanso.
    const s = structuredClone(s0);
    s.phase = 'buy';
    s.town = 0;
    s.owner[0] = -1;
    s.cash = s.cash.map(() => 0);
    return ok(act(s, s.turn, { t: 'buy', yes: false }));
  };

  it('avisa cuando queda poco y cambia al empezar otro turno, nunca antes de los cinco minutos', () => {
    let s = game(3, 7);
    for (let k = 0; k < 3; k++) s = next(s);
    elapse(s, SEASON_MS - WARN_MS - 1);
    s = next(s);
    expect(steps(s, 'soon')).toHaveLength(0);
    elapse(s, 1);
    s = next(s);
    expect(steps(s, 'soon')).toMatchObject([{ season: 1 }]);
    expect(season(s)).toBe(0);
    s = next(s);
    expect(steps(s, 'soon')).toHaveLength(0);
    elapse(s, WARN_MS);
    expect(season(s)).toBe(0);
    s = next(s);
    expect(steps(s, 'season')).toMatchObject([{ season: 1 }]);
    expect(season(s)).toBe(1);
    expect(s.sky).toMatchObject({ no: 1, ms: 0, turns: 0 });
  });

  it('aunque un turno dure media hora, primero avisa y luego cambia', () => {
    let s = game(3, 7);
    elapse(s, 30 * 60_000);
    for (let k = 0; k < 2; k++) s = next(s);
    expect(steps(s, 'soon')).toHaveLength(1);
    expect(season(s)).toBe(0);
    s = next(s);
    expect(season(s)).toBe(1);
  });

  it('con gente rápida o lenta, cada temporada dura como poco una ronda y los minutos que tocan', () => {
    for (const ms of [3_000, 25_000, 90_000]) {
      const { end, log } = machines(4, 11, ms);
      const turns = log.filter((x) => x.t === 'season').length;
      expect(end.sky?.no).toBe(turns);
      expect(turns).toBeLessThanOrEqual(end.round);
      if (ms > 3_000) expect(turns).toBeGreaterThan(2);
    }
  });

  it('en temporada alta, el mismo hotel cobra el triple que en baja', () => {
    const s = game();
    s.owner[10] = 0;
    s.stars[10] = 4;
    const summer = night(s, 10);
    s.sky!.no = 1;
    expect(PEAK / QUIET).toBe(3);
    expect(summer / night(s, 10)).toBeCloseTo(3, 1);
  });

  it('invierno caluroso: cobra la playa; verano lluvioso: cobra el interior', () => {
    const s = game();
    const beach = TOWNS.findIndex((t) => t.kind === 'p');
    const inland = TOWNS.findIndex((t) => t.kind === 'i');
    const see = (no: number, odd?: true) => {
      s.sky = { no, ms: 0, turns: 0, ...(odd ? { odd } : {}) };
      return [skyOf(s), warm(s), inSeason(s, beach), inSeason(s, inland)];
    };
    expect(see(0)).toEqual(['sol', true, true, false]);
    expect(see(1)).toEqual(['nieve', false, false, true]);
    expect(see(1, true)).toEqual(['calor', true, true, false]);
    expect(see(2, true)).toEqual(['lluvia', false, false, true]);
  });

  it('sale rara una de cada cuatro, y nunca dos seguidas', () => {
    let all = 0;
    let odd = 0;
    for (let g = 1; g <= 80; g++) {
      const seq = machines(4, g, 45_000).log.filter((x) => x.t === 'season').map((x) => !!x.odd);
      seq.forEach((x, k) => expect(x && seq[k - 1]).toBeFalsy());
      all += seq.length;
      odd += seq.filter(Boolean).length;
    }
    expect(odd / all).toBeGreaterThan(0.18);
    expect(odd / all).toBeLessThan(0.33);
  });

  it('las partidas guardadas de antes siguen cambiando cada tres rondas', () => {
    const s = game(3, 5, { clock: false });
    expect(s.sky).toBeUndefined();
    elapse(s, 99 * 60_000);
    expect([1, 3, 4, 6, 7].map((round) => season({ ...s, round }))).toEqual([0, 0, 1, 1, 0]);
  });

  it('el «clima cambiático» tiene frases de sobra para cada tiempo raro', () => {
    for (const k of ['climaCalor', 'climaLluvia'] as const) expect(new Set(TODAS[k]).size).toBeGreaterThanOrEqual(8);
  });
});
