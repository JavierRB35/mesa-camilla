import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { DIBUJOS } from '../src/games/aeropuerto/dibujos';
import { APURO, GRUPO, LIO, MEDALLA, MEJORA, textoApuro } from '../src/games/aeropuerto/frases';
import { CIUDADES, mando, MANDOS, PUESTOS } from '../src/games/aeropuerto/mandos';
import {
  acabar, aprieta, avanza, CAFE_GOLPES, comprar, conLaI, contesta, create, duracion, empezar, estrellas, golpes, GRUPO_MS, lio, listo, LIOS_SUELTOS, masVotada, medallas, MEJORAS, panelDe, peque, puestosDe, usa, votar,
  type Dificultad, type Suceso, type UState,
} from '../src/games/aeropuerto/rules';

const mesa = (n = 3, seed = 7, dif: Dificultad = 'normal', turnos = 5) => create(n, { dif, turnos, seg: 120 }, seed);
const ok = (r: [UState, Suceso[]] | string): [UState, Suceso[]] => {
  if (typeof r === 'string') throw new Error(r);
  return r;
};
/** Pasa el tiempo a pasos cortos, como en la tele. */
function pasa(s: UState, ms: number, vivos?: boolean[]): [UState, Suceso[]] {
  const ev: Suceso[] = [];
  for (let t = 0; t < ms && s.fase === 'turno'; t += 250) {
    const [x, e] = avanza(s, 250, vivos);
    s = x;
    ev.push(...e);
  }
  return [s, ev];
}
const hastaAviso = (s: UState): UState => {
  for (let i = 0; i < 200 && !s.avisos.length; i++) s = avanza(s, 250)[0];
  return s;
};
const dueno = (s: UState, m: string): number => s.panel.find((x) => x.m === m)!.seat;
/** Un turno en el que nunca pasa nada por su cuenta: para mirar una sola regla. */
const quieto = (s: UState): UState => ({ ...empezar(s), espera: s.espera.map(() => 1e9), lioPersonal: 1e9, grupoEn: -1, cambioEn: -1 });

describe('Última llamada: el catálogo', () => {
  it('cada mando tiene dibujo, textos y un puesto; los de vuelo, uno por puesto', () => {
    expect(new Set(MANDOS.map((m) => m.id)).size).toBe(MANDOS.length);
    for (const m of MANDOS) {
      expect(DIBUJOS, m.id).toContain(m.dib);
      expect(m.pistas.length, m.id).toBeGreaterThan(0);
      expect(m.mal.length, m.id).toBeGreaterThan(1);
      for (const t of [m.orden, ...m.pistas]) {
        // Lo que hay que decir en voz alta lleva siempre la opción y el destino.
        expect(t.includes('{v}'), `${m.id}: ${t}`).toBe(!!m.ops);
        expect(t.includes('{c}'), `${m.id}: ${t}`).toBe(!!m.vuelo);
      }
      if (m.ops) expect(new Set(m.ops).size, m.id).toBe(m.ops.length);
      expect(!!m.golpes, m.id).toBe(m.tipo === 'machaca');
    }
    for (const p of PUESTOS) expect(MANDOS.filter((m) => m.vuelo && m.puesto === p)).toHaveLength(1);
    for (const x of [...Object.values(MEJORA), ...Object.values(APURO), ...Object.values(GRUPO)]) expect(DIBUJOS).toContain(x.dib);
    for (const l of [...LIOS_SUELTOS, 'nada', 'puente'] as const) expect(LIO[l].nombre).toBeTruthy();
    for (const m of MEJORAS) expect(MEJORA[m].nombre).toBeTruthy();
  });

  it('en un móvil caben las opciones (ocho letras por palabra) y no hay dos botones iguales', () => {
    for (const m of MANDOS) for (const o of m.ops ?? []) for (const p of o.split(' ')) expect(p.length, `${m.id}: ${o}`).toBeLessThanOrEqual(8);
    expect(new Set(MANDOS.map((m) => m.nombre)).size).toBe(MANDOS.length);
    expect(new Set(CIUDADES).size).toBe(CIUDADES.length);
  });
});

