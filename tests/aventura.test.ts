import { describe, expect, it } from 'vitest';
import { ARTE } from '../src/games/aventura/arte';
import { CAPITULOS } from '../src/games/aventura/capitulos';
import { PAGINAS } from '../src/games/aventura/cuaderno';
import { TODAS } from '../src/games/aventura/letras';
import { MECANICAS } from '../src/games/aventura/mecanicas';
import { BASTAN, capitulo, CEREZAS, cierre, crea, desdeCero, ensena, final, GARBANZOS, lineas, llega, paso, pista, prueba, reparte, sigue, toca, type AState } from '../src/games/aventura/rules';
import type { DBusca } from '../src/games/aventura/mecanicas/busca';
import type { Linea, Prueba } from '../src/games/aventura/tipos';

const PASOS = CAPITULOS.flatMap((c) => c.pasos);
const PRUEBAS = PASOS.filter((p): p is Prueba => p.t === 'prueba');

/** Juega la aventura entera. `como` decide lo que se hace en cada prueba. */
function juega(n: number, como: (s: AState, p: Prueba) => AState = (s) => s): { s: AState; llevan: Set<number>; vistas: string[] } {
  let s = crea(n);
  const llevan = new Set<number>();
  const vistas: string[] = [];
  for (let i = 0; i < 3000 && s.fase !== 'fin'; i++) {
    // Se guarda y se vuelve a abrir en cualquier momento.
    s = JSON.parse(JSON.stringify(s)) as AState;
    const p = paso(s);
    if (s.fase === 'juega') {
      llevan.add(s.lleva);
      vistas.push(p.id);
      if (p.t === 'conduce') s = llega(s, '100 puntos');
      else {
        s = como(s, p as Prueba);
        for (const a of ensena(s)) s = toca(s, a).s;
        expect(s.fase, `${p.id} no acaba`).toBe('bien');
      }
    } else if (s.fase === 'secreto') {
      for (const a of MECANICAS.garbanzos.solucion(GARBANZOS)) s = toca(s, a).s;
      expect(s.fase).toBe('fin');
    } else s = sigue(s);
  }
  expect(s.fase).toBe('fin');
  return { s, llevan, vistas };
}

describe('La aventura: contenido', () => {
  it('ocho capítulos, con todo su nombre distinto', () => {
    expect(CAPITULOS).toHaveLength(8);
    expect(new Set(PASOS.map((p) => p.id)).size).toBe(PASOS.length);
  });
  it.each(PRUEBAS.map((p) => [p.id, p] as const))('%s: tiene solución, y no es ambigua', (_id, p) => {
    const m = MECANICAS[p.mec];
    expect(m, p.mec).toBeTruthy();
    expect(m.repasa(p.d)).toEqual([]);
    let s = m.crea(p.d);
    expect(m.hecha(p.d, s)).toBe(false);
    const sol = m.solucion(p.d);
    sol.forEach((a, i) => {
      const r = m.toca(p.d, s, a);
      expect(r.mal, `${a} (${i})`).toBeUndefined();
      s = JSON.parse(JSON.stringify(r.s));
      expect(m.hecha(p.d, s)).toBe(i === sol.length - 1);
    });
    // Lo que se toca está pintado: lo que resuelve la prueba también lo alcanza el mando.
    let t = m.crea(p.d);
    for (const a of sol) {
      if (!m.flechas) expect(m.pinta(p.d, t, { img: () => '', capas: () => [''] })).toContain(`data-a="${a}"`);
      t = m.toca(p.d, t, a).s;
    }
  });
  it('tres pistas por prueba, y ninguna repetida', () => {
    for (const p of PRUEBAS) {
      expect(p.pistas).toHaveLength(3);
      expect(new Set(p.pistas).size).toBe(3);
    }
  });
  it('lo que se dice cabe en un globo: 180 letras como mucho', () => {
    const todas: Linea[] = [...PASOS.flatMap((p) => (p.t === 'escena' ? p.lineas : p.bien)), ...cierre(crea(1)), ...cierre({ ...crea(1), cerezas: Array(CEREZAS).fill('x') })];
    for (const l of todas) expect(l.x.length, l.x).toBeLessThanOrEqual(180);
  });
  it('cada objeto del cuaderno tiene página, y cada dibujo existe', () => {
    for (const id of PASOS.flatMap((p) => p.da ?? [])) expect(PAGINAS[id], id).toBeTruthy();
    const dibujos = [...PASOS.flatMap((p) => (p.t === 'escena' ? p.lineas : p.bien)).flatMap((l) => (l.cosa ? [l.cosa] : [])), ...Object.entries(PAGINAS).map(([k, p]) => p.dib ?? k)];
    for (const d of dibujos) expect(ARTE[d], d).toBeTruthy();
    for (const p of PRUEBAS.filter((x) => x.mec === 'busca')) for (const l of (p.d as DBusca).lienzos) if (l !== 'salon') expect(ARTE[l], l).toBeTruthy();
    for (const k of Object.keys(ARTE)) expect(ARTE[k](), k).toMatch(/^<svg/);
  });
  it('las sopas y los sellos solo usan letras que ya se saben', () => {
    let sabe = '';
    for (const p of PASOS) {
      if (p.t === 'prueba' && p.mec === 'sopa') for (const l of (p.d as { relleno: string }).relleno) expect(sabe, p.id).toContain(l);
      if (p.t === 'prueba' && p.mec === 'ruedas' && (p.d as { signos?: true }).signos) for (const r of (p.d as { ruedas: { ops: string[] }[] }).ruedas) for (const l of r.ops) expect(sabe, p.id).toContain(l);
      if (p.t !== 'conduce') sabe += p.letras ?? '';
    }
    expect(new Set(TODAS).size).toBe(27);
    expect([...new Set(sabe)].length).toBe(16);
  });
  it('no se nombra al culpable hasta el último capítulo', () => {
    const antes = JSON.stringify(CAPITULOS.slice(0, 7));
    expect(antes).not.toMatch(/culpable|ladrón|robó/i);
    expect(CAPITULOS.slice(0, 7).map((c) => c.titulo + c.lugar).join()).not.toMatch(/s[áa]bana|cartón/i);
  });
});

