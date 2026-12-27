import { describe, expect, it } from 'vitest';
import { Carretera, PASO, RADIO } from '../src/autobus/carretera';
import { CARRIL, enCampo, MAXIMA, nuevoAutobus, PASEO, paso } from '../src/autobus/fisica';
import { aprende, arriba, centrar, esAdelante, leer, type Vec } from '../src/autobus/inclinacion';
import { Medidas } from '../src/autobus/medidas';
import { esEnvio } from '../src/autobus/volante';

const RAD = Math.PI / 180;
type V = [number, number, number];
const gira = (eje: V, grados: number, v: V): V => {
  const [c, s] = [Math.cos(grados * RAD), Math.sin(grados * RAD)];
  const d = eje[0] * v[0] + eje[1] * v[1] + eje[2] * v[2];
  const x = [eje[1] * v[2] - eje[2] * v[1], eje[2] * v[0] - eje[0] * v[2], eje[0] * v[1] - eje[1] * v[0]];
  return [0, 1, 2].map((i) => v[i] * c + x[i] * s + eje[i] * d * (1 - c)) as V;
};
const menos = (v: V): V => [-v[0], -v[1], -v[2]];

/**
 * Un móvil sujeto por una persona (x a su derecha, y hacia la tele, z arriba), pasado a los ángulos que
 * da el navegador con las mismas cuentas que hace Chrome. `lado`: 0 de pie, 90 y 270 los dos apaisados.
 * `rec`: 0 vertical, 90 plano, más de 90 con el borde de la tele caído. `sesgo`: ya torcido de lado.
 */
function sujeto(lado: number, rec: number, sesgo: number, derecha: number, adelante: number, comoRueda = false): Vec {
  let ejes: V[] = [[1, 0, 0], [0, 0, 1], [0, -1, 0]];
  const todo = (eje: V, g: number) => (ejes = ejes.map((v) => gira(eje, g, v)));
  todo([1, 0, 0], -rec - adelante);
  todo([0, 1, 0], sesgo);
  todo(comoRueda ? menos(ejes[2]) : [0, 1, 0], derecha);
  const [der, alto, z] = ejes;
  const [x, y] = lado === 90 ? [alto, menos(der)] : lado === 270 ? [menos(alto), der] : [der, alto];
  const [r6, r7, r8] = [x[2], y[2], z[2]];
  let beta = Math.asin(Math.max(-1, Math.min(1, r7)));
  if (r8 < 0) beta = beta >= 0 ? Math.PI - beta : -Math.PI - beta;
  return arriba(beta / RAD, Math.atan2(r8 < 0 ? r6 : -r6, Math.abs(r8)) / RAD);
}