describe('Última llamada: el reparto', () => {
  it('los seis puestos se reparten entre todos y a cada uno le tocan sus vuelos y algo más', () => {
    for (let n = 2; n <= 6; n++)
      for (let seed = 1; seed < 30; seed++) {
        const s = mesa(n, seed);
        for (let i = 0; i < n; i++) {
          const mios = puestosDe(s, i);
          expect(mios.length).toBeGreaterThanOrEqual(Math.floor(6 / n));
          const panel = panelDe(s, i);
          expect(panel.length).toBeLessThanOrEqual(6);
          expect(panel.filter((m) => m.vuelo)).toHaveLength(mios.length);
          expect(panel.length).toBeGreaterThan(mios.length);
          expect(panel.filter((m) => m.tipo === 'elige').length).toBeLessThanOrEqual(4);
        }
        expect(new Set(s.panel.map((x) => x.m)).size).toBe(s.panel.length);
      }
  });

  it('el primer turno es tranquilo y el último, el puente de agosto; en medio no se repite el lío', () => {
    const s = mesa(4, 3);
    expect(s.lios[0]).toBe('nada');
    expect(s.lios[4]).toBe('puente');
    expect(new Set(s.lios).size).toBe(5);
    expect(mesa(4, 3, 'normal', 3).lios).toHaveLength(3);
  });
});

describe('Última llamada: los avisos', () => {
  it('casi siempre los arregla otro, y solo hay uno por persona', () => {
    let ajenos = 0;
    let todos = 0;
    for (let seed = 1; seed < 12; seed++) {
      let s = empezar(mesa(3, seed));
      const vistos = new Set<number>();
      for (let t = 0; t < 400 && s.fase === 'turno'; t++) {
        s = avanza(s, 250)[0];
        expect(new Set(s.avisos.map((a) => a.para)).size).toBe(s.avisos.length);
        expect(new Set(s.avisos.map((a) => a.m)).size).toBe(s.avisos.length);
        for (const a of s.avisos) if (!vistos.has(a.id)) {
          vistos.add(a.id);
          todos++;
          if (dueno(s, a.m) !== a.para) ajenos++;
        }
      }
    }
    expect(ajenos / todos).toBeGreaterThan(0.85);
    expect(ajenos).toBeLessThan(todos);
  });

  it('arreglarlo a tiempo suma; pulsar por pulsar atasca el botón y gasta paciencia', () => {
    let s = hastaAviso({ ...empezar(mesa()), paciencia: 60 });
    const a = s.avisos[0];
    const quien = dueno(s, a.m);
    expect(usa(s, (quien + 1) % 3, a.m, a.v)).toBe('Ese botón ya no es tuyo.');
    const [b, ev] = ok(usa(s, quien, a.m, a.v));
    expect(b.arreglados).toBe(1);
    expect(b.paciencia).toBeGreaterThan(60);
    expect(b.avisos.some((x) => x.id === a.id)).toBe(false);
    expect(ev[0]).toMatchObject({ k: 'bien', seat: quien, para: a.para });
    const otro = s.panel.find((x) => !s.avisos.some((y) => y.m === x.m))!;
    s = ok(usa(s, otro.seat, otro.m, mando(otro.m).ops ? 0 : -1))[0];
    expect(s.paciencia).toBeLessThan(60);
    expect(s.cuentas[otro.seat].balde).toBe(1);
    expect(usa(s, otro.seat, otro.m, 0)).toBe('Está atascado.');
    s = avanza({ ...s, espera: [1e9, 1e9, 1e9], avisos: [] }, 2600)[0];
    expect(s.atasco).toEqual({});
  });

  it('un toque doble no castiga: el segundo no cuenta', () => {
    const s = hastaAviso(empezar(mesa(3, 5)));
    const a = s.avisos[0];
    const d = dueno(s, a.m);
    const [x] = ok(usa(s, d, a.m, a.v));
    const [y, ev] = ok(usa(x, d, a.m, a.v));
    expect(ev).toHaveLength(0);
    expect(y.paciencia).toBe(x.paciencia);
    expect(y.atasco[a.m]).toBeUndefined();
    // Pasado el momento, vuelve a ser pulsar por pulsar.
    const z = ok(usa({ ...y, recien: {}, avisos: [] }, d, a.m, a.v))[1];
    expect(z[0]?.k).toBe('balde');
  });

  it('con la opción equivocada no se arregla', () => {
    let s = empezar(mesa(3, 5));
    for (let i = 0; i < 400 && !s.avisos.some((a) => a.v >= 0); i++) s = avanza(s, 250)[0];
    const a = s.avisos.find((x) => x.v >= 0)!;
    const x = ok(usa(s, dueno(s, a.m), a.m, (a.v + 1) % mando(a.m).ops!.length))[0];
    expect(x.arreglados).toBe(0);
    expect(x.avisos.some((y) => y.id === a.id)).toBe(true);
  });

  it('llegar justo tarde no se castiga dos veces', () => {
    let s = hastaAviso(empezar(mesa(3, 8)));
    const a = { ...s.avisos[0], queda: 100 };
    s = avanza({ ...s, avisos: [a] }, 250)[0];
    expect(s.perdidos).toBe(1);
    const tarde = ok(usa(s, dueno(s, a.m), a.m, a.v))[0];
    expect(tarde.paciencia).toBe(s.paciencia);
    expect(tarde.cuentas).toEqual(s.cuentas);
  });

  it('lo que se pierde gasta la paciencia y, a cero, se cierra el aeropuerto con una estrella', () => {
    let s = empezar(mesa(2, 4, 'caos'));
    for (let i = 0; i < 5 && !s.cerrado; i++) {
      s = pasa(s, 200000)[0];
      if (s.fase === 'mejora') s = empezar(comprar(s));
    }
    expect(s.cerrado).toBe(true);
    expect(s.fase).toBe('balance');
    expect(s.paciencia).toBe(0);
    expect(estrellas(s)).toBe(1);
    expect(acabar(s).fase).toBe('fin');
  });

  it('un avión sin pista da vueltas y al final aterriza solo', () => {
    let s = quieto(mesa(2, 1));
    s = { ...s, vuelos: [{ id: 90, ciudad: 'Lugo', sale: false, pasos: ['torre', 'pista', 'maletas'], paso: 0, vueltas: 0, mal: 0, sitio: 0 }] };
    const pide = (x: UState): UState => ({ ...x, avisos: [{ id: 91, para: 0, m: 'pistalibre', v: 0, txt: '', queda: 100, total: 9000, vuelo: 90 }] });
    for (const n of [1, 2]) {
      const [x, ev] = avanza(pide(s), 250);
      expect(ev.find((e) => e.k === 'vuelta')).toMatchObject({ n });
      s = { ...x, espera: [1e9, 1e9], apuros: [null, null] };
    }
    const [x] = avanza(pide(s), 250);
    expect(x.vuelos[0].paso).toBe(1);
  });
});

