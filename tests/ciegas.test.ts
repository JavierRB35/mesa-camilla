import { describe, expect, it, vi } from 'vitest';
import { MAX_DIBUJOS } from '../src/core/save';
import { CIEGAS } from '../src/games/ciegas';
import { gameGuide } from '../src/games/guide';
import { era, PALABRAS, saca, sinArticulo } from '../src/games/ciegas/palabras';
import { abrirLoco, acabar, actual, borra, candidatos, cerrarVotos, corregir, create, empezarLoco, especial, gana, ganadores, listo, marcar, miDibujo, otroObjeto, puntos, recoger, repartir, repetirLoco, seguir, traza, ultimo, valor, votar, type CState } from '../src/games/ciegas/rules';
import { dibujoPath } from '../src/games/ciegas/lienzo';
import { codifica, descodifica, encaja, gasta, MAX_ENVIO, MAX_PUNTOS, mide, suaviza, valido, type Punto, type Tramo } from '../src/games/ciegas/trazos';

function rnd(seed: number): () => number {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}
const azar = rnd(5);
const saco = (fuera: string[]) => saca('mezcla', fuera, [], azar);
const RAYA = codifica([[100, 200], [300, 400]]);
const ok = (r: CState | string): CState => {
  if (typeof r === 'string') throw new Error(r);
  return r;
};
const nueva = (n = 4, rondas = 1, loco = false) => create(n, { rondas, loco, nivel: 'mezcla', seg: 45 }, 7);
/** Todos dibujan una raya, salvo quien esté en `nada`. */
function dibujada(s: CState, nada: number[] = []): CState {
  let t = repartir(s, saco);
  for (let i = 0; i < s.n; i++) if (!nada.includes(i)) t = ok(traza(t, i, 0, RAYA));
  return t;
}

describe('A ciegas: palabras', () => {
  const todas = [...PALABRAS.facil, ...PALABRAS.dificil];
  it('hay de sobra, sin repetir, con artículo y cortas para el rótulo de la galería', () => {
    expect(new Set(todas.map((p) => sinArticulo(p))).size).toBe(todas.length);
    for (const l of [PALABRAS.facil, PALABRAS.dificil]) expect(l.length).toBeGreaterThan(MAX_DIBUJOS);
    for (const p of todas) {
      expect(p, p).toMatch(/^(un|una|unos|unas|el|la) \S/);
      expect(sinArticulo(p).length, p).toBeLessThanOrEqual(11);
      expect(p.length, p).toBeLessThanOrEqual(24);
    }
    expect(era('unas gafas')).toBe('Eran unas gafas');
    expect(era('el sol')).toBe('Era el sol');
  });

  it('no repite las de la partida ni las recientes; si no quedan, la más antigua', () => {
    const vistas = PALABRAS.facil.slice(0, -1);
    expect(saca('facil', [], vistas, azar)).toBe(PALABRAS.facil[PALABRAS.facil.length - 1]);
    expect(saca('facil', [PALABRAS.facil[0]], PALABRAS.facil, azar)).toBe(PALABRAS.facil[1]);
  });
});

