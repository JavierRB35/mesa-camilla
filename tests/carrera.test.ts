import { describe, expect, it } from 'vitest';
import { esEnvio, type Envio } from '../src/autobus/volante';
import { type Cacharro, Carrera, type Corredor, FUERA, type Mando, type Novedad, PUNTOS } from '../src/carrera/motor';
import { lanza, OBJETOS, type Objeto, reparte } from '../src/carrera/objetos';
import { CIRCUITOS, MEDIA, Pista, TOPE, TRAMOS } from '../src/carrera/pista';
import { fuelle, type Nivel, NIVELES, Rival } from '../src/carrera/rivales';
import { TRASTOS } from '../src/carrera/trastos';

const DT = 1 / 60;
const corredores = (n: number, nivel: Nivel = 'tertulia'): Corredor[] => Array.from({ length: n }, (_, j) => ({ id: `m${j}`, nombre: `m${j}`, cual: j, maquina: true, fuelle: fuelle(nivel, j) }));
/** Una carrera entera de máquinas, y todo lo que ha pasado. */
function entera(circuito: (typeof CIRCUITOS)[number]['clave'], semilla: number, nivel: Nivel = 'tertulia', n = 6) {
  const cs = corredores(n, nivel);
  const c = new Carrera(new Pista(circuito, semilla), cs);
  const r = cs.map((x, j) => new Rival(x.id, nivel, semilla * 10 + j));
  const pasa: Novedad[] = [];
  let vueltas = 0;
  while (!c.fin && vueltas++ < 60 * 200) {
    c.avanza(DT, new Map(r.map((x) => [x.id, x.piensa(c, DT)])));
    pasa.push(...c.novedades());
  }
  return { c, pasa };
}
/** Ya en marcha, en una recta sin nada, cada uno donde se diga. */
function colocados(sitios: Partial<Cacharro>[]) {
  const pista = new Pista('playa', 3);
  pista.cestas.length = pista.trabas.length = pista.manchas.length = pista.atajos.length = 0;
  const c = new Carrera(pista, corredores(sitios.length).map((x) => ({ ...x, fuelle: 1 })));
  c.reloj = 5;
  c.cacharros.forEach((k, j) => Object.assign(k, { s: 60, x: 0, v: 25 }, sitios[j]));
  c.foco = Math.max(...c.cacharros.map((k) => k.s));
  return c;
}
const nada: ReadonlyMap<string, Mando> = new Map();
const tira = (id: string) => new Map([[id, { giro: 0, lanza: true }]]);
const sigue = (c: Carrera, seg: number, mandos = nada) => {
  const pasa: Novedad[] = [];
  for (let t = 0; t < seg; t += DT) {
    c.avanza(DT, mandos);
    pasa.push(...c.novedades());
  }
  return pasa;
};
const con = (objeto: Objeto, quien: number, sitios: Partial<Cacharro>[]) => {
  const c = colocados(sitios);
  c.cacharros[quien].objeto = objeto;
  c.avanza(DT, tira(`m${quien}`));
  return { c, pasa: [...c.novedades(), ...sigue(c, 2)] };
};
const golpeados = (l: Novedad[]) => l.filter((x) => x.que === 'golpe').map((x) => x.quien);