describe('La aventura: de principio a fin', () => {
  it.each([1, 2, 3, 4, 5, 6])('con %i, se acaba y todos llevan el mando', (n) => {
    const { s, llevan, vistas } = juega(n);
    expect(vistas).toHaveLength(PRUEBAS.length + 3);
    expect(llevan.size).toBe(n);
    expect(final(s)).toBe('oro');
    expect(s.razon).toBe(0);
    // Sin las cerezas no hay última partida.
    expect(s.puntos.secreto).toBeUndefined();
    expect(s.cuaderno).toContain('socios');
  });
  it('encontrando las cerezas, se juega el 53', () => {
    const { s } = juega(2, (x, p) => (p.cereza ? toca(x, 'cereza').s : x));
    expect(s.cerezas).toHaveLength(CEREZAS);
    expect(BASTAN).toBeLessThan(CEREZAS);
    expect(s.puntos.secreto).toBe('si');
    expect(s.letras).toHaveLength(27);
  });
  it('fallar no bloquea nunca, va al álbum y cambia el final', () => {
    const { s } = juega(1, (x, p) => {
      if (p.mec !== 'elige') return x;
      const d = p.d as { rondas: { ops: unknown[]; buena: number }[] };
      // Falla lo que se puede en la primera ronda; luego la solución sigue valiendo.
      let y = x;
      for (let i = 0; i < d.rondas[0].ops.length; i++) if (i !== d.rondas[0].buena) y = toca(y, `o:${i}`).s;
      return y;
    });
    expect(s.album.length).toBeGreaterThan(3);
    expect(s.fallos['c8-careo']).toBe(3);
    expect(final(s)).toBe('plata');
  });
  it('se puede pedir que se resuelva sola, y se nota al final', () => {
    const { s } = juega(1, (x, p) => (p.siempre ? x : desdeCero(x)));
    expect(s.saltos.length).toBe(PRUEBAS.filter((p) => !p.siempre).length);
    expect(final(s)).toBe('plata');
    expect(final({ ...s, fallos: { 'c8-careo': 9 } })).toBe('bronce');
  });
  it('las pistas cuestan darle la razón a Anselmo', () => {
    let s = crea(1);
    while (!prueba(s) || s.fase !== 'juega') s = sigue(s);
    for (let i = 0; i < 5; i++) s = pista(s);
    expect([s.pistas, s.razon]).toEqual([3, 3]);
  });
  it('los datos se reparten entre los móviles sin que falte ninguno', () => {
    for (let n = 1; n <= 6; n++)
      for (const p of PRUEBAS) {
        const xs = p.datos ?? [];
        expect(Array.from({ length: n }, (_, k) => reparte(xs, k, n)).flat().sort()).toEqual([...xs].sort().concat(n === 1 ? [] : []));
      }
  });
  it('en las escenas siempre hay algo que leer', () => {
    let s = crea(3);
    for (let i = 0; i < 40; i++) {
      if (s.fase === 'lee') expect(lineas(s)[s.linea].x).toBeTruthy();
      s = s.fase === 'juega' ? s : sigue(s);
    }
    expect(capitulo(s).titulo).toBeTruthy();
  });
});