describe('inclinación del móvil', () => {
  it('sabe dónde está arriba', () => {
    const cerca = (v: Vec, w: number[]) => v.forEach((x, i) => expect(x).toBeCloseTo(w[i], 6));
    cerca(arriba(90, 0), [0, 1, 0]);
    cerca(arriba(0, 0), [0, 0, 1]);
    // Tumbado con el borde derecho arriba.
    cerca(arriba(0, -90), [1, 0, 0]);
  });

  // Casi plano (80 a 110) es como fallaba la primera versión.
  for (const lado of [0, 90, 270])
    for (const rec of [0, 30, 60, 80, 90, 100, 110])
      for (const sesgo of [0, 20])
        it(`pantalla a ${lado}°, reclinado ${rec}°, torcido ${sesgo}°: derecha gira a la derecha y delante acelera`, () => {
          const en = (d: number, a: number) => sujeto(lado, rec, sesgo, d, a);
          expect(esAdelante(en(0, 20), en(0, 0), en(20, 0))).toBe(true);
          expect(esAdelante(en(-20, 0), en(0, 0), en(20, 0))).toBe(false);
          const p = aprende(en(0, 0), en(20, 0), en(0, 18));
          const quieto = leer(en(0, 0), p);
          expect(quieto.giro).toBeCloseTo(0, 6);
          expect(quieto.pedal).toBeCloseTo(0, 6);
          expect(leer(en(22, 0), p).giro).toBeGreaterThan(0.5);
          expect(leer(en(-22, 0), p).giro).toBeLessThan(-0.5);
          expect(leer(en(0, 17), p).pedal).toBeGreaterThan(0.6);
          expect(leer(en(0, -17), p).pedal).toBeLessThan(-0.6);
          expect(Math.abs(leer(en(22, 0), p).pedal)).toBeLessThan(0.15);
        });

  it('girado como un volante, delante del cuerpo, también vale y no pisa los pedales', () => {
    for (const lado of [90, 270])
      for (const rec of [0, 25, 45]) {
        const en = (d: number, a: number) => sujeto(lado, rec, 0, d, a, true);
        const p = aprende(en(0, 0), en(25, 0), en(0, 18));
        const v = leer(en(30, 0), p);
        expect(v.giro).toBeGreaterThan(0.5);
        // Los dos lados, casi iguales.
        expect(Math.abs(leer(en(-30, 0), p).giro + v.giro)).toBeLessThan(0.12);
        expect(Math.abs(v.pedal)).toBeLessThan(0.1);
      }
  });

  it('«Centrar» cambia la postura cómoda y conserva la derecha y el adelante', () => {
    const p = centrar(aprende(sujeto(90, 40, 0, 0, 0), sujeto(90, 40, 0, 20, 0), sujeto(90, 40, 0, 0, 18)), sujeto(90, 75, 0, 0, 0));
    expect(leer(sujeto(90, 75, 0, 0, 0), p).pedal).toBeCloseTo(0, 6);
    expect(leer(sujeto(90, 75, 0, 22, 0), p).giro).toBeGreaterThan(0.5);
    expect(leer(sujeto(90, 75, 0, 0, 17), p).pedal).toBeGreaterThan(0.6);
  });

  it('un temblor pequeño no hace nada', () => {
    const p = aprende(sujeto(90, 40, 0, 0, 0), sujeto(90, 40, 0, 20, 0), sujeto(90, 40, 0, 0, 18));
    const v = leer(sujeto(90, 40, 0, 1.5, 3), p);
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
    seg(10, 1);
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

  // Quien conduce: `lleva` dice cuánto mueve el volante según lo que se ha separado del carril; todo le llega tarde.
  const conduce = (retraso: number, pedal: number, lleva: (x: number) => number, semilla: number) => {
    const c = new Carretera(semilla);
    const b = nuevoAutobus();
    const cola: number[] = Array(Math.round(retraso * 60)).fill(0);
    let fuera = 0;
    const n = 60 * 120;
    for (let i = 0; i < n; i++) {
      cola.push(Math.min(1, Math.max(-1, lleva(b.x - CARRIL))));
      paso(b, { giro: cola.shift()!, pedal }, c.en(b.s).k, 1 / 60);
      if (enCampo(b)) fuera++;
    }
    return fuera / n;
  };
  const carreteras = Array.from({ length: 10 }, (_, i) => i * 7 + 1);
  it('de paseo y a medio gas, sin tocar el volante, no se sale', () => {
    for (const semilla of carreteras) {
      expect(conduce(0, 0, () => 0, semilla)).toBe(0);
      expect(conduce(0, 0.5, () => 0, semilla)).toBe(0);
    }
  });
  it('a toda velocidad hay que llevarlo, y se puede aunque el volante llegue 200 ms tarde', () => {
    const solas = carreteras.filter((semilla) => conduce(0, 1, () => 0, semilla) > 0);
    expect(solas.length).toBeGreaterThanOrEqual(8);
    // Corrige tarde y a lo bruto: nada hasta separarse medio metro y luego un tercio de volante.
    const torpe = (x: number) => (Math.abs(x) < 0.5 ? 0 : -Math.sign(x) * 0.35);
    for (const semilla of carreteras) expect(conduce(0.2, 1, torpe, semilla)).toBe(0);
  });
  it('al soltar el volante se endereza solo y no se queda dando bandazos', () => {
    const b = { ...nuevoAutobus(), v: 20 };
    for (let i = 0; i < 40; i++) paso(b, { giro: -0.8, pedal: 0.4 }, 0, 1 / 60);
    expect(b.h).toBeLessThan(-0.1);
    let pasadas = 0;
    let signo = Math.sign(b.h);
    for (let i = 0; i < 300; i++) {
      paso(b, { giro: 0, pedal: 0.4 }, 0, 1 / 60);
      if (Math.abs(b.h) > 0.01 && Math.sign(b.h) !== signo) {
        pasadas++;
        signo = Math.sign(b.h);
      }
    }
    expect(Math.abs(b.h)).toBeLessThan(0.03);
    expect(pasadas).toBeLessThanOrEqual(1);
  });
  it('si se sale, sigue andando y vuelve al asfalto solo', () => {
    const b = { ...nuevoAutobus(), x: 8, v: 20 };
    for (let i = 0; i < 60 * 8; i++) paso(b, { giro: 0, pedal: 0 }, 0, 1 / 60);
    expect(enCampo(b)).toBe(false);
    expect(b.v).toBeGreaterThan(9);
  });
  it('las luces de freno, solo al frenar', () => {
    const b = { ...nuevoAutobus(), v: 28 };
    paso(b, { giro: 0, pedal: 0 }, 0, 1 / 60);
    expect([b.frente < 0, b.frena]).toEqual([true, false]);
    paso(b, { giro: 0, pedal: -0.5 }, 0, 1 / 60);
    expect(b.frena).toBe(true);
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