describe('la carrera de cacharros', () => {
  it('en los cuatro circuitos se acaba, dura entre uno y dos minutos y los puntos cuadran', () => {
    for (const { clave } of CIRCUITOS) {
      const { c, pasa } = entera(clave, 5);
      expect(c.fin).toBe(true);
      expect(c.reloj).toBeGreaterThan(60);
      expect(c.reloj).toBeLessThan(120);
      const tramos = pasa.filter((x) => x.que === 'tramo');
      expect(tramos.map((x) => x.n)).toEqual([...Array(TRAMOS).keys()]);
      const dados = tramos.reduce((t, x) => t + PUNTOS.slice(0, x.orden.length).reduce((a, b) => a + b, 0) * (x.n === TRAMOS - 1 ? 2 : 1), 0);
      // Más un punto por cada uno al que se echa, menos las multas.
      const mas = pasa.filter((x) => x.que === 'echa').length - pasa.reduce((t, x) => t + (x.que === 'multa' ? x.quita : 0), 0);
      expect(c.cacharros.reduce((t, k) => t + k.puntos, 0)).toBe(dados + mas);
      expect(c.cacharros.reduce((t, k) => t + k.ganados, 0)).toBe(TRAMOS);
    }
  });
  it('con la misma semilla sale lo mismo; con otra, no', () => {
    const cuenta = (n: number) => entera('feria', n).c.cacharros.map((k) => [k.puntos, Math.round(k.s)]);
    expect(cuenta(8)).toEqual(cuenta(8));
    expect(cuenta(8)).not.toEqual(cuenta(9));
  });
  it('en los tres niveles alguien se queda fuera, y todos se lanzan cosas', () => {
    for (const n of NIVELES) {
      const { pasa } = entera('nieve', 2, n);
      expect(pasa.filter((x) => x.que === 'fuera').length).toBeGreaterThan(0);
      expect(pasa.filter((x) => x.que === 'lanza').length).toBeGreaterThan(8);
    }
  });
  it('también con ocho, y con dos', () => {
    expect(entera('pueblo', 4, 'tertulia', 8).c.fin).toBe(true);
    expect(entera('pueblo', 4, 'tertulia', 2).c.fin).toBe(true);
  });
  it('quien se queda atrás pierde el tramo y vuelve en el siguiente, sin objeto y sin que le toquen', () => {
    const c = colocados([{ s: 90 }, { s: 88, x: 4 }, { s: 90 - FUERA - 3, x: -4, v: 5, objeto: 'botijo' }]);
    const pasa = sigue(c, 0.6);
    expect(pasa).toContainEqual({ que: 'fuera', quien: 'm2' });
    const k = c.de('m2')!;
    expect([k.fuera, k.objeto]).toEqual([true, null]);
    c.cacharros[0].s = c.pista.arcos[0] - 3;
    c.cacharros[1].s = c.cacharros[0].s - 4;
    c.foco = c.cacharros[0].s;
    sigue(c, 0.3);
    expect(c.tramo).toBe(1);
    expect([k.fuera, k.puntos, c.cacharros[0].puntos, c.cacharros[1].puntos]).toEqual([false, 0, 3, 2]);
    expect(c.foco - k.s).toBeLessThan(FUERA);
    expect(k.salvo).toBeGreaterThan(1);
  });
  it('si solo queda uno, gana el tramo sin esperar al arco', () => {
    const c = colocados([{ s: 90 }, { s: 90 - FUERA - 3, v: 5 }]);
    const pasa = sigue(c, 0.6);
    expect(pasa).toContainEqual({ que: 'tramo', n: 0, orden: ['m0'], solo: true });
  });
  it('pasada la meta ya no cambia nada, pero siguen rodando', () => {
    const { c } = entera('playa', 6);
    const [puntos, s] = [c.cacharros.map((k) => k.puntos), c.orden()[0].s];
    expect(sigue(c, 2.6)).toEqual([]);
    expect(c.cacharros.map((k) => k.puntos)).toEqual(puntos);
    expect(c.orden()[0].s).toBeGreaterThan(s + 30);
  });
  it('la meta se cuenta aunque se avance más de una vez antes de preguntar', () => {
    const c = colocados([{}, { x: 4 }]);
    c.tramo = TRAMOS - 1;
    c.cacharros.forEach((k) => (k.s = c.pista.meta - 0.2));
    c.foco = c.pista.meta;
    for (let j = 0; j < 5; j++) c.avanza(DT, nada);
    expect(c.novedades()).toContainEqual({ que: 'fin' });
    c.avanza(DT, nada);
    expect(c.novedades()).toEqual([]);
  });
  it('sin tocar el volante no se sale en la recta, y a tope se nota enseguida', () => {
    const recto = colocados([{}]);
    sigue(recto, 1);
    expect(Math.abs(recto.cacharros[0].x)).toBeLessThan(2);
    const c = colocados([{}]);
    sigue(c, 0.6, new Map([['m0', { giro: 1, lanza: false }]]));
    expect(c.cacharros[0].x).toBeGreaterThan(2);
    expect(c.cacharros[0].x).toBeLessThan(MEDIA);
  });
});

