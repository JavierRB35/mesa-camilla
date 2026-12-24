import { describe, expect, it } from 'vitest';
import { HotelView } from '../src/games/hotel';
import { act, create, type HState } from '../src/games/hotel/rules';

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
