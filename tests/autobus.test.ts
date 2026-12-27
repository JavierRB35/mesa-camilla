import { describe, expect, it } from 'vitest';
import { Carretera, PASO, RADIO } from '../src/autobus/carretera';
import { enCampo, MAXIMA, nuevoAutobus, PASEO, paso } from '../src/autobus/fisica';
import { arriba, centrar, leer, type Vec } from '../src/autobus/inclinacion';
import { Medidas } from '../src/autobus/medidas';
import { esEnvio } from '../src/autobus/volante';

const RAD = Math.PI / 180;
/**
 * «Arriba» visto por un móvil sujeto con el lado `u` arriba, reclinado `rec` grados y girado `giro`
 * como un volante (a la derecha, positivo).
 */
function sujeto(u: [number, number], rec: number, giro: number): Vec {
  const [c, s] = [Math.cos(giro * RAD), Math.sin(giro * RAD)];
  const der = [u[1], -u[0]];
  const p = Math.cos(rec * RAD);
  return [p * (u[0] * c - der[0] * s), p * (u[1] * c - der[1] * s), Math.sin(rec * RAD)];
}

describe('inclinación del móvil', () => {
  it('sabe dónde está arriba', () => {
    const cerca = (v: Vec, w: number[]) => v.forEach((x, i) => expect(x).toBeCloseTo(w[i], 6));
    cerca(arriba(90, 0), [0, 1, 0]);
    cerca(arriba(0, 0), [0, 0, 1]);
    // Tumbado con el borde derecho arriba.
    cerca(arriba(0, -90), [1, 0, 0]);
  });

  for (const [nombre, u] of [['apaisado a un lado', [1, 0]], ['apaisado al otro', [-1, 0]], ['de pie', [0, 1]]] as [string, [number, number]][])
    for (const rec of [10, 35, 55])
      it(`${nombre}, reclinado ${rec}°: gira, acelera y frena sin mezclarse`, () => {
        const p = centrar(sujeto(u, rec, 0));
        const quieto = leer(sujeto(u, rec, 0), p);
        expect([quieto.giro, quieto.pedal]).toEqual([0, 0]);
        const der = leer(sujeto(u, rec, 25), p);
        expect(der.giro).toBeGreaterThan(0.4);
        expect(Math.abs(der.pedal)).toBeLessThan(0.15);
        expect(leer(sujeto(u, rec, -25), p).giro).toBeCloseTo(-der.giro, 5);
        const adelante = leer(sujeto(u, rec + 20, 0), p);
        expect(adelante.pedal).toBeGreaterThan(0.7);
        expect(adelante.giro).toBeCloseTo(0, 5);
        expect(leer(sujeto(u, rec - 20, 0), p).pedal).toBeLessThan(-0.7);
      });

  it('un temblor pequeño no hace nada', () => {
    const p = centrar(sujeto([1, 0], 40, 0));
    const v = leer(sujeto([1, 0], 43, 1.5), p);
    expect([v.giro, v.pedal]).toEqual([0, 0]);
  });
});

describe('autobús y carretera', () => {
  it('sin tocar el pedal va de paseo; a fondo corre y frenando se para', () => {
    const b = nuevoAutobus();
    const seg = (n: number, pedal: number) => {
      for (let i = 0; i < n * 60; i++) paso(b, { giro: 0, pedal }, 0, 1 / 60);
    };
    seg(8, 0);
    expect(b.v).toBeCloseTo(PASEO, 3);
    seg(8, 1);
    expect(b.v).toBeCloseTo(MAXIMA, 3);
    seg(6, -1);
    expect(b.v).toBe(0);
  });

  it('la carretera es continua, no pasa de la curva más cerrada y no se da la vuelta', () => {
    const c = new Carretera(3);
    for (let i = 0; i < 5000; i++) {
      const a = c.punto(i);
      const b = c.punto(i + 1);
      expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeCloseTo(PASO, 1);
      expect(Math.abs(b.k)).toBeLessThanOrEqual(1 / RADIO + 1e-9);
      expect(Math.abs(b.rumbo)).toBeLessThan(2.6);
    }
  });

  it('al olvidar lo de atrás, lo de delante no cambia', () => {
    const c = new Carretera(5);
    const antes = c.en(1234.5);
    c.olvida(1000);
    expect(c.en(1234.5)).toEqual(antes);
  });

  // Quien conduce ve la curva venir, corrige con el volante y todo le llega tarde.
  const conduce = (retraso: number, pedal: number) => {
    const c = new Carretera(11);
    const b = nuevoAutobus();
    const cola: number[] = Array(Math.round(retraso * 60)).fill(0);
    let fuera = 0;
    const n = 60 * 120;
    for (let i = 0; i < n; i++) {
      const vista = Math.max(9, b.v * 0.9);
      const k = c.en(b.s + vista * 0.6).k;
      const curva = k + (2 * (2 - (b.x + Math.sin(b.h) * vista))) / vista ** 2;
      cola.push(Math.min(1, Math.max(-1, curva / Math.min(1 / 14, 5.5 / Math.max(1, b.v * b.v)))));
      paso(b, { giro: cola.shift()!, pedal }, c.en(b.s).k, 1 / 60);
      if (enCampo(b)) fuera++;
    }
    return fuera / n;
  };
  it('de paseo se puede seguir la carretera aunque el volante llegue 150 ms tarde', () => {
    expect(conduce(0.15, 0)).toBe(0);
  });
  it('a toda velocidad hay curvas en las que uno se sale: frenar sirve de algo', () => {
    expect(conduce(0.15, 1)).toBeGreaterThan(0.02);
  });
});

describe('envíos y medidas', () => {
  const bien = { i: 'a1', n: 3, e: 'marcha', c: 1, m: 'inclina', g: 0.5, a: -1, r: 12 };
  it('solo acepta envíos bien formados', () => {
    expect(esEnvio(bien)).toBe(true);
    for (const mal of [null, 5, {}, { ...bien, g: 2 }, { ...bien, g: null }, { ...bien, n: 1.5 }, { ...bien, e: 'x' }, { ...bien, i: 'x'.repeat(41) }]) expect(esEnvio(mal)).toBe(false);
  });
  it('resume fluidez y retraso', () => {
    const m = new Medidas();
    for (let i = 0; i < 99; i++) m.cuadro(16.6);
    m.cuadro(80);
    for (let t = 1; t <= 50; t++) m.llega(t * 20, 20, 3);
    m.llega(1300, 200, 3);
    const r = m.resumen();
    expect(r.fps).toBe(58);
    expect(r).toMatchObject({ lentos: 1, peor: 80, retraso: 13, parones: 1 });
  });
});
