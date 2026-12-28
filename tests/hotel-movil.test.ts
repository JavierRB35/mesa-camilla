import { describe, expect, it } from 'vitest';
import { HotelView } from '../src/games/hotel';
import { act, create, type Act, type HState } from '../src/games/hotel/rules';

describe('Pensión completa: la maleta perdida en los móviles', () => {
  const start: HState = { ...create(3, { laps: 3, partners: true, race: true }, 7), phase: 'event', event: { kind: 'maleta', from: 'square', options: [] }, secret: [-1, -1, -1] };
  const view = (s: HState, busy: boolean): HotelView =>
    Object.create(HotelView.prototype, Object.getOwnPropertyDescriptors({
      alive: true, busy, flowing: false, state: s, seat: () => ({ kind: 'persona' }),
      phones: { hub: { paused: false } }, app: { hasDialog: () => false },
    }));
  const r = act(start, 1, { t: 'grab' });
  if (typeof r === 'string') throw new Error(r);
  const after = r;
  const cmd = { t: 'grab', key: String(start.rev) };

  it('quien llega tarde lo sabe al momento, aunque la tele aún lo esté contando', () => {
    for (const busy of [true, false]) expect(view(after, busy).onCommand(0, cmd)).toEqual({ ok: false, msg: 'Se te han adelantado.' });
  });
  it('a quien la cogió, un segundo toque no le dice que se le adelantaron', () => {
    expect(view(after, true).onCommand(1, cmd)).toEqual({ ok: true });
  });
  it('antes de que se pueda coger, la tele pide un momento', () => {
    expect(view(start, true).onCommand(0, cmd).msg).toContain('Un momento');
  });
});

describe('Pensión completa: el móvil no destripa el final', () => {
  const before: HState = { ...create(2, { laps: 0, partners: true, race: true }, 7), round: 14, turn: 0, cash: [10, 900] };
  before.owner[3] = 0;
  const after: HState = { ...structuredClone(before), phase: 'over', out: [1, 0], cash: [0, 910] };
  after.owner[3] = -1;
  const see = (o: object) =>
    (Object.create(HotelView.prototype, Object.getOwnPropertyDescriptors({
      alive: true, busy: true, flowing: false, state: after, shown: null, told: false, titulo: '', lastText: 'El banco le recompra Hondarribia.', news: [], gone: [0, 0], cash: [10, 900],
      cfg: { seats: ['Mar', 'Javi'].map((name, identity) => ({ kind: 'persona', name, identity })) }, name: (i: number) => ['Mar', 'Javi'][i], seat: (i: number) => ({ kind: 'persona', identity: i }), ...o,
    })) as HotelView).viewFor(0);
  it('mientras la tele cuenta la última jugada, ni ganador ni pueblos perdidos', () => {
    const v = see({ shown: before });
    expect([v.over, v.result, v.title]).toEqual([false, '', 'Mira la tele']);
    expect(v.mine.map((x) => x.t)).toEqual([3]);
    // Ya sin jugada que contar, pero antes de que la tele lo diga.
    expect(see({}).result).toBe('');
  });
  it('cuando la tele dice quién gana, el móvil también', () => {
    const v = see({ told: true, gone: [1, 0] });
    expect([v.over, v.result, v.title]).toEqual([true, 'Gana Javi', 'Fin de la partida']);
    expect(v.news).toBe('Has quedado en el puesto 2.');
  });
});

describe('Pensión completa: noches y ventas desde el móvil', () => {
  const base: HState = { ...create(3, { laps: 3, partners: true, race: true, plus: true, raw: true, perNight: true }, 7), turn: 1 };
  base.owner[7] = 0;
  /** Lo que hace la tele con lo que llega del móvil. */
  const send = (s: HState, seat: number, cmd: { t: string; yes?: boolean }) => {
    const did: Act[] = [];
    const v = Object.create(HotelView.prototype, Object.getOwnPropertyDescriptors({
      alive: true, busy: false, flowing: false, state: s, seat: () => ({ kind: 'persona' }),
      phones: { hub: { paused: false } }, app: { hasDialog: () => false }, perform: (_: number, a: Act) => did.push(a),
    })) as HotelView;
    return [v.onCommand(seat, { ...cmd, key: String(s.rev) }).ok, did];
  };
  it('quien duerme tira el dado desde su móvil, y nadie más', () => {
    const s: HState = { ...base, phase: 'nights', town: 7 };
    expect(send(s, 1, { t: 'nights' })).toEqual([true, [{ t: 'nights' }]]);
    expect(send(s, 0, { t: 'nights' })).toEqual([false, []]);
  });
  it('quien subasta su pueblo dice desde su móvil si vende', () => {
    const s: HState = { ...base, turn: 0, phase: 'sell', town: 7, lot: { seat: 0, min: 500 }, best: { seat: 2, k: 900, bids: [-2, 0, 900] } };
    for (const yes of [true, false]) expect(send(s, 0, { t: 'sell', yes })).toEqual([true, [{ t: 'sell', yes }]]);
    expect(send(s, 2, { t: 'sell', yes: true })).toEqual([false, []]);
  });
});
