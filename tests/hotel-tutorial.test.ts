import { describe, expect, it } from 'vitest';
import { HotelView, HOTEL } from '../src/games/hotel';
import { leccion, LEYENDA, paraQuien, repasos, rondasDeRepaso, type Clave } from '../src/games/hotel/lecciones';
import { act, create, SQUARES, type HState } from '../src/games/hotel/rules';
import { decide } from '../src/games/hotel/ai';
import { defaultVariants, meta } from '../src/games/meta';
import { emptySave, sanitizeSave, type SaveData } from '../src/core/save';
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
    expect((HOTEL.create(cfg({ lecciones: 'no' }), 1) as HState).lessons).toBeUndefined();
    expect(meta('hotel').variants.find((v) => v.key === 'lecciones')).toMatchObject({ def: 'si', keep: true });
  });
  it('lo explicado va con la partida: al retomarla no se repite', () => {
    const s = game();
    s.lessons!.push('meta', 'turno');
    const r = act(s, 0, decide(s, 0, 'tertulia', () => 0.5));
    if (typeof r === 'string') throw new Error(r);
    expect((JSON.parse(JSON.stringify(r)) as HState).lessons).toEqual(['meta', 'turno']);
  });

  describe('a quién le toca', () => {
    /** Lo que haría la tele: preguntar a quién le sale y apuntarlo. */
    const table = (n: number, people: number[], known: [number, Clave][] = []) => {
      const s = game(n);
      const tell = (k: Clave, at: number | 'todos', round: number, turn = 0): number[] => {
        const now = round * n + (at === 'todos' ? turn : at);
        const who = paraQuien(k, s, at, now, people, (i) => known.some(([p, q]) => p === i && q === k));
        if (who.length) {
          if (!s.lessons!.includes(k)) s.lessons!.push(k);
          s.taught = { ...s.taught, [k]: [now, ...(s.taught?.[k] ?? []).slice(1), ...who] };
        }
        return who;
      };
      return { s, tell, known };
    };
    it('le sale cada vez que le pasa, hasta que dice que ya lo sabe, y lo demás sigue saliendo', () => {
      const { tell, known } = table(4, [0, 1, 2, 3]);
      expect(tell('F', 2, 1)).toEqual([2]);
      expect(tell('F', 2, 2)).toEqual([2]);
      known.push([2, 'F']);
      expect(tell('F', 2, 3)).toEqual([]);
      expect(tell('L', 2, 3)).toEqual([2]);
      expect(tell('F', 3, 4)).toEqual([3]);
    });
    it('lo mismo no se repite a otro hasta que pasa una vuelta', () => {
      const { tell } = table(4, [0, 1, 2, 3]);
      expect(tell('libre', 3, 1)).toEqual([3]);
      expect(tell('libre', 0, 2)).toEqual([]);
      expect(tell('libre', 1, 2)).toEqual([]);
      expect(tell('libre', 0, 3)).toEqual([0]);
    });
    it('el turno se le acaba explicando a todos', () => {
      for (const n of [2, 4, 6]) {
        const { tell } = table(n, Array.from({ length: n }, (_, i) => i));
        const seen = new Set<number>();
        for (let r = 1; r <= n; r++) for (let i = 0; i < n; i++) tell('turno', i, r).forEach((x) => seen.add(x));
        expect(seen.size).toBe(n);
      }
    });
    it('lo de toda la mesa, a quienes no lo saben; y los repasos, una vez por partida', () => {
      const { tell } = table(4, [0, 1, 2], [[1, 'subasta'], [1, 'meta']]);
      expect(tell('meta', 'todos', 1)).toEqual([0, 2]);
      expect(tell('meta', 'todos', 5)).toEqual([]);
      expect(tell('subasta', 'todos', 2)).toEqual([0, 2]);
      expect(tell('subasta', 'todos', 2, 3)).toEqual([]);
      expect(tell('subasta', 'todos', 3)).toEqual([0, 2]);
    });
    it('lo de una máquina se cuenta solo la primera vez, y nada si todos lo saben', () => {
      const { tell } = table(3, [0, 1], [[0, 'P'], [1, 'P']]);
      expect(tell('obra', 2, 1)).toEqual([0, 1]);
      expect(tell('obra', 2, 4)).toEqual([]);
      expect(tell('obra', 1, 5)).toEqual([1]);
      expect(tell('P', 2, 1)).toEqual([]);
    });
  });

  /** Una mesa de tres con móvil, en plena explicación. */
  const table = (o: object = {}) => {
    const lesson = { key: 'F', who: [0, 1, 2], title: 'La feria', text: 'Se cobra.', ok: new Set<number>(), done: false, at: -1e9 };
    const save = { data: emptySave(), update(fn: (d: SaveData) => void) { fn(this.data); } };
    const v = Object.create(HotelView.prototype, Object.getOwnPropertyDescriptors({
      alive: true, busy: true, flowing: false, state: game(3), shown: null, told: false, titulo: '', lastText: '', news: [], gone: [0, 0, 0], cash: [0, 0, 0], lesson,
      cfg: cfg({}), name: (i: number) => `J${i}`, seat: (i: number) => ({ kind: 'persona', identity: 0, name: `J${i}` }), sfx: () => undefined,
      phones: { hub: { paused: false, publish: () => undefined }, status: (i: number) => (i === 2 ? 'Sin conexión' : 'Con su móvil') }, app: { hasDialog: () => false, save }, ...o,
    })) as HotelView;
    return { v, lesson, save };
  };
  it('en el móvil sale la explicación, y se pasa cuando la han leído todos los conectados', () => {
    const { v, lesson } = table();
    expect(v.viewFor(0).lesson).toEqual({ title: 'La feria', text: 'Se cobra.', ok: false });
    expect(v.onCommand(0, { t: 'entendido', key: 'x' })).toEqual({ ok: true });
    expect([v.viewFor(0).lesson!.ok, v.viewFor(1).lesson!.ok, lesson.done]).toEqual([true, false, false]);
    v.onCommand(1, { t: 'entendido', key: 'x' });
    expect(lesson.done).toBe(true);
  });
  it('«Ya lo sé» en un móvil quita solo esa explicación, y solo a quien lo pulsa', () => {
    const { v, lesson, save } = table();
    v.onCommand(1, { t: 'entendido', known: true, key: 'x' });
    v.onCommand(0, { t: 'entendido', key: 'x' });
    expect(lesson.done).toBe(true);
    expect(save.data.sabidas).toEqual({ J1: ['F'] });
    expect(sanitizeSave(JSON.parse(JSON.stringify(save.data))).sabidas).toEqual({ J1: ['F'] });
    expect(sanitizeSave({ version: 3, sabidas: { J1: ['F', 3, 'F'], J2: 'todo' } }).sabidas).toEqual({ J1: ['F'] });
  });
  it('a quien no va la explicación no le sale en el móvil ni hace esperar', () => {
    const { v, lesson } = table();
    lesson.who = [1];
    expect(v.viewFor(0).lesson).toBeNull();
    v.onCommand(0, { t: 'entendido', key: 'x' });
    expect(lesson.done).toBe(false);
    v.onCommand(1, { t: 'entendido', key: 'x' });
    expect(lesson.done).toBe(true);
  });
  it('un «Entendido» que llega tarde no molesta', () => {
    const { v } = table({ lesson: null });
    expect(v.onCommand(0, { t: 'entendido', key: 'x' })).toEqual({ ok: true });
    expect(v.viewFor(0).lesson).toBeNull();
  });
});