describe('Última llamada: el tiempo, los líos y los nervios', () => {
  it('los peques tienen avisos que dicen el puesto y el botón, y más tiempo', () => {
    let s = mesa(2, 6);
    const m = s.panel[0].m;
    const antes = duracion(s, mando(m), 0);
    s = peque(s, 0, true);
    expect(duracion(s, mando(m), 0)).toBeGreaterThan(antes);
    s = empezar(s);
    for (let i = 0; i < 200 && !s.avisos.some((a) => a.para === 0); i++) s = avanza(s, 250)[0];
    const a = s.avisos.find((x) => x.para === 0)!;
    expect(a.txt).toContain(`«${mando(a.m).nombre}»`);
    expect(peque(s, 0, false)).toBe(s);
  });

  it('en el relevo, cada panel pasa entero a quien está al lado', () => {
    const s0 = { ...mesa(3, 2), turno: 2, lios: ['nada', 'relevo', 'niebla', 'bichos', 'puente'] as UState['lios'] };
    const s = { ...quieto(s0), cambioEn: 60000, t: 60100 };
    const [x, ev] = avanza(s, 250);
    expect(ev).toContainEqual({ k: 'cambio', de: 'relevo' });
    for (const p of s.panel) expect(dueno(x, p.m)).toBe((p.seat + 1) % 3);
    for (const p of PUESTOS) expect(x.duenos[p]).toBe((s.duenos[p] + 1) % 3);
  });

  it('en la huelga, los botones de la torre los llevan los demás y cambian de manos', () => {
    const base = { ...mesa(3, 2), turno: 1, lios: ['nada', 'huelga', 'niebla', 'bichos', 'puente'] as UState['lios'] };
    const s0 = comprar({ ...base, fase: 'mejora', oferta: ['cafe'] });
    expect(lio(s0)).toBe('huelga');
    const s = { ...empezar(s0), espera: [1e9, 1e9, 1e9], t: 90100 };
    const torre = s.panel.filter((x) => mando(x.m).puesto === 'torre');
    const [x, ev] = avanza(s, 250);
    expect(ev).toContainEqual({ k: 'cambio', de: 'huelga' });
    for (const p of torre) expect(dueno(x, p.m)).not.toBe(p.seat);
    // Cambian de manos uno por uno: nadie se queda sin botones ni con más de la cuenta.
    for (let n = 2; n <= 6; n++)
      for (let seed = 1; seed < 20; seed++) {
        const h = comprar({ ...mesa(n, seed), turno: 3, lios: ['nada', 'relevo', 'niebla', 'huelga', 'puente'], fase: 'mejora', oferta: ['cafe'] });
        for (let i = 0; i < n; i++) {
          expect(panelDe(h, i).length).toBeLessThanOrEqual(6);
          expect(panelDe(h, i).length).toBeGreaterThanOrEqual(4);
          expect(panelDe(h, i).filter((m) => m.tipo === 'elige').length).toBeLessThanOrEqual(4);
        }
        expect(h.panel.filter((x) => mando(x.m).puesto === 'torre' && h.duenos.torre === x.seat)).toEqual([]);
      }
  });

  it('la megafonía estropeada habla con la i y no toca las opciones', () => {
    expect(conLaI('¡El mostrador para Calatayud!')).toBe('¡Il mistridir piri Quilitiyid!');
    expect(conLaI('Que quiten la guitarra')).toBe('Qui quitin li guitirri');
  });

  it('todos a la vez: hay que apretar juntos sin soltar; el reloj del turno espera', () => {
    let s: UState = { ...quieto(mesa(3)), paciencia: 50, grupo: { id: 'foto', queda: 14000, juntos: 0, dedos: [false, false, false] } };
    const t = s.t;
    s = aprieta(aprieta(s, 0, true), 1, true);
    s = pasa(s, 3000)[0];
    expect(s.grupo!.juntos).toBe(0);
    expect(typeof usa(s, 0, s.panel[0].m, 0)).toBe('string');
    s = aprieta(s, 2, true);
    s = avanza(s, GRUPO_MS - 100)[0];
    s = avanza(aprieta(s, 0, false), 100)[0];
    expect(s.grupo!.juntos).toBe(0);
    const [x, ev] = avanza(aprieta(s, 0, true), GRUPO_MS);
    expect(ev).toContainEqual({ k: 'grupoFin', id: 'foto', bien: true });
    expect(x.paciencia).toBe(56);
    expect(x.t).toBe(t);
    // A quien se le ha ido la wifi no se le espera.
    const sin = avanza({ ...s, grupo: { ...s.grupo!, dedos: [true, true, false] } }, GRUPO_MS, [true, true, false]);
    expect(sin[1]).toContainEqual({ k: 'grupoFin', id: 'foto', bien: true });
  });

  it('los apuros tapan los botones hasta que se contestan', () => {
    const s = quieto(mesa(2));
    const con = (id: 'cafe' | 'madre' | 'jefe', n = 0): UState => ({ ...s, apuros: [{ id, n, queda: 14000, oyendo: 0, cual: 0 }, null] });
    expect(usa(con('madre'), 0, panelDe(s, 0)[0].id, 0)).toBe('Primero, lo tuyo.');
    let c = con('cafe', CAFE_GOLPES);
    for (let i = 0; i < CAFE_GOLPES; i++) c = ok(contesta(c, 0, 0))[0];
    expect(c.apuros[0]).toBeNull();
    // «Luego te llamo»: vuelve a llamar, dos veces como mucho.
    let m = con('madre');
    for (let i = 0; i < 2; i++) {
      m = ok(contesta(m, 0, 1))[0];
      expect(m.apuros[0]).not.toBeNull();
    }
    expect(ok(contesta(m, 0, 1))[0].apuros[0]).toBeNull();
    // El audio del jefe no se puede parar, pero se acaba.
    const j = ok(contesta(con('jefe'), 0, 1))[0];
    expect(j.apuros[0]!.oyendo).toBeGreaterThan(0);
    expect(ok(contesta(j, 0, 0))[0].apuros[0]).not.toBeNull();
    expect(pasa(j, 5500)[0].apuros[0]).toBeNull();
    // Y si nadie contesta, se cansan.
    expect(pasa(con('madre'), 14500)[0].apuros[0]).toBeNull();
  });

  it('a quien no tiene el móvil no le llegan avisos ni se le pide nada', () => {
    const vivos = [true, false, true];
    let s = empezar(mesa(3, 9));
    for (let i = 0; i < 300 && s.fase === 'turno'; i++) {
      s = avanza(s, 250, vivos)[0];
      for (const a of s.avisos) expect([a.para, dueno(s, a.m)]).not.toContain(1);
      expect(s.apuros[1]).toBeNull();
    }
  });
});