describe('lo que se lanzan', () => {
  it('el botijo da al que va justo delante', () => {
    expect(golpeados(con('botijo', 0, [{}, { s: 72 }, { s: 72, x: 6 }]).pasa)).toEqual(['m1']);
  });
  it('la banderilla busca al de delante aunque vaya por otro lado', () => {
    const { c, pasa } = con('banderilla', 0, [{}, { s: 74, x: 5 }]);
    expect(golpeados(pasa)).toEqual(['m1']);
    expect(c.cacharros[0].puntos).toBe(0);
  });
  it('el porrón deja un charco para el de detrás, y a quien lo tira no le hace nada', () => {
    expect(golpeados(con('porron', 0, [{ s: 72 }, { s: 60 }]).pasa)).toEqual(['m1']);
  });
  it('el abanico aparta a los de cerca, y solo a esos', () => {
    const { c, pasa } = con('abanico', 0, [{}, { s: 62, x: 3 }, { s: 73, x: -3 }]);
    expect(golpeados(pasa)).toEqual(['m1']);
    expect(c.cacharros[1].x).toBeGreaterThan(4);
  });
  it('la abuela sale delante del primero y no toca a quien la llama', () => {
    const c = colocados([{ s: 62 }, { s: 74 }]);
    c.cacharros[0].objeto = 'abuela';
    c.avanza(DT, tira('m0'));
    const [o] = c.sueltos;
    expect(o.que).toBe('abuela');
    expect(o.s).toBeGreaterThan(90);
    expect(golpeados(sigue(c, 5))).not.toContain('m0');
  });
  it('en la paella se vuela por encima de todos y se llega antes', () => {
    const { c, pasa } = con('paella', 1, [{ s: 74 }, { s: 60 }]);
    expect(pasa).toContainEqual({ que: 'despega', quien: 'm1' });
    expect(golpeados(pasa)).toEqual([]);
    expect(c.cacharros[1].s).toBeGreaterThan(c.cacharros[0].s);
  });
  it('no hay dos golpes seguidos', () => {
    const c = colocados([{}, { s: 72 }]);
    for (let j = 0; j < 2; j++) {
      c.cacharros[0].objeto = 'botijo';
      c.avanza(DT, tira('m0'));
    }
    expect(golpeados(sigue(c, 1.2))).toHaveLength(1);
  });
  it('los de atrás reciben lo mejor: la paella y la abuela no le salen al primero', () => {
    const de = (atras: number) => Array.from({ length: 400 }, (_, j) => reparte(atras, (j + 0.5) / 400));
    const buenos = (l: Objeto[]) => l.filter((o) => o === 'paella' || o === 'abuela').length;
    expect(buenos(de(0))).toBe(0);
    expect(buenos(de(1))).toBeGreaterThan(buenos(de(0.5)) * 2);
    expect(new Set([...de(0), ...de(0.5), ...de(1)])).toEqual(new Set(OBJETOS));
  });
});

describe('los empujones', () => {
  it('sin nada que lanzar, tocar es embestir al de al lado; y hasta dentro de un rato no se puede otra vez', () => {
    const c = colocados([{}, { x: 3.4 }]);
    c.avanza(DT, tira('m0'));
    expect(c.novedades()).toContainEqual({ que: 'embiste', quien: 'm0' });
    const pasa = sigue(c, 0.8, tira('m0'));
    expect(pasa.filter((x) => x.que === 'embiste')).toEqual([]);
    expect(pasa.filter((x) => x.que === 'toque')).toHaveLength(1);
    expect(c.cacharros[1].x).toBeGreaterThan(6.5);
    expect(Math.abs(c.cacharros[0].x)).toBeLessThan(4);
  });
  it('a quien va por el borde se le echa por encima de la valla: pierde el tramo y el otro gana un punto', () => {
    const c = colocados([{ x: 4.4 }, { x: 7.6 }, { x: -6 }]);
    const pasa = [...sigue(c, DT, tira('m0')), ...sigue(c, 1)];
    expect(pasa).toContainEqual({ que: 'echa', quien: 'm1', de: 'm0' });
    expect([c.cacharros[0].puntos, c.cacharros[0].echados, c.cacharros[1].fuera, c.cacharros[1].caidas]).toEqual([1, 1, true, 1]);
  });
  it('quien se sale solo no salta la valla', () => {
    const c = colocados([{ x: 7 }, { x: -6 }]);
    const pasa = sigue(c, 1.5, new Map([['m0', { giro: 1, lanza: false }]]));
    expect(pasa.filter((x) => x.que === 'echa')).toEqual([]);
    expect(c.cacharros[0].x).toBeLessThanOrEqual(TOPE);
  });
  it('de la embestida se le quita al otro lo que lleva', () => {
    const c = colocados([{}, { x: 3.4, objeto: 'botijo' }]);
    const pasa = [...sigue(c, DT, tira('m0')), ...sigue(c, 0.5)];
    expect(pasa).toContainEqual({ que: 'roba', quien: 'm0', de: 'm1', con: 'botijo' });
    expect(c.cacharros.map((k) => k.objeto)).toEqual(['botijo', null]);
  });
  it('a quien acaba de volver no se le puede echar', () => {
    const c = colocados([{ x: 4.4 }, { x: 7.6, salvo: 2 }, { x: -6 }]);
    expect([...sigue(c, DT, tira('m0')), ...sigue(c, 1)].filter((x) => x.que === 'echa')).toEqual([]);
  });
});

