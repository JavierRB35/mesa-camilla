import { describe, expect, it } from 'vitest';
import { HotelView, HOTEL } from '../src/games/hotel';
import { leccion, LEYENDA, repasos, rondasDeRepaso, type Clave } from '../src/games/hotel/lecciones';
import { act, create, SQUARES, type HState } from '../src/games/hotel/rules';
import { decide } from '../src/games/hotel/ai';
import { defaultVariants, meta } from '../src/games/meta';
import type { TableConfig } from '../src/games/types';

const opts = { laps: 3, partners: true, race: true, plus: true, raw: true, perNight: true, doors: true, dirty: true, inspector: true, clock: true, teach: true, dear: true };
const game = (n = 4, more = {}): HState => create(n, { ...opts, ...more }, 5);
const SPECIAL = [...new Set(SQUARES.filter((q) => typeof q === 'string' && q !== 'S'))] as Clave[];
const ALL: Clave[] = ['meta', 'rotulos', 'casillas', 'turno', 'libre', 'noches', 'obra', 'becarios', 'salida', 'mantenimiento', 'subasta', 'entrada', 'trato', 'socios', 'prestamo', 'aval', 'estacion', 'rutas', 'precios', 'puesto', 'banco', ...SPECIAL];
const say = (k: Clave, s = game()) => leccion(k, s, { who: 'Mar', owner: 'Javi', town: 10, phones: false }).text;

describe('Pensión completa: el tutorial', () => {
  it('hay una explicación para cada dibujo del tablero', () => {
    expect(SPECIAL).toHaveLength(7);
    for (const k of SPECIAL) expect(say(k).length).toBeGreaterThan(20);
    expect(LEYENDA.map(({ at }) => SQUARES[at]).sort()).toEqual([...SPECIAL, 'S'].sort());
  });
  it('son cortas, se entienden solas y no dejan huecos', () => {
    for (const s of [game(), game(2, { laps: 0 }), game(6)])
      for (const k of ALL) {
        const text = say(k, s);
        expect(text.length, k).toBeLessThan(k === 'entrada' ? 260 : 190);
        expect(text, k).not.toMatch(/undefined|NaN|null|la mitad más/);
        expect(text, k).toMatch(/\.$/);
      }
  });
  it('las cifras son las de la partida', () => {
    expect(say('salida')).toContain('2.400 pesetas');
    expect(say('F')).toContain('150 pesetas');
    expect(say('L')).toContain('300 pesetas');
    expect(say('I')).toContain('60 pesetas');
    expect(say('libre')).toContain('500 pesetas');
    expect(say('meta')).toContain('tres vueltas');
    expect(say('meta', game(4, { laps: 0 }))).toContain('último que quede en pie');
    expect(say('estacion')).toContain('Es verano: la playa cobra un 50 % más');
    expect(say('estacion', { ...game(), sky: { no: 2, ms: 0, turns: 0, odd: true } })).toContain('Es verano lluvioso: el interior cobra');
  });
  it('en la primera ronda siempre queda algo que contar en cada tirada', () => {
    const s = game();
    expect(new Set(repasos(s, 0, -1)).size).toBe(5);
    expect(repasos(s, 1, -1)[0]).toBe('rutas');
    expect(repasos(s, 1, 2)[0]).toBe('estacion');
    expect(repasos({ ...s, sky: undefined }, 1, 2)).not.toContain('estacion');
    expect([2, 3, 4, 6].map((n) => rondasDeRepaso(game(n)))).toEqual([2, 2, 1, 1]);
  });

  const cfg = (v: Record<string, string>): TableConfig => ({ game: 'hotel', seats: [0, 1, 2].map((identity) => ({ kind: 'persona', name: `J${identity}`, identity })) as TableConfig['seats'], teams: null, variants: { ...defaultVariants('hotel'), ...v }, quick: false });
  it('viene puesto, se quita en las reglas y lo elegido se recuerda', () => {
    expect((HOTEL.create(cfg({}), 1) as HState).lessons).toEqual([]);
    expect((HOTEL.create(cfg({ explica: 'no' }), 1) as HState).lessons).toBeUndefined();
    expect(meta('hotel').variants.find((v) => v.key === 'explica')).toMatchObject({ def: 'si', keep: true });
  });
  it('lo explicado va con la partida: al retomarla no se repite', () => {
    const s = game();
    s.lessons!.push('meta', 'turno');
    const r = act(s, 0, decide(s, 0, 'tertulia', () => 0.5));
    if (typeof r === 'string') throw new Error(r);
    expect((JSON.parse(JSON.stringify(r)) as HState).lessons).toEqual(['meta', 'turno']);
  });

  /** Una mesa de tres con móvil, en plena explicación. */
  const table = (o: object = {}) => {
    const lesson = { title: 'La feria', text: 'Se cobra.', ok: new Set<number>(), done: false };
    const v = Object.create(HotelView.prototype, Object.getOwnPropertyDescriptors({
      alive: true, busy: true, flowing: false, state: game(3), shown: null, told: false, titulo: '', lastText: '', news: [], gone: [0, 0, 0], cash: [0, 0, 0], lesson,
      cfg: cfg({}), name: (i: number) => `J${i}`, seat: () => ({ kind: 'persona', identity: 0 }), sfx: () => undefined,
      phones: { hub: { paused: false, publish: () => undefined }, status: (i: number) => (i === 2 ? 'Sin conexión' : 'Con su móvil') }, app: { hasDialog: () => false }, ...o,
    })) as HotelView;
    return { v, lesson };
  };
  it('en el móvil sale la explicación, y se pasa cuando la han leído todos los conectados', () => {
    const { v, lesson } = table();
    expect(v.viewFor(0).lesson).toEqual({ title: 'La feria', text: 'Se cobra.', ok: false });
    expect(v.onCommand(0, { t: 'entendido', key: 'x' })).toEqual({ ok: true });
    expect([v.viewFor(0).lesson!.ok, v.viewFor(1).lesson!.ok, lesson.done]).toEqual([true, false, false]);
    v.onCommand(1, { t: 'entendido', key: 'x' });
    expect(lesson.done).toBe(true);
  });
  it('un «Entendido» que llega tarde no molesta', () => {
    const { v } = table({ lesson: null });
    expect(v.onCommand(0, { t: 'entendido', key: 'x' })).toEqual({ ok: true });
    expect(v.viewFor(0).lesson).toBeNull();
  });
});