describe('A ciegas: trazos', () => {
  it('van y vuelven, y lo mal escrito se rechaza', () => {
    const pts: Punto[] = [[0, 1000], [35, 36], [999, 1]];
    expect(descodifica(codifica(pts))).toEqual(pts);
    expect(valido(codifica(pts))).toBe(true);
    for (const x of ['', 'abc', 'zzzz', 'AAAA', '00 0', 7, null, '0000'.repeat(MAX_ENVIO + 1)]) expect(valido(x)).toBe(false);
  });

  it('la punta avanza lo justo en cada fotograma y no se pierde línea por el camino', () => {
    const linea = (): Tramo[] => [{ a: null, b: [0, 0] }, { a: [0, 0], b: [30, 0] }, { a: [30, 0], b: [30, 40] }, { a: null, b: [500, 500] }];
    const cola = linea();
    const pintado: Tramo[] = [];
    const pasos: number[] = [];
    while (cola.length) {
      const x = gasta(cola, 7);
      pasos.push(mide(x));
      pintado.push(...x);
    }
    expect(pasos.every((n, i) => i === pasos.length - 1 || Math.abs(n - 7) < 1e-6)).toBe(true);
    expect(mide(pintado)).toBeCloseTo(mide(linea()));
    // Cada trozo empieza donde acabó el anterior, y los puntos sueltos también salen.
    pintado.forEach((x, i) => i && x.a && expect(x.a).toEqual(pintado[i - 1].b));
    expect(pintado.filter((x) => !x.a).map((x) => x.b)).toEqual([[0, 0], [500, 500]]);
    expect(gasta(linea(), 0)).toEqual([{ a: null, b: [0, 0] }]);
  });

  it('un toque sin arrastrar deja su punto en la miniatura', () => {
    // En SVG, un «mover» solo no pinta nada: hace falta una línea, aunque no vaya a ningún sitio.
    expect(dibujoPath([codifica([[500, 500]])], 152)).toMatch(/^M\d+ \d+h0$/);
  });

  it('la línea suavizada empieza y acaba donde el dedo, y el dibujo cabe en su hueco', () => {
    const pts: Punto[] = [[0, 0], [200, 0], [200, 300], [50, 600]];
    const s = suaviza(pts);
    expect(s[0]).toEqual(pts[0]);
    expect(s[s.length - 1][0]).toBeCloseTo(50);
    expect(s[s.length - 1][1]).toBeCloseTo(600);
    const e = encaja([codifica(pts)], 400, 300, 10);
    for (const [x, y] of pts) {
      expect(x * e.k + e.dx).toBeGreaterThanOrEqual(9);
      expect(x * e.k + e.dx).toBeLessThanOrEqual(391);
      expect(y * e.k + e.dy).toBeGreaterThanOrEqual(9);
      expect(y * e.k + e.dy).toBeLessThanOrEqual(291);
    }
  });

  it('un trazo largo llega por partes; borrar lo quita todo y la tinta se acaba', () => {
    let s = repartir(nueva(3), saco);
    s = ok(traza(s, 1, 0, RAYA));
    s = ok(traza(s, 1, 0, RAYA));
    s = ok(traza(s, 1, 1, RAYA));
    expect(miDibujo(s, 1)!.trazos).toEqual([RAYA + RAYA, RAYA]);
    expect(traza(s, 1, 5, RAYA)).toBeTypeOf('string');
    expect(miDibujo(borra(s, 1), 1)!.trazos).toEqual([]);
    const largo = '0000'.repeat(MAX_ENVIO);
    let r: CState | string = s;
    for (let i = 0; typeof r !== 'string'; i++) {
      s = r;
      r = traza(s, 1, 2, largo);
      expect(i).toBeLessThan(MAX_PUNTOS / MAX_ENVIO + 2);
    }
    expect(r).toMatch(/tinta/);
  });
});