describe('Última llamada: que no se repita', () => {
  it('lo de todos a la vez no se repite en una jornada', () => {
    for (let seed = 1; seed < 12; seed++) {
      const ids: string[] = [];
      let s = mesa(3, seed);
      while (s.fase !== 'balance') {
        s = { ...empezar(s), espera: s.espera.map(() => 1e9), lioPersonal: 1e9, cambioEn: -1 };
        const [x, ev] = pasa(s, 200000);
        for (const e of ev) if (e.k === 'grupo') ids.push(e.id);
        s = x.fase === 'mejora' ? comprar(x) : x;
      }
      expect(ids.length).toBeGreaterThan(2);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('cada apuro tiene varios textos y salen por turno', () => {
    for (const id of Object.keys(APURO) as (keyof typeof APURO)[]) {
      const n = APURO[id].mas.length + 1;
      expect(n).toBeGreaterThan(3);
      expect(new Set(Array.from({ length: n }, (_, i) => textoApuro(id, i).que)).size).toBe(n);
      for (const t of [...APURO[id].tele, ...Object.values(APURO[id].fin).flat()]) expect(t.length, t).toBeLessThan(85);
    }
  });

  it('en mitad de la frase, la opción va en minúscula; la pista y la cinta, como en el botón', () => {
    for (const m of MANDOS.filter((x) => x.ops)) {
      const entera = m.orden.includes('«{v}»') || m.vuelo;
      expect(!!m.seguido, m.id).toBe(!entera);
    }
  });

  it('las medallas caben en una línea de la tele', () => {
    for (const [id, f] of Object.entries(MEDALLA)) for (const n of id === 'rapido' ? [2600] : [1, 3, 24]) expect(f(n).length, f(n)).toBeLessThanOrEqual(34);
  });
});

describe('Última llamada: entre turnos y al final', () => {
  it('se vota una mejora: gana la más votada y no vuelve a salir', () => {
    let s: UState = { ...pasa({ ...quieto(mesa(4)), t: 500 }, 1000)[0] };
    expect(s.fase).toBe('mejora');
    expect(new Set(s.oferta).size).toBe(3);
    expect(masVotada(s)).toBe(0);
    s = [2, 1, 2, 0].reduce((x, v, i) => votar(x, i, v) as UState, s);
    expect(masVotada(s)).toBe(2);
    expect(votar(s, 0, 7)).toBe('Esa mejora no está.');
    const m = s.oferta[2];
    const x = comprar(s);
    expect(x).toMatchObject({ fase: 'prep', turno: 2, mejoras: [m] });
    expect(comprar(x)).toBe(x);
    const y = pasa({ ...quieto(x), t: 500 }, 1000)[0];
    expect(y.oferta).not.toContain(m);
  });

  it('los guantes nuevos dejan los golpes en la mitad', () => {
    const m = MANDOS.find((x) => x.golpes)!;
    expect(golpes(mesa(), m)).toBe(m.golpes);
    expect(golpes({ ...mesa(), mejoras: ['guantes'] }, m)).toBe(Math.ceil(m.golpes! / 2));
  });

  it('todos se llevan una medalla y ninguna se repite', () => {
    for (let n = 2; n <= 6; n++) {
      const m = medallas({ ...mesa(n), fase: 'balance' });
      expect(m.map((x) => x.seat).sort()).toEqual(Array.from({ length: n }, (_, i) => i));
      expect(new Set(m.map((x) => x.id)).size).toBe(n);
      for (const x of m) expect(MEDALLA[x.id](x.n)).toBeTruthy();
    }
  });

  it('la partida se guarda y se recupera tal cual', () => {
    const s = pasa(empezar(listo(mesa(4, 11), 0)), 30000)[0];
    const x = JSON.parse(JSON.stringify(s)) as UState;
    expect(x).toEqual(s);
    expect(avanza(x, 250)).toEqual(avanza(s, 250));
  });
});

/**
 * Personas de mentira: leen el aviso, lo dicen (no todos a la vez) y quien lleva el botón atiende de
 * uno en uno, a veces despistado. Sirve para ver que la dificultad está donde debe.
 */
function juega(n: number, dif: Dificultad, seed: number, arte: number): UState {
  let s = create(n, { dif, turnos: 5, seg: 120 }, seed);
  const r = new Rng(seed + 99);
  const DT = 250;
  while (s.fase !== 'balance') {
    s = empezar(s);
    const plan = new Map<number, { paso: number; t: number }>();
    const ocupado = Array<number>(n).fill(0);
    while (s.fase === 'turno') {
      if (s.grupo) for (let i = 0; i < n; i++) s = aprieta(s, i, s.grupo!.queda < 11000 - i * 700);
      s = avanza(s, DT)[0];
      if (s.fase !== 'turno' || s.grupo) continue;
      for (let i = 0; i < n; i++) {
        ocupado[i] -= DT;
        if (!s.apuros[i] || ocupado[i] > 0) continue;
        ocupado[i] = s.apuros[i]!.id === 'cafe' ? 350 : 1500 / arte;
        s = ok(contesta(s, i, r.float() < 0.7 ? 0 : 1))[0];
      }
      let hablan = s.avisos.filter((a) => plan.get(a.id)?.paso === 1).length;
      for (const a of s.avisos) {
        let p = plan.get(a.id);
        if (!p) plan.set(a.id, (p = { paso: 0, t: (1200 + r.float() * 1500) / arte }));
        p.t -= DT;
        const d = dueno(s, a.m);
        if (p.t > 0) continue;
        if (p.paso === 0 && hablan < 1 + n / 3) {
          hablan++;
          Object.assign(p, { paso: 1, t: (1800 + r.float() * 1800) / arte });
        } else if (p.paso === 1) Object.assign(p, r.float() < 0.12 ? { t: 2500 / arte } : { paso: 2, t: 0 });
        else if (p.paso === 2 && ocupado[d] <= 0 && !s.apuros[d]) {
          const lento = mando(a.m).tipo === 'machaca' || mando(a.m).tipo === 'manten' ? 2000 : 0;
          Object.assign(p, { paso: 3, t: (1500 + r.float() * 2800 + (r.float() < 0.25 ? 2000 + r.float() * 7000 : 0) + lento) / arte });
          ocupado[d] = p.t * 0.6;
        } else if (p.paso === 3 && !s.apuros[d]) s = ok(usa(s, d, a.m, a.v))[0];
      }
    }
    if (s.fase === 'mejora') s = comprar(s);
  }
  return s;
}

describe('Última llamada: la dificultad', () => {
  const media = (dif: Dificultad, arte: number): number => {
    const e = [2, 4, 6].flatMap((n) => [1, 2, 3, 4].map((k) => estrellas(juega(n, dif, 1000 + k * 17, arte))));
    return e.reduce((a, b) => a + b, 0) / e.length;
  };
  it('una mesa corriente acaba bien en Normal, mejor en Tranquilo y peor en Caos', { timeout: 60000 }, () => {
    const real = globalThis.structuredClone;
    // Aquí nadie guarda el estado anterior: sin copiarlo va veinte veces más rápido.
    globalThis.structuredClone = ((x: unknown) => x) as typeof structuredClone;
    try {
      const [t, n, c] = [media('tranquilo', 0.8), media('normal', 0.95), media('caos', 0.95)];
      expect(t).toBeGreaterThanOrEqual(3.5);
      expect(n).toBeGreaterThanOrEqual(2.8);
      expect(n).toBeLessThan(5);
      expect(c).toBeLessThan(n);
    } finally {
      globalThis.structuredClone = real;
    }
  });
});