describe('las trampas', () => {
  it('por el atajo se corre más que por la pista, y cuenta como trampa una sola vez', () => {
    const c = colocados([{}, {}]);
    c.pista.atajos.push({ s0: 60, s1: 124, lado: 1 });
    Object.assign(c.cacharros[0], { s: 61, x: 11.6 });
    Object.assign(c.cacharros[1], { s: 61, x: 0 });
    const dentro = () => new Map(c.cacharros.slice(0, 1).map((k) => [k.id, { giro: Math.max(-1, Math.min(1, (11.6 - k.x) * 0.3 - k.h * 2)), lanza: false }]));
    const pasa: Novedad[] = [];
    for (let t = 0; t < 1.2; t += DT) pasa.push(...sigue(c, DT / 2, dentro()));
    expect(pasa.filter((x) => x.que === 'trampa')).toMatchObject([{ quien: 'm0', cual: 'atajo' }]);
    if (!c.guardias.length) expect(c.cacharros[0].s).toBeGreaterThan(c.cacharros[1].s);
  });
  it('tocar justo antes del «ya» es salir antes de tiempo', () => {
    const c = new Carrera(new Pista('playa', 3), corredores(3));
    const sale = c.cacharros.map((k) => k.s);
    expect(sigue(c, 1, tira('m0')).filter((x) => x.que === 'trampa')).toEqual([]);
    const pasa = sigue(c, 1.9, tira('m0'));
    expect(pasa.filter((x) => x.que === 'trampa')).toMatchObject([{ quien: 'm0', cual: 'salida' }]);
    expect(c.cacharros[0].s).toBeGreaterThan(sale[0] + 3);
    expect(c.cacharros[1].s).toBe(sale[1]);
  });
  it('el desvío falso manda a la cuneta a quien viene detrás', () => {
    const c = colocados([{ s: 72, x: 3 }, { s: 60, x: 3 }]);
    c.cacharros[0].objeto = 'cartel';
    const pasa = [...sigue(c, DT, tira('m0')), ...sigue(c, 1.2)];
    expect(golpeados(pasa)).toEqual(['m1']);
    expect(c.cacharros[1].fuera || c.cacharros[1].x > 6).toBe(true);
  });
  it('a veces cuela y a veces no; la multa quita un punto, lo que se lleve y velocidad, pero nunca deja en negativo', () => {
    const multa = (puntos: number, semilla: number) => {
      const c = new Carrera(new Pista('playa', semilla), corredores(2));
      c.pista.cestas.length = c.pista.trabas.length = c.pista.manchas.length = 0;
      c.cacharros[0].puntos = puntos;
      const pasa = [...sigue(c, 2.5), ...sigue(c, 0.3, tira('m0')), ...sigue(c, 1.5)];
      return { pasa, k: c.cacharros[0] };
    };
    const todas = Array.from({ length: 30 }, (_, j) => multa(2, j + 1));
    const pilladas = todas.filter((x) => x.k.multas);
    expect(pilladas.length).toBeGreaterThan(3);
    expect(pilladas.length).toBeLessThan(20);
    for (const x of todas) expect(x.k.puntos).toBe(2 - x.k.multas);
    const j = todas.findIndex((x) => x.k.multas) + 1;
    expect(multa(0, j).k.puntos).toBe(0);
  });
  it('las máquinas que van de paseo no hacen trampas a propósito: son las que llevan el cacharro de quien se queda sin móvil', () => {
    const hechas = CIRCUITOS.flatMap(({ clave }) => entera(clave, 7, 'paseo').pasa).filter((x) => x.que === 'trampa' && x.cual === 'salida');
    expect(hechas).toEqual([]);
  });
  it('en cada carrera hay tres atajos, lejos de los arcos', () => {
    for (const { clave } of CIRCUITOS)
      for (let q = 1; q < 6; q++) {
        const p = new Pista(clave, q);
        expect(p.atajos).toHaveLength(3);
        for (const a of p.atajos) {
          expect(p.tope((a.s0 + a.s1) / 2, a.lado)).toBeGreaterThan(TOPE);
          expect(p.tope(a.s1 + 20, a.lado)).toBe(TOPE);
          for (const x of p.arcos) expect(Math.min(Math.abs(x - a.s0), Math.abs(x - a.s1))).toBeGreaterThan(60);
        }
      }
  });
});

it('dice bien de quién es cada cosa', () => {
  expect([lanza('botijo', 'el sofá'), lanza('botijo', 'la barca'), lanza('banderilla', 'Elena')]).toEqual(['¡Botijo del sofá!', '¡Botijo de la barca!', '¡Banderilla de Elena!']);
});
it('ocho cacharros distintos, y todos los colores distintos', () => {
  expect(TRASTOS).toHaveLength(8);
  expect(new Set(TRASTOS.map((t) => t.color)).size).toBe(8);
});
it('el móvil manda cuántas veces ha tocado, y solo vale si es un número entero', () => {
  const e: Envio = { i: 'a', n: 1, e: 'marcha', c: 1, m: 'dedo', g: 0, a: 0, r: 0 };
  expect(esEnvio(e)).toBe(true);
  expect(esEnvio({ ...e, l: 4 })).toBe(true);
  expect(esEnvio({ ...e, l: 1.5 })).toBe(false);
  expect(esEnvio({ ...e, l: 'x' })).toBe(false);
});