describe('A ciegas: reglas', () => {
  it('cada uno recibe un objeto distinto y puede pedir otro una vez, antes de dibujar', () => {
    let s = repartir(nueva(6), saco);
    expect(new Set(s.dibujos.map((d) => d.palabra)).size).toBe(6);
    const antes = miDibujo(s, 2)!.palabra;
    s = ok(otroObjeto(s, 2, saco));
    expect(miDibujo(s, 2)!.palabra).not.toBe(antes);
    expect(otroObjeto(s, 2, saco)).toBeTypeOf('string');
    s = ok(traza(s, 3, 0, RAYA));
    expect(otroObjeto(s, 3, saco)).toBeTypeOf('string');
    expect(listo(s, 0).listos).toEqual([true, false, false, false, false, false]);
    expect(listo(listo(s, 0), 0, false).listos[0]).toBe(false);
  });

  it('cuanto antes se acierta, más puntos: 3, 2 y 1', () => {
    expect([0, 0.39, 0.4, 0.79, 0.8, 1, 3].map(valor)).toEqual([3, 3, 2, 2, 1, 1, 1]);
  });

  it('suman lo mismo quien acierta y el autor; con dos a la vez, los tres; si nadie acierta, nadie', () => {
    let s = recoger(dibujada(nueva(4)));
    expect(s.cola).toEqual([0, 1, 2, 3]);
    expect(marcar(s, 0, 3)).toBeTypeOf('string'); // el autor no adivina lo suyo
    s = ok(marcar(s, 2, 3));
    expect(puntos(s)).toEqual([3, 0, 3, 0]);
    s = ok(corregir(s, 3));
    expect(puntos(s)).toEqual([3, 0, 3, 3]);
    s = ok(corregir(s, 2));
    expect(puntos(s)).toEqual([3, 0, 0, 3]);
    s = ok(marcar(seguir(s, saco), null, 1));
    expect(gana(s, actual(s)!)).toEqual([0, 0, 0, 0]);
    expect(puntos(s)).toEqual([3, 0, 0, 3]);
  });

  it('quien no ha dibujado nada no sale, y si no ha dibujado nadie se pasa a la ronda siguiente', () => {
    expect(recoger(dibujada(nueva(3), [1])).cola).toEqual([0, 2]);
    const s = recoger(repartir(nueva(3, 2), saco));
    expect([s.fase, s.ronda]).toEqual(['prep', 2]);
  });

  it('cada truco del lápiz loco tuerce el trazo, y los cuatro salen con cuatro jugadores', () => {
    let s: CState = abrirLoco({ ...nueva(4, 1, true), ronda: 2 }, saco);
    const salen: Record<string, Punto> = {};
    for (let i = 0; i < 4; i++) {
      expect(actual(s)!.autor).toBe(i);
      s = empezarLoco(s);
      expect(traza(s, (i + 1) % 4, 0, RAYA)).toBeTypeOf('string'); // solo dibuja quien tiene el turno
      s = ok(traza(s, i, 0, codifica([[100, 200]])));
      const d = actual(s)!;
      salen[d.truco!] = descodifica(d.trazos[0])[0];
      expect(actual(repetirLoco(s))!.trazos).toEqual([]);
      s = seguir(ok(marcar(s, (i + 1) % 4, 1)), saco);
    }
    expect(salen).toEqual({ espejo: [900, 200], retraso: [100, 200], reves: [100, 800], giro: [800, 100] });
    expect(s.fase).toBe('galeria');
  });

  it('el más desastroso suma un punto; nadie vota el suyo y el empate premia a los dos', () => {
    let s = recoger(dibujada(nueva(3)));
    for (let i = 0; i < 3; i++) s = seguir(ok(marcar(s, null, 1)), saco);
    expect(s.fase).toBe('galeria');
    expect(votar(s, 0, 0)).toBeTypeOf('string');
    s = ok(votar(s, 0, 1));
    s = ok(votar(s, 1, 2));
    const empate = cerrarVotos(s);
    expect(empate.desastres).toEqual([1, 2]);
    expect(puntos(empate)).toEqual([0, 1, 1]);
    s = cerrarVotos(ok(votar(s, 2, 1)));
    expect(puntos(s)).toEqual([0, 1, 0]);
    expect(ganadores(acabar(s))).toEqual([1]);
    expect(cerrarVotos({ ...s, fase: 'galeria', votos: [null, null, null] }).desastres).toEqual([]);
  });

  it('partidas enteras de 3 a 6: cada uno dibuja una vez por ronda y todo acaba en la galería', () => {
    for (const n of [3, 4, 5, 6])
      for (const loco of [true, false]) {
        const r = rnd(n * 31);
        let s = nueva(n, 3, loco);
        for (let k = 0; s.fase !== 'fin'; k++) {
          expect(k).toBeLessThan(300);
          if (s.fase === 'prep') s = especial(s) ? abrirLoco(s, saco) : repartir(s, saco);
          else if (s.fase === 'dibuja') {
            for (let i = 0; i < n; i++) s = ok(traza(s, i, 0, RAYA));
            s = recoger(s);
          } else if (s.fase === 'turno') s = empezarLoco(s);
          else if (s.fase === 'loco' && !actual(s)!.trazos.length) s = ok(traza(s, actual(s)!.autor, 0, RAYA));
          else if (s.fase === 'ensena' || s.fase === 'loco') s = ok(marcar(s, r() < 0.3 ? null : (actual(s)!.autor + 1 + Math.floor(r() * (n - 1))) % n, 1 + Math.floor(r() * 3)));
          else if (s.fase === 'solucion') s = seguir(s, saco);
          else if (s.fase === 'galeria') s = cerrarVotos(ok(votar(s, 0, candidatos(s).find((i) => s.dibujos[i].autor !== 0)!)));
          else s = acabar(s);
          expect(JSON.parse(JSON.stringify(s))).toEqual(s);
        }
        expect(s.dibujos.length).toBe(n * (loco ? 4 : 3));
        expect(new Set(s.dibujos.map((d) => d.palabra)).size).toBe(s.dibujos.length);
        // Quien acierta y el autor suman lo mismo, y el desastre, uno.
        const suma = s.dibujos.reduce((x, d) => x + 2 * (d.quien.length ? d.vale : 0), 0) + 1;
        expect(puntos(s).reduce((a, b) => a + b, 0)).toBe(suma);
      }
  });
});

describe('A ciegas: modalidades', () => {
  const mesa = (n: number, variants: Record<string, string>, quick = false) =>
    CIEGAS.create({ game: 'ciegas', seats: Array.from({ length: n }, (_, i) => ({ kind: 'persona' as const, name: `J${i}`, identity: i })), teams: null, variants, quick }, 11);

  it('de serie, las dos; también solo a ciegas o solo el lápiz loco', () => {
    expect(mesa(4, {})).toMatchObject({ rondas: 3, loco: true });
    expect(mesa(4, { modo: 'todo', rondas: '2' })).toMatchObject({ rondas: 2, loco: true });
    expect(mesa(4, { modo: 'ciegas' })).toMatchObject({ rondas: 3, loco: false });
    expect(mesa(4, { modo: 'loco' })).toMatchObject({ rondas: 0, loco: true, vueltas: 3 });
    expect(mesa(4, { modo: 'loco', rondas: '3' }, true)).toMatchObject({ rondas: 0, vueltas: 1 });
  });

  it('solo el lápiz loco: todos dibujan las mismas veces y con trucos distintos', () => {
    for (const n of [3, 4, 5, 6])
      for (const rondas of ['1', '2', '3']) {
        let s = mesa(n, { modo: 'loco', rondas });
        expect(especial(s)).toBe(true);
        s = abrirLoco(s, saco);
        let cierres = 0;
        while (s.fase !== 'galeria') {
          s = ok(traza(empezarLoco(s), actual(s)!.autor, 0, RAYA));
          s = ok(marcar(s, (actual(s)!.autor + 1) % n, 2));
          if (ultimo(s)) cierres++;
          s = seguir(s, saco);
        }
        expect(cierres).toBe(Number(rondas));
        for (let i = 0; i < n; i++) {
          const suyos = s.dibujos.filter((d) => d.autor === i);
          expect(suyos.length).toBe(Number(rondas));
          expect(new Set(suyos.map((d) => d.truco)).size).toBe(suyos.length);
        }
      }
  });

  it('la guía cuenta solo lo que se va a jugar', () => {
    expect(gameGuide('ciegas', { modo: 'ciegas' }).steps.join()).not.toMatch(/lápiz loco/);
    expect(gameGuide('ciegas', { modo: 'loco' }).steps.join()).not.toMatch(/en blanco/);
    expect(gameGuide('ciegas').steps.length).toBe(5);
  });
});

describe('A ciegas: el secreto', () => {
  const vista = (s: CState) =>
    Object.create(CIEGAS.view.prototype, Object.getOwnPropertyDescriptors({
      alive: true, state: s, table: { state: s }, cfg: { seats: Array.from({ length: s.n }, (_, i) => ({ identity: i, kind: 'persona' })) },
      name: (i: number) => `J${i}`, seat: (i: number) => ({ identity: i, kind: 'persona' }), cerrando: false, reloj: null, tinta: [], punta: null,
      phones: { hub: { paused: false } }, app: { hasDialog: () => false }, color: () => '#000', moja: vi.fn(),
    }));

  it('ningún móvil recibe el objeto de otro hasta que se ve en la tele', () => {
    let s = dibujada(nueva(4, 1, true));
    const mira = (s: CState) => {
      const v = vista(s);
      for (let seat = 0; seat < 4; seat++) {
        const txt = JSON.stringify(v.viewFor(seat));
        const enCurso = s.fase === 'dibuja' ? s.dibujos.slice(-4) : s.cola.slice(s.pos).map((i) => s.dibujos[i]);
        for (const d of enCurso) expect(txt.includes(`"${d.palabra}"`), `${s.fase}: ${d.palabra}`).toBe(d.autor === seat && (s.fase === 'dibuja' || d === actual(s)));
      }
    };
    mira(s);
    s = recoger(s);
    mira(s);
    s = ok(marcar(s, 1, 2));
    expect(vista(s).viewFor(3).objeto).toBe(actual(s)!.palabra);
    mira(seguir(s, saco));
    let t = abrirLoco({ ...s, fase: 'prep', ronda: 2 }, saco);
    mira(t);
    t = empezarLoco(t);
    mira(t);
  });

  it('solo el autor marca quién acierta; en pausa, los trazos esperan en el móvil', () => {
    const s = recoger(dibujada(nueva(3)));
    const v = vista(s);
    v.respuesta = vi.fn(() => null);
    v.valeAhora = () => 2;
    expect(v.onCommand(1, { t: 'marca', key: v.key(), quien: 2 }).ok).toBe(false);
    expect(v.respuesta).not.toHaveBeenCalled();
    expect(v.onCommand(0, { t: 'marca', key: v.key(), quien: 2 }).ok).toBe(true);
    const w = vista(repartir(nueva(3), saco));
    w.phones = { hub: { paused: true } };
    expect(w.onCommand(0, { t: 'traza', key: w.key(), s: 0, p: RAYA })).toEqual({ ok: false, retry: true });
    w.phones = { hub: { paused: false } };
    expect(w.onCommand(0, { t: 'traza', key: w.key(), s: 0, p: RAYA }).ok).toBe(true);
    expect(w.onCommand(0, { t: 'traza', key: '9.dibuja.0', s: 1, p: RAYA }).ok).toBe(false);
  });
});
