import { describe, expect, it } from 'vitest';
import { azar } from '../src/autobus/azar';
import { SALTO } from '../src/autobus/calle';
import { Camino } from '../src/autobus/camino';
import { Carretera, PASO, RADIO } from '../src/autobus/carretera';
import { arruga, estado, multa, parte } from '../src/autobus/danos';
import { ANCHO, type Ayuda, AYUDAS, type Autobus, CARRIL, CARRIL_BUS, enCampo, MAXIMA, nuevoAutobus, PASEO, paso } from '../src/autobus/fisica';
import { acomoda, aprende, arriba, centrar, esAdelante, leer, type Vec } from '../src/autobus/inclinacion';
import { cruce, distancia, DISGUSTO, elegido, faena, frase, protesta, recarga, reloj, VIBRA } from '../src/autobus/gps';
import { pisa } from '../src/autobus/baches';
import { Linea, PLAZAS, SEGUNDOS } from '../src/autobus/linea';
import { letrerosDe } from '../src/autobus/letreros';
import { guinoEn, Malla, TROZO, trozo } from '../src/autobus/malla';
import { DESIERTO, RECORRIDOS } from '../src/autobus/recorridos';
import { Medidas, Tamano } from '../src/autobus/medidas';
import { ABRE, ISLA, Ruta, VUELTA } from '../src/autobus/ruta';
import { type Cosa, type Lance, MORRO, Trafico } from '../src/autobus/trafico';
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

  it('lo aprendido otro día vale con el móvil del revés, de pie o cogido más plano', () => {
    const p = aprende(sujeto(90, 40, 0, 0, 0), sujeto(90, 40, 0, 20, 0), sujeto(90, 40, 0, 0, 18));
    for (const pantalla of [90, -90, 0]) {
      for (const alto of [40, 60]) {
        const q = acomoda(p, sujeto(pantalla, alto, 0, 0, 0));
        expect(leer(sujeto(pantalla, alto, 0, 20, 0), q).giro).toBeGreaterThan(0.2);
        expect(leer(sujeto(pantalla, alto, 0, -20, 0), q).giro).toBeLessThan(-0.2);
        expect(leer(sujeto(pantalla, alto, 0, 0, 18), q).pedal).toBeGreaterThan(0.3);
      }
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
    const c = new Carretera(new Ruta(3));
    for (let i = 0; i < 5000; i++) {
      const a = c.punto(i);
      const b = c.punto(i + 1);
      expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeCloseTo(PASO, 1);
      expect(Math.abs(b.k)).toBeLessThanOrEqual(1 / (c.ruta.rotonda(i + 1) ? ISLA : RADIO) + 1e-9);
      if (i >= 90) expect(Math.abs(b.rumbo - c.punto(i - 90).rumbo)).toBeLessThan(3);
    }
  });

  it('al olvidar lo de atrás, lo de delante no cambia', () => {
    const c = new Carretera(new Ruta(5));
    const antes = c.en(1234.5);
    c.olvida(1000);
    expect(c.en(1234.5)).toEqual(antes);
  });

  // Quien conduce: `lleva` dice cuánto mueve el volante según lo que se ha separado del carril; todo le llega tarde.
  const conduce = (retraso: number, pedal: number, lleva: (x: number, b: Autobus, c: Carretera) => number, semilla: number, ayuda: Ayuda = 'mucha') => {
    const ruta = new Ruta(semilla);
    const c = new Carretera(ruta);
    const b = nuevoAutobus();
    const cola: number[] = Array(Math.round(retraso * 60)).fill(0);
    let fuera = 0;
    let lejos = 0;
    const n = 60 * 100;
    for (let i = 0; i < n; i++) {
      cola.push(Math.min(1, Math.max(-1, lleva(b.x - CARRIL, b, c))));
      paso(b, { giro: cola.shift()!, pedal }, c.en(b.s).k, 1 / 60, false, { v: Infinity, ...ruta.libre(b.s) }, ayuda);
      if (enCampo(b)) fuera++;
      if (Math.abs(b.x - CARRIL) > 1.3) lejos++;
    }
    return { fuera: fuera / n, lejos: lejos / n };
  };
  const carreteras = Array.from({ length: 14 }, (_, i) => i * 7 + 1);
  it('con mucha ayuda, de paseo y a medio gas, sin tocar el volante, no se sale', () => {
    for (const semilla of carreteras) {
      expect(conduce(0, 0, () => 0, semilla).fuera).toBe(0);
      expect(conduce(0, 0.5, () => 0, semilla).fuera).toBe(0);
    }
  });
  it('con mucha ayuda, a toda velocidad hay que llevarlo, y se puede aunque el volante llegue 200 ms tarde', () => {
    const solas = carreteras.filter((semilla) => conduce(0, 1, () => 0, semilla).fuera > 0);
    expect(solas.length).toBeGreaterThanOrEqual(3);
    // Corrige tarde y a lo bruto: nada hasta separarse medio metro y luego un tercio de volante.
    const torpe = (x: number) => (Math.abs(x) < 0.5 ? 0 : -Math.sign(x) * 0.35);
    for (const semilla of carreteras) expect(conduce(0.2, 1, torpe, semilla).fuera).toBe(0);
  });
  it('con poca ayuda o ninguna, las curvas las toma quien conduce, ni de paseo se pasan solas', () => {
    for (const ayuda of ['poca', 'nada'] as const) for (const semilla of carreteras) expect(conduce(0, 0, () => 0, semilla, ayuda).lejos).toBeGreaterThan(0.3);
    // Mirando la curva que viene se va siempre por el asfalto, aunque el volante llegue 200 ms tarde.
    const mira = (x: number, b: Autobus, c: Carretera) => (-x * 0.05 + c.en(b.s + b.v * 0.4).k * (1 - (c.ruta.libre(b.s).guia ?? 0)) * b.v * 0.5) / (0.36 - (0.15 * b.v) / MAXIMA);
    for (const semilla of carreteras) expect(conduce(0.2, 0.4, mira, semilla, 'poca').fuera).toBe(0);
  });
  it('con poca ayuda, suelto se endereza pero no vuelve al carril por su cuenta', () => {
    const b = { ...nuevoAutobus(), x: -1, h: 0.05, v: 15 };
    for (let i = 0; i < 300; i++) paso(b, { giro: 0, pedal: 0 }, 0, 1 / 60, false, undefined, 'poca');
    expect(Math.abs(b.h)).toBeLessThan(0.001);
    expect(b.x).toBeGreaterThan(-0.9);
    expect(b.x).toBeLessThan(0);
  });
  it('con cualquier ayuda, el volante a la derecha lleva a la derecha', () => {
    for (const ayuda of AYUDAS)
      for (const lado of [-1, 1]) {
        const b = { ...nuevoAutobus(), x: 0, v: 20 };
        for (let i = 0; i < 30; i++) paso(b, { giro: lado * 0.5, pedal: 0.4 }, 0, 1 / 60, false, undefined, ayuda);
        expect(b.x * lado).toBeGreaterThan(0.2);
      }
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

const SEMILLAS = Array.from({ length: 150 }, (_, i) => i + 1);
const PRUEBA = SEMILLAS.slice(0, 24);

describe('ruta', () => {
  it('con la misma semilla sale lo mismo; con otra, casi siempre otra cosa', () => {
    const que = (n: number) => {
      const r = new Ruta(n);
      return JSON.stringify([r.tramos, r.paradas, r.sucesos, r.clima]);
    };
    expect(que(12)).toBe(que(12));
    expect(new Set(SEMILLAS.map(que)).size).toBe(SEMILLAS.length);
    const salen = new Set(Array.from({ length: 200 }, (_, n) => n).flatMap((n) => new Ruta(n).tramos.map((t) => t.zona)));
    expect([...salen].sort()).toEqual(['atasco', 'autovia', 'campo', 'ciudad', 'costa', 'pueblo', 'puerto', 'tunel', 'vacas']);
    expect(new Set(SEMILLAS.map((n) => new Ruta(n).clima)).size).toBe(4);
  });
  it('los pueblos van siempre en su orden, y todo lo demás cambia', () => {
    for (const { clave, lugares, destino } of RECORRIDOS) {
      const rutas = SEMILLAS.slice(0, 20).map((n) => new Ruta(n, clave));
      for (const r of rutas) {
        expect(r.paradas.map((p) => p.nombre)).toEqual([...lugares, destino].map((l) => l.nombre));
        // Cada parada está en su pueblo.
        for (const p of r.paradas) expect(r.tramo(p.i).letrero).toBe(p.nombre);
        r.paradas.slice(0, -1).forEach((p) => expect(p.dice.length).toBeGreaterThan(20));
      }
      expect(new Set(rutas.map((r) => JSON.stringify([r.cruces, r.sucesos, r.clima]))).size).toBe(20);
      // Los sitios a los que lleva el lado malo no son los de la ruta.
      const suyos = new Set([...lugares, destino].map((l) => l.nombre));
      for (const l of [...lugares, destino]) for (const [otro] of l.cerca ?? []) expect(suyos.has(otro)).toBe(false);
    }
    expect(new Set(SEMILLAS.map((n) => new Ruta(n).recorrido.clave)).size).toBe(RECORRIDOS.length);
  });
  it('los tres carteles salen siempre al pasar por su pueblo, y a la vista', () => {
    const textos = new Map(['andalucia', 'ademuz'].map((c) => [c, SEMILLAS.slice(0, 20).map((n) => letrerosDe(new Ruta(n, c)).filter((l) => !l.flecha && l.estilo !== 'autovia' && l.lineas.length > 1))]));
    for (const l of textos.get('andalucia')!) expect(l.map((x) => x.lineas.join(' '))).toEqual(['Bienvenido Javi', 'Aquí nació Javi']);
    for (const l of textos.get('ademuz')!) expect(l.map((x) => x.lineas.join(' '))).toEqual(['Aquí vive Javi']);
    // Si se da un rodeo antes, siguen en su sitio.
    const r = new Ruta(3, 'ademuz').rodeo(0);
    expect(letrerosDe(r).some((l) => l.lineas.join(' ') === 'Aquí vive Javi')).toBe(true);
  });
  it('cada letrero está en la entrada de su sitio y cabe junto a la carretera', () => {
    for (const n of PRUEBA)
      for (const l of letrerosDe(new Ruta(n)).filter((x) => !x.flecha)) {
        expect(Math.min(Math.abs(l.x0), Math.abs(l.x1))).toBeGreaterThan(5);
        expect(l.x1 - l.x0).toBeLessThan(9);
        expect(l.y1).toBeGreaterThan(l.y0);
      }
  });
  it('se dibuja entera, sin números rotos ni trozos enormes', () => {
    for (const { clave } of RECORRIDOS) {
      const c = new Carretera(new Ruta(4, clave));
      for (let k = 0; k < 21; k++) {
        const { malla } = trozo(c, k);
        const f = new Float32Array(malla.datos().buffer, 0, malla.n * 4);
        for (let v = 0; v < malla.n; v += 7) expect(Number.isFinite(f[v * 4] + f[v * 4 + 1] + f[v * 4 + 2])).toBe(true);
        expect(malla.n).toBeLessThan(45000);
      }
    }
  });
  it('el desierto de la aventura se dibuja entero, tiene destino y no sale en el menú', () => {
    expect(RECORRIDOS.map((x) => x.clave)).not.toContain(DESIERTO.clave);
    for (const n of SEMILLAS.slice(0, 12)) {
      const r = new Ruta(n, DESIERTO);
      expect(r.paradas).toHaveLength(4);
      expect(r.paradas.at(-1)!.nombre).toBe('Las Tres Sombras');
      for (const q of r.cruces) for (const p of r.paradas) expect(p.i < q.i - 9 || p.i > q.i + ABRE).toBe(true);
    }
    const c = new Carretera(new Ruta(5, DESIERTO));
    const n = Array.from({ length: 21 }, (_, k) => {
      const { malla } = trozo(c, k);
      const f = new Float32Array(malla.datos().buffer, 0, malla.n * 4);
      for (let v = 0; v < malla.n; v += 7) expect(Number.isFinite(f[v * 4] + f[v * 4 + 1] + f[v * 4 + 2])).toBe(true);
      return malla.compacta().v.length / 4;
    });
    for (let k = 0; k < 16; k++) expect(n.slice(k, k + 6).reduce((a, b) => a + b, 0)).toBeLessThan(42000);
  });
  it('se dibuja poco: ni vértices repetidos ni lo que nunca da la cara', () => {
    for (const { clave } of RECORRIDOS) {
      const c = new Carretera(new Ruta(5, clave));
      const n = Array.from({ length: 20 }, (_, k) => {
        const { v, i, lejos } = trozo(c, k).malla.compacta();
        expect(Math.max(...i)).toBe(v.length / 4 - 1);
        expect(lejos).toBeLessThanOrEqual(i.length);
        return v.length / 4;
      });
      // Lo que se ve de una vez: cinco o seis trozos.
      for (let k = 0; k < 15; k++) expect(n.slice(k, k + 6).reduce((a, b) => a + b, 0)).toBeLessThan(42000);
    }
  });
  it('una caja vista de lejos se queda en las caras que se ven, con las mismas esquinas', () => {
    const m = new Malla(100);
    m.caja(2, 4, 0, 1, -1, 1, [200, 100, 50]);
    const ojo = { x: 0, y: 5, z: 20, dx: 0, dz: -1 };
    m.poda(0, [ojo]);
    // De frente, el lado izquierdo y la tapa.
    expect(m.n).toBe(18);
    const { v, i } = m.compacta();
    expect([v.length / 4, i.length]).toEqual([12, 18]);
    const [suelto, junto] = [new Float32Array(m.datos().slice().buffer), new Float32Array(v.slice().buffer)];
    i.forEach((k, j) => expect([...junto.subarray(k * 4, k * 4 + 3)]).toEqual([...suelto.subarray(j * 4, j * 4 + 3)]));
    // Si ya se ha dejado atrás, da igual por dónde se mire.
    m.poda(0, [{ ...ojo, z: -20 }]);
    expect(m.n).toBe(0);
  });
  it('delante del chalet siempre se para: hay parada justo antes y alguien esperando', () => {
    for (const n of SEMILLAS) {
      const r = new Ruta(n, 'ademuz');
      const t = r.tramos.find((x) => x.guino)!;
      const p = r.paradas.findIndex((x) => x.i > t.desde && x.i < t.hasta);
      const lejos = t.desde + guinoEn(t)!.k - r.paradas[p].i;
      expect(lejos).toBeGreaterThan(3);
      expect(lejos).toBeLessThan(9);
      expect(new Linea(r).suben(p)).toBeGreaterThan(0);
    }
  });
  it('siempre hay un pueblo, de dos a cuatro cruces, cuatro paradas y destino, en sitios donde se puede parar', () => {
    for (const n of SEMILLAS) {
      const r = new Ruta(n);
      expect(r.tramos.some((t) => t.zona === 'pueblo')).toBe(true);
      r.tramos.forEach((t, j) => j && expect(t.desde).toBe(r.tramos[j - 1].hasta));
      expect(r.paradas).toHaveLength(5);
      expect([2, 3, 4]).toContain(r.cruces.length);
      for (const q of r.cruces) {
        for (const p of r.paradas) expect(p.i < q.i - 9 || p.i > q.i + ABRE).toBe(true);
        for (const x of r.sucesos) expect(x.s / PASO < q.i - 9 || x.s / PASO > q.i + ABRE).toBe(true);
        for (let i = q.i - 12; i < q.i + ABRE; i++) expect([r.tramo(i).zona, r.nieve(i), r.mar(i)]).toEqual(['campo', 0, 0]);
      }
      r.paradas.forEach((p, j) => {
        expect(['tunel', 'atasco']).not.toContain(r.tramo(p.i).zona);
        expect(r.curva(p.i)).toBeLessThan(1 / 300);
        if (j) expect(p.i - r.paradas[j - 1].i).toBeGreaterThanOrEqual(30);
      });
      expect(new Set(r.paradas.map((p) => p.nombre)).size).toBe(5);
      for (const t of r.tramos) expect(t.hasta).toBeGreaterThan(t.desde);
      // Un cruce y sus dos caminos caben antes del pueblo siguiente.
      for (const q of r.cruces) expect(r.tramos.find((t) => t.desde <= q.i && q.i < t.hasta)!.hasta).toBeGreaterThan(q.i + ABRE);
      for (const x of r.sucesos) expect(x.s).toBeGreaterThanOrEqual(160);
      for (const x of r.sucesos) for (const p of r.paradas) expect(Math.abs(p.i * PASO - x.s)).toBeGreaterThan(30);
    }
  });
  it('cada cosa queda en su lado de verdad según se avanza', () => {
    const lados = Object.fromEntries(
      RECORRIDOS.map(({ clave, bajo = -1, ciudad, lugares, entre, destino }) => [clave, { bajo, ...Object.fromEntries([ciudad, ...lugares, ...entre, ...entre.map((x) => ({ hitos: x.vistas })), destino].flatMap((x) => x?.hitos ?? []).map(([que, lado]) => [que, lado])) }]),
    );
    // Hacia Barcelona, al nordeste: el mar a la derecha.
    expect(lados.mediterraneo).toMatchObject({ bajo: 1, fadri: 1, penyiscola: 1, acueducto: -1, sagrada: -1, tamarit: 1, sitges: 1, colom: 1, glories: 1 });
    // Hacia el sur, el mar a la izquierda; y de Málaga a Cádiz, también.
    expect(lados.alicante).toMatchObject({ bajo: -1, cullera: -1, ifach: -1, altea: 1, benidorm: -1, santabarbara: 1, explanada: -1 });
    expect(lados.cadiz).toMatchObject({ bajo: -1, farola: -1, alcazaba: 1, manquita: 1, gibraltar: -1, guzman: -1, vejer: -1, puentecadiz: 1, catedralcadiz: -1 });
    expect(lados.mancha).toMatchObject({ serranos: -1, molinos: 1, consuegra: -1, chinchilla: -1, alcantara: -1, toledo: -1 });
    expect(lados.cuenca).toMatchObject({ bajo: -1, chinchon: -1, ucles: -1, colgadas: -1, catedralcuenca: -1 });
    expect(lados.cordoba).toMatchObject({ bajo: -1, aranjuez: 1, organos: 1, andujar: -1, montoro: 1, mezquita: 1, calahorra: 1 });
    expect(lados.santiago).toMatchObject({ bajo: -1, astorga: -1, ponferrada: -1, cebreiro: -1, portomarin: -1, santiago: -1 });
    expect(lados.pajares).toMatchObject({ bajo: -1, oviedo: -1, elogio: -1 });
    expect(lados.segovia).toMatchObject({ bajo: -1, alcala: -1, metropolis: -1, faro: 1, granja: 1, alcazar: -1 });
    expect(lados.andalucia).toMatchObject({ bajo: -1, enamorados: -1, osuna: -1, alhambra: -1, albaicin: 1, plazaespana: 1, torreoro: -1, giralda: 1 });
    expect(lados.ademuz).toMatchObject({ artes: -1, micalet: -1, serranos: -1, pobla: -1, chalets: 1, acueducto: 1, ladera: -1, mudejar: 1 });
    expect(lados.teide).toMatchObject({ bajo: 1, margarita: -1, caseta: -1, teleferico: 1, roques: 1 });
  });
  it('la tierra cambia por el camino, igual por los dos lados de un cruce', () => {
    for (const n of PRUEBA) {
      const r = new Ruta(n, 'ademuz');
      expect(new Set(Array.from({ length: 540 }, (_, i) => r.paisaje(i))).size).toBeGreaterThanOrEqual(6);
      r.cruces.forEach((q, k) => {
        const otra = r.rodeo(k);
        for (let i = 0; i < q.i + ABRE; i++) expect(otra.paisaje(i)).toBe(r.paisaje(i));
        for (let i = q.i + ABRE + 1; i < 560; i++) expect(otra.paisaje(i + q.puntos)).toBe(r.paisaje(i));
      });
    }
  });
  it('la Costa Dorada y la laguna de los flamencos salen siempre', () => {
    for (const n of PRUEBA) {
      for (const [clave, letrero] of [['mediterraneo', 'Costa Dorada'], ['andalucia', 'Laguna de Fuente de Piedra']]) {
        const r = new Ruta(n, clave);
        expect(r.tramos.filter((t) => t.letrero === letrero && t.zona === 'costa')).toHaveLength(1);
        expect(r.cruces).toHaveLength(3);
      }
    }
  });
  it('el mar se dibuja en el lado que dice la ruta', () => {
    for (const { clave, bajo = -1 } of RECORRIDOS.filter((x) => ['mediterraneo', 'pajares', 'andalucia'].includes(x.clave))) {
      const r = new Ruta(5, clave);
      const t = r.tramos.find((x) => x.zona === 'costa')!;
      const c = new Carretera(r);
      const i = Math.round((t.desde + t.hasta) / 2);
      const { malla, origen } = trozo(c, Math.floor(i / TROZO));
      const p = c.punto(i);
      // Hasta dónde llega el suelo por cada lado a la altura de ese punto: el mar se pierde de vista.
      const lejos = { '-1': 0, '1': 0 };
      const v = new Float32Array(malla.datos().slice().buffer);
      for (let k = 0; k < malla.n * 4; k += 4) {
        const [dx, dz] = [v[k] + origen[0] - p.x, v[k + 2] + origen[2] - p.z];
        const d = dx * Math.cos(p.rumbo) + dz * Math.sin(p.rumbo);
        lejos[d > 0 ? '1' : '-1'] = Math.max(lejos[d > 0 ? '1' : '-1'], Math.abs(d));
      }
      expect(lejos[bajo > 0 ? '1' : '-1']).toBeGreaterThan(300);
      expect(lejos[bajo > 0 ? '-1' : '1']).toBeLessThan(250);
    }
  });
  it('la nieve, el mar y las cuestas entran y salen poco a poco', () => {
    for (const n of PRUEBA) {
      const r = new Ruta(n);
      for (let i = 1; i < 500; i++) {
        expect(Math.abs(r.nieve(i) - r.nieve(i - 1))).toBeLessThan(0.06);
        expect(Math.abs(r.mar(i) - r.mar(i - 1))).toBeLessThan(0.16);
        expect(Math.abs(r.altura(i * PASO) - r.altura((i - 1) * PASO)) / PASO).toBeLessThan(0.22);
      }
    }
  });
  it('las rotondas se rodean por la derecha y se sale por la misma línea', () => {
    for (const [clave, que] of [['segovia', 'cibeles'], ['mediterraneo', 'espanya'], ['ademuz', 'puertadelmar'], ['alicante', 'luceros']])
      for (const n of PRUEBA) {
        const r = new Ruta(n, clave);
        const c = new Carretera(r);
        expect(r.rotondas.map((q) => q.que)).toEqual([que]);
        const { i } = r.rotondas[0];
        const [entra, medio, sale] = [i, i + VUELTA.length / 2, i + VUELTA.length].map((k) => ({ ...c.punto(k) }));
        const [cos, sin] = [Math.cos(entra.rumbo), Math.sin(entra.rumbo)];
        const lado = (q: { x: number; z: number }) => (q.x - entra.x) * cos + (q.z - entra.z) * sin;
        expect(Math.abs(lado(sale))).toBeLessThan(0.2);
        expect(Math.abs(sale.rumbo - entra.rumbo)).toBeLessThan(0.01);
        expect(lado(medio)).toBeCloseTo(ISLA, 0);
        // Quien viene de frente va por el otro lado de la isla.
        expect(lado(c.frente((i + VUELTA.length / 2) * PASO))).toBeCloseTo(-ISLA, 0);
        // Ni paradas, ni pasos de peatones, ni cruces, ni baches dentro.
        const dentro = (k: number) => k > i - 3 && k < i + VUELTA.length + 3;
        expect(r.paradas.some((x) => dentro(x.i)) || r.calle.some((x) => dentro(x.i)) || r.cruces.some((x) => dentro(x.i)) || r.baches.some((x) => dentro(x.s / PASO))).toBe(false);
      }
  });
  it('en la rotonda el autobús frena solo y casi la toma él: ni a fondo se sube a la isla ni a la acera', () => {
    for (const ayuda of ['poca', 'nada'] as const)
      for (const giro of [0, -0.25, 0.25]) {
        const r = new Ruta(3, 'segovia');
        const c = new Carretera(r);
        const { i } = r.rotondas[0];
        const b = { ...nuevoAutobus(), s: i * PASO - 90, x: 1.9, v: 24 };
        while (b.s < (i + VUELTA.length) * PASO) {
          const dentro = b.s > i * PASO;
          // Quien conduce solo corrige un poco hacia el centro de su lado.
          paso(b, { giro: dentro ? giro - (b.x - 1.9) * 0.1 : -(b.x - 1.9) * 0.1, pedal: 1 }, c.en(b.s).k, 1 / 60, false, { v: Infinity, ...r.libre(b.s) }, ayuda);
          if (!dentro) continue;
          expect(b.v).toBeLessThan(14.2);
          expect(b.x).toBeGreaterThan(-4.3);
          expect(b.x).toBeLessThan(9);
        }
      }
  });
  it('por el pueblo, el túnel, el atasco y las paradas la carretera va casi recta', () => {
    for (const n of PRUEBA) {
      const r = new Ruta(n);
      const c = new Carretera(r);
      for (let i = 0; i < 500; i++) if (r.curva(i) < 1 / 300 && !r.cruceEn(i, ABRE + 3) && !r.rotonda(i, 2)) expect(Math.abs(c.punto(i).k)).toBeLessThan(1 / 150);
    }
  });
});

describe('choques', () => {
  const escena = (o: Partial<Cosa>, bus: Partial<Autobus> = {}) => {
    const b = { ...nuevoAutobus(), v: 20, ...bus };
    const r = new Ruta(3, 'pajares');
    r.sucesos.length = 0;
    const t = new Trafico(r);
    t.cosas.push({ tipo: 'coche', s: b.s + 9, x: CARRIL, v: 0, largo: 4.2, ancho: 1.7, color: 0, de: -1, ...o });
    const lances: Lance[] = [];
    const sigue = (seg: number, pedal = 0) => {
      for (let i = 0; i < seg * 60; i++) {
        t.avanza(b, 1 / 60);
        paso(b, { giro: 0, pedal }, 0, 1 / 60);
        lances.push(...t.novedades());
      }
    };
    return { b, t, c: t.cosas[0], lances, sigue };
  };
  it('la vaca se queda pegada, vuela hecha una alfombra y mira mal desde la cuneta, por delante', () => {
    const { b, c, lances, sigue } = escena({ tipo: 'vaca', v: -2.2, largo: 1.2, ancho: 2.4, x: 2.4 });
    sigue(0.5);
    expect([c.plana, lances]).toEqual(['pegada', ['vaca']]);
    expect(b.v).toBeGreaterThan(4);
    sigue(1.75);
    expect(c.plana).toBe('alfombra');
    sigue(0.5);
    expect([c.plana, lances]).toEqual(['enfadada', ['vaca', 'despega']]);
    expect(c.s).toBeGreaterThan(b.s + 10);
    expect(c.x).toBeGreaterThan(5);
    sigue(5);
    expect(lances).toEqual(['vaca', 'despega']);
  });
  it('a un coche por detrás se le da un golpe, sale despedido y se aparta', () => {
    const { b, c, lances, sigue } = escena({});
    sigue(0.3);
    expect(lances).toEqual(['coche']);
    expect(b.v).toBeLessThan(10);
    sigue(4);
    expect(c.x).toBeGreaterThan(5.5);
    expect(lances).toEqual(['coche']);
    expect(b.v).toBeGreaterThan(9);
  });
  it('de frente es lo que más frena, y se puede seguir', () => {
    const { b, lances, sigue } = escena({ v: -14, x: -CARRIL }, { x: -CARRIL });
    sigue(0.3);
    expect(lances).toEqual(['frente']);
    expect(b.v).toBeLessThan(7);
    sigue(3);
    expect(b.v).toBeGreaterThan(9);
  });
  it('una valla sale volando y no estorba más', () => {
    const { lances, sigue, c } = escena({ tipo: 'valla', largo: 0.5, ancho: 2.6 });
    sigue(3);
    expect(lances).toEqual(['valla']);
    expect(c.y).toBe(0);
  });
  it('«por los pelos» es solo pasar rozando sin tocar', () => {
    const roza = (x: number) => {
      const e = escena({ v: -14, x });
      e.sigue(1.5);
      return e.lances;
    };
    const justo = CARRIL - 1.25 - 0.85;
    expect(roza(justo - 0.3)).toEqual(['pelos']);
    expect(roza(justo - 1.5)).toEqual([]);
    expect(roza(justo + 0.3)).not.toContain('pelos');
  });

  it('parado contra el tractor o una furgoneta que ya han aparcado, siempre se sale', () => {
    const r = new Ruta(3, 'cordoba');
    const t = r.tramos.find((x) => x.zona === 'campo')!;
    const s = Math.floor((t.desde + t.hasta) / 2) * PASO;
    for (const [tipo, x, largo, ancho] of [['tractor', 8, 7, 2.1], ['furgo', 7.4, 5, 1.9]] as const)
      for (let bx = 5; bx <= 9; bx += 0.5)
        for (const giro of [-1, 0, 1]) {
          const tr = new Trafico(r);
          tr.cosas = [{ tipo, s, x, v: 0, largo, ancho, color: 0, de: 900 }];
          (tr as unknown as { espera: Map<number, number> }).espera.set(900, 99);
          const b = { ...nuevoAutobus(), s: s - largo / 2 - MORRO - 0.2, x: bx };
          const pasa = (pedal: number, seg: number) => {
            for (let i = 0; i < seg * 60 && b.s < s + 2; i++) {
              tr.avanza(b, 1 / 60);
              paso(b, { giro, pedal }, 0, 1 / 60, false, { ...r.libre(b.s), v: Infinity });
            }
          };
          // Con el freno pisado no se mueve; al soltarlo, sale.
          pasa(-1, 2);
          expect(b.x).toBe(bx);
          pasa(0, 7);
          expect(b.s, `${tipo} ${bx} ${giro}`).toBeGreaterThanOrEqual(s + 2);
        }
  });
  it('por mal que se conduzca, el autobús no se queda clavado', () => {
    for (const cual of ['mediterraneo', 'cadiz', 'cordoba'])
      for (const giro of [1, -1]) {
        const r = new Ruta(1, cual);
        const c = new Carretera(r);
        const t = new Trafico(r);
        const b = nuevoAutobus();
        for (let i = 0, quieto = 0, s = b.s; i < 60 * 120 && b.s < r.paradas[r.destino].i * PASO; i++) {
          if (i % 240 === 0) t.mete('atasco', b, 'Ana');
          t.avanza(b, 1 / 60);
          paso(b, { giro, pedal: 0.3 }, c.en(b.s).k, 1 / 60, false, { ...r.libre(b.s), v: Infinity });
          if (b.s > s + 1) [s, quieto] = [b.s, 0];
          expect(++quieto, `${cual} ${giro} en ${s}`).toBeLessThan(60 * 8);
        }
      }
  });
});

/** Conduce un turno entero, con el volante 150 ms tarde. `prudente` esquiva y frena; si no, embiste. */
const turno = (n: number, gas: number, o: { cual?: string; ayuda?: Ayuda; para?: (p: number) => boolean; prudente?: boolean; loco?: number; ponen?: number; pica?: boolean } = {}) => {
  const { ayuda = 'poca', para = () => true, prudente = true, loco = 0, ponen = 0, pica = false, cual } = o;
  const rnd = azar(n + 77);
  let puestos = 0;
  let dano = 0;
  let ruta = new Ruta(n, cual);
  let rodeos = 0;
  const m0 = new Camino(ruta);
  const [b, t, l] = [nuevoAutobus(), new Trafico(ruta), new Linea(ruta, ayuda === 'mucha')];
  const cola: number[] = Array(9).fill(0);
  const que: string[] = [];
  const golpes: Lance[] = [];
  let [dentro, quieto, peor] = [0, 0, 0];
  for (let i = 0; !l.fin && i < 60 * 200; i++) {
    if (ponen && i % Math.round(ponen * 60) === 0 && t.mete((['vacas', 'obras', 'atasco'] as const)[Math.floor(rnd() * 3)], b, 'Mar')) puestos++;
    t.avanza(b, 1 / 60);
    const viene = m0.viene(b);
    t.cede = viene && viene.d < 200 ? (viene.q.i + ABRE) * PASO : 0;
    if (m0.avanza(b, ayuda === 'mucha') === 'rodeo') {
      rodeos++;
      ruta = m0.ruta;
      t.desvia(ruta, m0.rodeo.s, m0.rodeo.metros);
      l.desvia(ruta, m0.rodeo.s, m0.rodeo.metros);
    }
    const { c } = m0;
    const k = Math.max(...[0, 15, 30, 45].map((d) => Math.abs(c.en(b.s + d).k)));
    let x = CARRIL;
    let pedal = k > 1 / 200 && b.v > Math.sqrt((prudente ? 7 : 12) / k) ? -0.3 : gas;
    if (prudente) {
      const libre = !t.cosas.some((o) => o.v < 0 && o.tipo === 'coche' && o.s > b.s - 8 && o.s < b.s + 130);
      const lento = t.cosas.filter((o) => o.golpe === undefined && o.tipo !== 'vaca' && o.v >= 0 && o.s > b.s - 9 && o.s < b.s + 55);
      if (lento.length) x = libre ? -1.8 : lento[0].tipo === 'valla' ? 0.1 : x;
      const vaca = t.cosas.some((o) => o.tipo === 'vaca' && o.v !== 0 && Math.abs(o.x) < 6.5 && o.s > b.s + 4 && o.s - b.s < 10 + b.v * 1.2);
      if (b.v > 1 && (vaca || (!libre && lento.some((o) => o.tipo !== 'valla' && o.s - b.s > 6 && o.s - b.s < 12 + b.v * 1.4 && b.v > o.v)))) pedal = -1;
    }
    if (ruta.autovia(b.s / PASO)) {
      // Autovía: por el carril que esté libre, y al final por el de siempre.
      if (prudente) {
        const [hay0, hay1] = [CARRIL, CARRIL_BUS].map((q) => t.cosas.some((o) => o.v >= 0 && o.golpe === undefined && Math.abs(o.x - q) < 2.2 && o.s > b.s - 9 && o.s < b.s + 50));
        x = hay0 && !hay1 && ruta.autovia(b.s / PASO + 16) === 1 ? CARRIL_BUS : CARRIL;
        const delante = t.cosas.some((o) => o.v >= 0 && o.golpe === undefined && o.s > b.s + 5 && o.s - b.s < 12 + (b.v - o.v) * 1.6 && Math.abs(o.x - b.x) < 2.3 && b.v > o.v);
        pedal = delante ? -0.7 : gas;
      }
    } else if (b.ancho > 1.5) {
      // Ciudad: por el carril bus, esquivando a quien estorbe, y en los pasos se para.
      if (prudente) {
        x = b.ancho < 3.9 && b.s > 60 ? CARRIL : CARRIL_BUS;
        pedal = Math.min(gas, b.v > 17 ? 0 : 1);
        const estorba = [...t.cosas.filter((o) => o.tipo === 'furgo' && o.golpe === undefined), ...t.calle.vecinos.filter((o) => o.bici && o.x < 8.6 && o.salto === undefined)].some((o) => o.s > b.s - 9 && o.s < b.s + 45);
        if (estorba) x = 4.9;
        const delante = t.cosas.find((o) => o.v >= 0 && o.golpe === undefined && o.s > b.s + 5 && o.s - b.s < 10 + (b.v * b.v) / 14 && Math.abs(o.x - b.x) < 2.2 && b.v > o.v);
        const d = Math.min(...t.calle.pasos.filter((p) => p.s - b.s > 5.5 && ((p.luz && p.luz !== 'verde') || (!p.luz && t.calle.vecinos.some((v) => v.de === p && v.salto === undefined && v.x > -3 && v.x < 8.8)))).map((p) => p.s - b.s));
        if ((delante && b.v > 6) || d < 9 + (b.v * b.v) / 15) pedal = -1;
      }
    }
    // Al cruce se llega por el lado que toca.
    const quiere = viene && viene.d < 60 ? viene.q.bueno * (pica ? -1 : 1) : 0;
    if (quiere) x = quiere * 2;
    if (para(l.sigue) && !l.puertas && l.distancia(b) < l.frenar(b)) pedal = -1;
    const va = Math.max(-0.2, Math.min(0.2, (x - b.x) * 0.04));
    cola.push(Math.max(-1, Math.min(1, loco ? Math.sin((i / 60) * loco) : ayuda === 'mucha' ? (quiere && viene!.d < 25 ? quiere : (x - b.x) * 0.5) : (va + c.en(b.s + b.v * 0.3).k * (1 - (ruta.libre(b.s).guia ?? 0)) * b.v * 0.5) / (0.36 - (0.15 * b.v) / MAXIMA))));
    const m = l.avanza(b, l.puertas ? 0 : pedal, 1 / 60);
    paso(b, { giro: cola.shift()!, pedal: m.pedal }, c.en(b.s).k, 1 / 60, false, { ...ruta.libre(b.s), v: m.v }, ayuda);
    for (const x of t.novedades()) {
      golpes.push(x);
      l.golpe(DISGUSTO[x], multa(x, !!t.culpable));
      dano += arruga(x);
    }
    for (const x of l.noticias()) {
      que.push(x.que);
      if (x.que === 'puertas') expect(Math.abs(ruta.paradas[x.parada].i * PASO - b.s)).toBeLessThan(17);
    }
    dentro = Math.max(dentro, l.aBordo.length);
    quieto = b.v < 0.2 && !l.puertas ? quieto + 1 / 60 : 0;
    peor = Math.max(peor, quieto);
  }
  return { l, que, golpes, dentro, peor, puestos, rodeos, estado: estado(dano) };
};
const media = (l: number[]) => l.reduce((a, x) => a + x, 0) / l.length;

describe('la línea', () => {
  const bien = PRUEBA.map((n) => turno(n, 1));
  it('deprisa y parando en todas casi siempre se llega, por poco; de paseo no da tiempo', () => {
    const llegan = bien.filter((r) => r.l.fin === 'destino');
    expect(llegan.length).toBeGreaterThan(PRUEBA.length * 0.75);
    expect(media(llegan.map((r) => r.l.tiempo))).toBeLessThan(25);
    for (const r of bien) expect(r.dentro).toBeLessThanOrEqual(PLAZAS);
    const lentos = PRUEBA.slice(0, 8).map((n) => turno(n, 0));
    for (const { l, que } of lentos) {
      expect([l.fin, l.tiempo]).toEqual(['tiempo', 0]);
      expect(que.filter((q) => q === 'queda')).toHaveLength(2);
      expect(que[que.length - 1]).toBe('fin');
    }
    expect(media(lentos.map((r) => r.l.puntos))).toBeLessThan(media(bien.map((r) => r.l.puntos)) / 1.5);
  });
  it('los coches de la ciudad de la que se sale no van delante hasta la siguiente', () => {
    const r = new Ruta(1, 'cadiz');
    const t = new Trafico(r);
    const b = { ...nuevoAutobus(), v: 20 };
    const [sale, llega] = r.tramos.filter((x) => x.zona === 'ciudad');
    for (; b.s < (sale.hasta + 60) * PASO; b.s += 20 / 60) t.avanza(b, 1 / 60);
    for (; b.s < (llega.desde - 110) * PASO; b.s += 20 / 60) t.avanza(b, 1 / 60);
    expect(t.cosas.filter((c) => c.urbano && c.s < (llega.desde - 30) * PASO)).toHaveLength(0);
  });
  it('ni embistiendo todo ni dando volantazos se queda nadie atascado', () => {
    for (const n of PRUEBA) {
      expect(turno(n, 1, { prudente: false }).peor).toBeLessThan(4);
      expect(turno(n, 1, { loco: 0.5 + (n % 6) * 0.4 }).peor).toBeLessThan(6);
    }
    for (const r of bien) expect(r.peor).toBeLessThan(6);
  });
  it('los golpes quitan puntos al momento, pero nunca se debe nada', () => {
    const l = new Linea(new Ruta(3));
    expect([l.golpe(0.1, 2), l.puntos]).toEqual([0, 0]);
    l.entregados = 3;
    expect([l.golpe(0.1, 2), l.puntos, l.golpe(0.1, 2), l.puntos]).toEqual([2, 1, 1, 0]);
    l.entregados = 5;
    expect([l.puntos, l.multa]).toEqual([2, 3]);
    expect([multa('frente', false), multa('frente', true), multa('valla', false), multa('pelos', false)]).toEqual([2, 1, 1, 0]);
  });
  it('conduciendo con cuidado se llega entero; embistiéndolo todo, hecho chatarra', () => {
    const bruto = PRUEBA.map((n) => turno(n, 1, { prudente: false }));
    expect(media(bien.map((r) => r.estado))).toBeLessThan(3);
    expect(bruto.filter((r) => r.estado === 5).length).toBeGreaterThan(PRUEBA.length / 4);
    expect([estado(0), estado(100)]).toEqual([0, 5]);
  });
  it('el parte de daños suma bien', () => {
    expect(parte({}, 0, 0)).toBe('Parte de daños: ni un rasguño. El mecánico pide verlo otra vez, que no se lo cree.');
    expect(parte({ vaca: 2, valla: 1, coche: 1 }, 5, 0)).toMatch(/^Parte de daños: dos vacas, un coche y una valla\. Taller: 1\.380\s€\. /);
    expect(parte({ lado: 12 }, 9, 1)).toMatch(/12 rascones\. Taller: 1\.440\s€/);
  });
  it('embestirlo todo deja a menos gente contenta', () => {
    const bruto = PRUEBA.map((n) => turno(n, 1, { prudente: false }));
    expect(media(bruto.map((r) => r.golpes.length))).toBeGreaterThan(media(bien.map((r) => r.golpes.length)));
    expect(media(bruto.map((r) => r.l.contentos))).toBeLessThan(media(bien.map((r) => r.l.contentos)));
  });
  it('aunque los demás pongan de todo sin parar, se puede seguir y se lleva a gente', () => {
    const pocas = PRUEBA.slice(0, 10);
    // Con pocas rutas, un solo turno redondo movía la media tres puntos.
    const r = PRUEBA.map((n) => turno(n, 1, { ponen: 4 }));
    expect(media(r.map((x) => x.puestos))).toBeGreaterThan(5);
    for (const x of r) expect(x.peor).toBeLessThan(9);
    expect(media(r.map((x) => x.l.entregados))).toBeGreaterThan(4);
    expect(media(r.map((x) => x.l.entregados))).toBeLessThan(media(bien.map((x) => x.l.entregados)));
    for (const n of pocas) expect(turno(n, 1, { ponen: 4, prudente: false }).peor).toBeLessThan(6);
    // Son 34 turnos enteros: en el servidor de pruebas, más lento, no caben en los 5 s de siempre.
  }, 30_000);
  it('lo que ponen cae delante, lejos de paradas y túneles, y se sabe de quién es', () => {
    for (const n of PRUEBA.slice(0, 10)) {
      const r = new Ruta(n);
      const t = new Trafico(r);
      const b = { ...nuevoAutobus(), v: 20 };
      const hay = r.sucesos.length;
      while (b.s < 1500) {
        t.avanza(b, 1 / 60);
        const antes = t.cosas.length;
        if (t.mete('vacas', b, 'Mar')) {
          const [c] = t.cosas.slice(antes);
          expect(c.s - b.s).toBeGreaterThan(120);
          expect(c.y).toBeGreaterThan(5);
          expect(r.zonaEn(c.s)).not.toBe('tunel');
          for (const p of r.paradas) expect(Math.abs(p.i * PASO - c.s)).toBeGreaterThan(40);
        }
        b.s += 25;
        t.novedades();
      }
      // La ruta de los demás turnos no cambia.
      expect(r.sucesos).toHaveLength(hay);
    }
    const r = new Ruta(3, 'teide');
    r.sucesos.length = 0;
    const t = new Trafico(r);
    const b = { ...nuevoAutobus(), v: 20 };
    expect(t.mete('obras', b, 'Mar')).toBe(true);
    const lances: Lance[] = [];
    for (let i = 0; i < 60 * 15; i++) {
      t.avanza(b, 1 / 60);
      paso(b, { giro: 0, pedal: 0.3 }, 0, 1 / 60);
      lances.push(...t.novedades());
    }
    expect([lances[0], t.culpable]).toEqual(['valla', 'Mar']);
  });
  it('cuantos más miran, más tarda cada uno en recargar', () => {
    expect(recarga('vacas', 1)).toBe(9);
    expect(recarga('vacas', 7)).toBeGreaterThan(30);
    expect(faena('vacas', 'Mar', 0)).toBe('Mar suelta unas vacas.');
    expect(faena('gps', 'Mar', 0)).toBe('');
  });
  it('con mucha ayuda también se juega', () => {
    const l = PRUEBA.slice(0, 8).map((n) => turno(n, 1, { ayuda: 'mucha' }).l);
    expect(media(l.map((x) => x.entregados))).toBeGreaterThan(12);
  });
  it('sin parar no sube nadie, y al destino se llega igual', () => {
    const { l, que } = turno(4, 1, { para: () => false, prudente: false });
    expect([l.fin, l.entregados, l.sigue]).toEqual(['destino', 0, l.destino]);
    expect(que.filter((q) => q === 'pasada')).toHaveLength(l.destino);
  });
  /** Se pasa la primera parada, frena a fondo a `tarde` metros de ella y no suelta el freno. */
  const pasado = (tarde: number, suelta = false) => {
    const r = new Ruta(4);
    const [b, l] = [{ ...nuevoAutobus(), x: 2.2, v: 15, s: r.paradas[0].i * PASO + tarde - 15 }, new Linea(r)];
    let atras = 0;
    for (let i = 0; i < 60 * 14 && !l.puertas; i++) {
      const freno = b.s > r.paradas[0].i * PASO + tarde ? (suelta && b.v < 0.5 ? 0.5 : -1) : 0.3;
      const m = l.avanza(b, freno, 1 / 60);
      paso(b, { giro: 0, pedal: m.pedal }, 0, 1 / 60, false, { tope: 9, v: m.v });
      atras = Math.max(atras, b.atras);
    }
    return { l, atras, d: b.s - r.paradas[0].i * PASO };
  };
  it('si se pasa por poco y sigue frenando, vuelve marcha atrás a la parada', () => {
    const { l, atras, d } = pasado(8);
    expect([l.puertas, l.sigue, atras]).toEqual([true, 0, 4]);
    expect(d).toBeLessThanOrEqual(12.1);
    // Demasiado lejos, o al soltar el freno, la parada se pierde.
    expect(pasado(34).l.sigue).toBe(1);
    expect([pasado(8, true).l.sigue, pasado(8, true).atras]).toEqual([1, 0]);
  });
  it('quien se queda sin su parada baja en la siguiente, y no baja contento', () => {
    const { l, que } = turno(4, 1, { para: (p) => p !== 2, prudente: false });
    expect(que).toContain('pasada');
    expect(l.contentos).toBeLessThan(l.entregados);
    expect(l.aBordo).toHaveLength(0);
  });
  it('todos los turnos de una ronda tienen la misma gente y el mismo tiempo', () => {
    const [a, b] = [new Linea(new Ruta(9)), new Linea(new Ruta(9))];
    expect(a.gente).toEqual(b.gente);
    expect(a.tiempo).toBe(SEGUNDOS);
  });
  it('el GPS tiene algo que decir en cada parada, y sin «a el»', () => {
    expect([distancia(224), distancia(1430), reloj(119.2), reloj(5)]).toEqual(['220 m', '1,4 km', '2:00', '0:05']);
    for (const n of PRUEBA) {
      const r = new Ruta(n);
      r.paradas.forEach((_, p) => {
        const dice = frase({ que: 'cerca', parada: p, bajan: p, suben: 2 }, n, r);
        expect(dice).toMatch(/^En doscientos metros/);
        expect(dice).not.toMatch(/undefined|\ba el\b/);
      });
    }
    const rnd = azar(3);
    for (const x of ['vaca', 'coche', 'frente', 'lado', 'valla'] as const) expect(protesta(x, Math.floor(rnd() * 90))).not.toBe('');
    expect(protesta('pelos', 1)).toBe('');
    expect([VIBRA.pelos, VIBRA.lado < VIBRA.valla, VIBRA.valla < VIBRA.vaca, VIBRA.vaca < VIBRA.coche, VIBRA.coche < VIBRA.frente]).toEqual([0, true, true, true, true]);
    // Con el autobús vacío no protesta nadie de dentro.
    for (let n = 0; n < 12; n++) expect(protesta('coche', n)).not.toMatch(/huevos|maleta/);
  });
});

describe('los cruces', () => {
  it('la señal de cada cruce lleva escrito el sitio de cada lado, dice la verdad y se ve dos veces', () => {
    for (const { clave } of RECORRIDOS)
      for (const n of SEMILLAS.slice(0, 6)) {
        const r = new Ruta(n, clave);
        const carteles = r.carteles();
        for (const q of r.cruces) {
          const suyos = carteles.filter((x) => x.i < q.i && x.i > q.i - 20);
          expect(suyos.length).toBeGreaterThan(0);
          for (const x of suyos) {
            expect(x.hacia[q.bueno]).toBe(r.paradas.find((p) => p.i > q.i)!.nombre);
            expect(x.hacia[-q.bueno as 1 | -1]).toBe(q.otro);
          }
        }
        // En la pantalla, uno a cada lado de la carretera, con su flecha.
        const l = letrerosDe(r).filter((x) => x.flecha);
        expect(l).toHaveLength(carteles.length * 2);
        for (const x of l) expect(Math.sign(x.x0 + x.x1)).toBe(x.flecha);
      }
  });
  /** Llega a un cruce desde lejos y se va hacia `lado`; dice cómo acaba y el mayor salto que se ha visto. */
  const cruza = (n: number, lado: number, ayuda: Ayuda = 'poca') => {
    const m = new Camino(new Ruta(n));
    const { q } = m.viene(nuevoAutobus())!;
    const b = { ...nuevoAutobus(), s: (q.i - 30) * PASO, x: 0.5, v: 20 };
    let [salto, que, antes] = [0, null as string | null, null as number[] | null];
    for (let i = 0; i < 60 * 14; i++) {
      const cerca = Math.abs(q.i * PASO - b.s) < 30;
      paso(b, { giro: cerca && !que ? lado * 0.4 : 0, pedal: 0.4 }, m.c.en(b.s).k, 1 / 60, false, undefined, ayuda);
      que = m.avanza(b, ayuda === 'mucha') ?? que;
      const p = m.c.en(b.s);
      const aqui = [p.x + Math.cos(p.rumbo) * b.x, p.z + Math.sin(p.rumbo) * b.x, p.y, p.rumbo + b.h];
      if (antes) salto = Math.max(salto, Math.hypot(aqui[0] - antes[0], aqui[1] - antes[1]) - b.v / 60, Math.abs(aqui[2] - antes[2]), Math.abs(aqui[3] - antes[3]));
      antes = aqui;
    }
    return { q, que, salto, m };
  };
  it('se elige con el volante, sin saltos, y solo un lado es el bueno', () => {
    for (const n of PRUEBA)
      for (const ayuda of ['poca', 'mucha'] as const)
        for (const lado of [-1, 1]) {
          const { q, que, salto } = cruza(n, lado, ayuda);
          expect(que).toBe(lado === q.bueno ? 'bien' : 'rodeo');
          expect(salto).toBeLessThan(0.12);
        }
  });
  it('los dos caminos se abren igual y el suelo de uno no pisa al otro', () => {
    for (const n of PRUEBA) {
      const r = new Ruta(n);
      const a = new Carretera(r);
      const { i } = r.cruces[1];
      const b = a.rama(r.rodeo(1), i);
      expect(b.punto(i)).toEqual(a.punto(i));
      for (let k = 1; k <= ABRE; k++) {
        const [p, q] = [a.mitad(i + k)!, b.mitad(i + k)!];
        expect(q.d).toBeCloseTo(p.d, 6);
        expect(q.lado).toBe(-p.lado);
        expect(b.punto(i + k).y).toBeCloseTo(a.punto(i + k).y, 9);
      }
      expect(a.mitad(i + ABRE)!.d).toBeGreaterThan(50);
    }
  });
  it('el rodeo alarga la ruta y luego viene todo lo demás, en su orden', () => {
    for (const n of PRUEBA) {
      const r = new Ruta(n);
      const { i, puntos, otro } = r.cruces[1];
      const d = r.rodeo(1);
      const j = i + ABRE;
      d.paradas.forEach((p, k) => expect(p).toEqual({ ...r.paradas[k], i: r.paradas[k].i + (r.paradas[k].i >= j ? puntos : 0) }));
      d.tramos.forEach((t, k) => k && expect(t.desde).toBe(d.tramos[k - 1].hasta));
      expect(d.tramo(j + 2).letrero).toBe(otro);
      expect(d.tramo(j + puntos + 60).zona).toBe(r.tramo(j + 60).zona);
      expect(d.nieve(j + puntos + 80)).toBeCloseTo(r.nieve(j + 80), 9);
      // La ruta de los demás no se toca.
      expect(r.cruces[1].lado).toBe(r.cruces[1].bueno);
    }
  });
  it('equivocarse cuesta tiempo, pero se sigue pudiendo jugar', () => {
    const pican = PRUEBA.map((n) => turno(n, 1, { pica: true }));
    const bien = PRUEBA.map((n) => turno(n, 1));
    expect(bien.every((r) => r.rodeos === 0)).toBe(true);
    expect(media(pican.map((r) => r.rodeos))).toBeGreaterThan(2);
    for (const r of pican) expect(r.peor).toBeLessThan(6);
    expect(media(pican.map((r) => r.l.puntos))).toBeLessThan(media(bien.map((r) => r.l.puntos)));
    expect(media(pican.map((r) => r.l.puntos))).toBeGreaterThan(4);
  });
  it('quien va a dedo sube si se pasa despacio, y no si se pasa deprisa', () => {
    const n = SEMILLAS.find((k) => new Ruta(k).cruces[0].gente > 0)!;
    for (const [v, suben] of [[13, new Ruta(n).cruces[0].gente], [25, 0]]) {
      const r = new Ruta(n);
      const l = new Linea(r);
      const d = r.rodeo(0);
      const { i, puntos } = r.cruces[0];
      l.desvia(d, i * PASO + 20, puntos * PASO);
      const b = { ...nuevoAutobus(), v, s: d.autoestop!.i * PASO - 60 };
      expect(l.autoestop(b)).toBeCloseTo(60, 6);
      for (let k = 0; k < 600; k++) {
        b.s += b.v / 60;
        l.avanza(b, 0, 1 / 60);
      }
      expect(l.aBordo).toHaveLength(suben);
    }
  });
  it('el GPS dice el lado, y al que lo ha liado lo delata', () => {
    expect(cruce(-1, 'el molino', false)).toBe('En el cruce, por la izquierda, hacia el molino.');
    expect(cruce(1, 'la plaza', true)).toMatch(/^Rectifico: por la derecha/);
    expect(elegido(true, 'Fuentelabota', '', 0)).toBe('');
    expect(elegido(true, 'Fuentelabota', 'Mar', 0)).toMatch(/Mar/);
    expect(elegido(false, 'Fuentelabota', 'Mar', 0)).toMatch(/Mar.*Fuentelabota/);
  });
});

describe('envíos y medidas', () => {
  const bien = { i: 'a1', n: 3, e: 'marcha', c: 1, m: 'inclina', g: 0.5, a: -1, r: 12 };
  it('solo acepta envíos bien formados', () => {
    expect(esEnvio(bien)).toBe(true);
    expect(esEnvio({ ...bien, e: 'listo', o: 'vacas', k: 3 })).toBe(true);
    for (const mal of [null, 5, {}, { ...bien, g: 2 }, { ...bien, g: null }, { ...bien, n: 1.5 }, { ...bien, e: 'x' }, { ...bien, i: 'x'.repeat(41) }, { ...bien, o: 'bomba', k: 1 }, { ...bien, o: 'vacas' }]) expect(esEnvio(mal)).toBe(false);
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

  describe('el tamaño del dibujo', () => {
    /** Una tele que deja caer `va(ancho)` de cada cien fotogramas. */
    const tele = (guardado: number, va: (ancho: number) => number) => {
      const visto: number[] = [];
      const guarda: number[] = [];
      const t = new Tamano(guardado, (a) => visto.push(a), (a) => guarda.push(a));
      let n = 0;
      const turno = (seg: number, mal = va) => {
        t.empieza();
        for (let i = 0; i < seg * 60; i++) t.cuadro((n = (n + 37) % 100) < mal(t.ancho) ? 34 : 16.7);
      };
      return { t, visto, guarda, turno };
    };
    it('un bache no lo baja, ni se queda guardado', () => {
      const x = tele(0, () => 3);
      x.t.empieza();
      for (let i = 0; i < 60 * 60; i++) x.t.cuadro(i > 1200 && i < 1500 && i % 5 === 0 ? 40 : 16.7);
      expect([x.t.ancho, x.visto, x.guarda]).toEqual([1600, [], []]);
    });
    it('si baja y va mejor, se queda y se guarda', () => {
      const x = tele(0, (a) => (a > 1280 ? 20 : 2));
      x.turno(60);
      expect([x.t.ancho, x.guarda]).toEqual([1280, [1280]]);
    });
    it('si bajar no arregla nada, vuelve a subir y no lo intenta más', () => {
      const x = tele(0, () => 12);
      x.turno(120);
      x.turno(120);
      expect([x.t.ancho, x.visto, x.guarda]).toEqual([1600, [1280, 1600], []]);
    });
    it('tras un turno fluido prueba otra vez el tamaño de antes', () => {
      const x = tele(960, () => 1);
      x.turno(60);
      expect(x.t.ancho).toBe(960);
      x.turno(60);
      x.turno(60);
      expect([x.t.ancho, x.guarda]).toEqual([1600, [1280, 1600]]);
    });
  });
});

describe('la ciudad', () => {
  const CON = ['mediterraneo', 'alicante', 'cadiz', 'andalucia', 'mancha', 'ademuz', 'segovia'];
  const calle = (b: Autobus, t: Trafico, seg: number, pedal = 0) => {
    const van: Lance[] = [];
    for (let i = 0; i < seg * 60; i++) {
      t.avanza(b, 1 / 60);
      paso(b, { giro: 0, pedal }, 0, 1 / 60);
      van.push(...t.novedades());
    }
    return van;
  };
  /** Un paso de cebra delante del autobús, sin nada más en la calle. */
  const cruce = (tipo?: 'rojo' | 'verde') => {
    const r = new Ruta(3, 'mancha');
    r.calle.length = 0;
    const t = new Trafico(r);
    const b = { ...nuevoAutobus(), s: 60, x: CARRIL_BUS, v: 14 };
    t.avanza(b, 1 / 60);
    t.cosas.length = 0;
    t.calle.pon({ i: 27, que: tipo ? 'semaforo' : 'paso', tipo, n: 3, lado: 1 }, r);
    return { b, t };
  };
  it('cinco rutas pasan por una capital, con su carril bus, semáforos, un paso de cebra y alguien en doble fila', () => {
    for (const cual of CON)
      for (const n of PRUEBA) {
        const r = new Ruta(n, cual);
        const t = r.tramos.find((x) => x.zona === 'ciudad')!;
        expect(r.ensanche((t.desde + t.hasta) / 2)).toBe(1);
        expect(r.ensanche(t.hasta)).toBe(0);
        const que = r.calle.map((x) => x.que);
        expect(que).toContain('semaforo');
        expect(que.filter((q) => q === 'paso')).toHaveLength(r.tramos.filter((x) => x.zona === 'ciudad').length);
        for (const x of r.calle) {
          expect(r.tramo(x.i).zona).toBe('ciudad');
          if (x.que !== 'bici') for (const p of r.paradas) expect(Math.abs(p.i - x.i)).toBeGreaterThan(9);
        }
        expect(r.tramos.at(-2)!.hasta).toBeGreaterThan(r.paradas[r.destino].i);
        // Sin huecos ni tramos encimados.
        r.tramos.forEach((x, j) => j && expect(x.desde).toBe(r.tramos[j - 1].hasta));
        for (const x of r.tramos) expect(x.hasta).toBeGreaterThan(x.desde);
      }
  });
  it('por el carril bus se adelanta a la fila sin salirse a la acera', () => {
    const r = new Ruta(5, 'mancha');
    const t = new Trafico(r);
    const b = { ...nuevoAutobus(), s: 40, x: CARRIL_BUS, v: 14 };
    calle(b, t, 0.1);
    expect(enCampo(b)).toBe(false);
    expect(enCampo({ ...b, x: 9.5 })).toBe(true);
    const fila = t.cosas.filter((c) => c.urbano);
    expect(fila.length).toBeGreaterThan(8);
    for (const c of fila) expect(Math.abs(c.x - b.x)).toBeGreaterThan(ANCHO + c.ancho / 2 + 0.5);
  });
  it('a quien cruza no se le atropella nunca: salta a un lado, protesta y cuesta tiempo', () => {
    const { b, t } = cruce();
    const van = calle(b, t, 4, 1);
    expect(van).toContain('peaton');
    for (const v of t.calle.vecinos.filter((o) => o.salto !== undefined)) expect(Math.abs(v.cae! - v.sale!)).toBeGreaterThan(0.5);
    expect(DISGUSTO.peaton).toBeGreaterThan(0);
    expect([arruga('peaton'), multa('peaton', false)]).toEqual([0, 0]);
  });
  it('nadie acaba debajo del autobús, vaya como vaya', () => {
    for (const cual of CON)
      for (const n of PRUEBA.slice(0, 6)) {
        const r = new Ruta(n, cual);
        const t = new Trafico(r);
        const tr = r.tramos.find((x) => x.zona === 'ciudad')!;
        const b = { ...nuevoAutobus(), s: Math.max(40, tr.desde * PASO + 50), x: n % 2 ? CARRIL_BUS : CARRIL, v: 12 + n * 3 };
        for (let i = 0; i < 60 * 12; i++) {
          b.v = 12 + n * 3;
          t.avanza(b, 1 / 60);
          paso(b, { giro: Math.sin(i / 40) * 0.2, pedal: 1 }, 0, 1 / 60);
          t.novedades();
          for (const v of t.calle.vecinos) if (v.salto === undefined || v.salto > SALTO) expect(Math.abs(v.s - b.s) < MORRO - 0.3 && Math.abs(v.x - b.x) < ANCHO - 0.1).toBe(false);
        }
      }
  });
  it('en rojo se espera poco; saltárselo cuesta un punto y sale en la factura', () => {
    const espera = cruce('rojo');
    calle(espera.b, espera.t, 7, -1);
    expect(espera.b.s).toBeLessThan(108);
    expect(espera.t.calle.pasos[0].luz).toBe('verde');
    const { b, t } = cruce('rojo');
    expect(calle(b, t, 3, 1)).toContain('rojo');
    expect(multa('rojo', false)).toBe(1);
    expect(parte({ rojo: 1 }, 0, 0)).toContain('un semáforo en rojo');
  });
  it('los coches también paran en rojo, y la calle nunca se queda atascada', () => {
    for (const cual of CON) for (const n of PRUEBA.slice(0, 8)) expect(turno(n, 1, { cual }).peor).toBeLessThan(7);
  });
  it('en Barcelona y en Sevilla se llega a la marquesina, al otro lado del carril bus', () => {
    for (const cual of ['mediterraneo', 'andalucia']) {
      const van = PRUEBA.slice(0, 12).map((n) => turno(n, 1, { cual }));
      expect(van.filter((v) => v.l.fin === 'destino').length).toBeGreaterThan(8);
    }
  });
});

describe('la autovía y los baches', () => {
  const CON = RECORRIDOS.filter((r) => r.clave !== 'teide').map((r) => r.clave);
  it('todas las rutas menos la del Teide llevan un tramo de autovía, sin paradas ni cruces', () => {
    for (const { clave } of RECORRIDOS)
      for (const n of SEMILLAS.slice(0, 12)) {
        const r = new Ruta(n, clave);
        const vias = r.tramos.filter((t) => t.zona === 'autovia');
        expect(vias).toHaveLength(CON.includes(clave) ? 1 : 0);
        expect(new Linea(r).tiempo).toBe(SEGUNDOS + vias.length * 10 + r.rotondas.length * 10 + (['andalucia', 'cadiz'].includes(clave) ? 10 : 0));
        for (const t of vias) {
          for (const p of [...r.paradas, ...r.cruces]) expect(p.i < t.desde || p.i >= t.hasta).toBe(true);
          expect([r.autovia(t.desde), r.autovia(t.desde + 20), r.autovia(t.hasta)]).toEqual([0, 1, 0]);
          // Dar un rodeo antes no la quita.
          if (r.cruces[0].i < t.desde) expect(r.rodeo(0).autovia(t.desde + 20 + r.cruces[0].puntos)).toBe(1);
        }
      }
  });
  it('se corre más, y al otro sentido no se pasa por mucho que se gire', () => {
    const r = new Ruta(3, 'andalucia');
    const s = (r.tramos.find((t) => t.zona === 'autovia')!.desde + 20) * PASO;
    const va = (libre: object, giro: number) => {
      const b = { ...nuevoAutobus(), s, v: 28 };
      let izq = 9;
      for (let i = 0; i < 60 * 4; i++) {
        paso(b, { giro, pedal: 1 }, 0, 1 / 60, false, { tope: 9, v: Infinity, ...libre });
        izq = Math.min(izq, b.x);
      }
      return { v: b.v, izq };
    };
    expect(va(r.libre(s), 0).v).toBeGreaterThan(va({}, 0).v + 4);
    expect(va(r.libre(s), -1).izq).toBeGreaterThan(1);
    expect(va({}, -1).izq).toBeLessThan(-4);
  });
  it('nadie viene de frente por nuestros carriles, y hay a quien adelantar', () => {
    for (const clave of CON) {
      const r = new Ruta(4, clave);
      const via = r.tramos.find((t) => t.zona === 'autovia')!;
      const t = new Trafico(r);
      const b = { ...nuevoAutobus(), s: Math.max(40, (via.desde - 60) * PASO), v: 28 };
      let mismos = 0;
      while (b.s < via.hasta * PASO) {
        t.avanza(b, 1 / 60);
        b.v = 28;
        b.s += 28 / 60;
        b.x = 30;
        for (const c of t.cosas) if (r.autovia(c.s / PASO) > 0.97 && c.v < 0 && c.aparta === undefined) expect(c.x).toBeLessThan(-3);
        mismos = Math.max(mismos, t.cosas.filter((c) => c.via && c.v > 0).length);
      }
      expect(mismos).toBeGreaterThan(3);
    }
  });
  it('siempre hay alguna zona de baches, lejos de paradas, cruces y ciudades', () => {
    for (const n of SEMILLAS) {
      const r = new Ruta(n);
      expect(r.baches.length).toBeGreaterThan(5);
      for (const c of r.baches) {
        const i = Math.floor(c.s / PASO);
        expect(['campo', 'costa', 'vacas']).toContain(r.tramo(i).zona);
        for (const p of r.paradas) expect(Math.abs(p.i - i)).toBeGreaterThan(5);
        for (const q of r.cruces) expect(i < q.i || i > q.i + ABRE).toBe(true);
      }
    }
  });
  it('un bache se nota deprisa, casi nada despacio, y se esquiva entre las ruedas o por un lado', () => {
    const hoyo = [{ s: 100, x: 2.2, r: 0.6 }];
    const coge = (x: number, v: number) => pisa(hoyo, 96.5, { ...nuevoAutobus(), s: 97, x, v });
    expect(coge(3.1, 28)).toBeGreaterThan(0.7);
    expect(coge(3.1, 10)).toBeLessThan(0.5);
    expect(coge(3.1, 6)).toBe(0);
    expect([coge(2.2, 28), coge(4.4, 28), coge(0, 28)]).toEqual([0, 0, 0]);
    // Cada uno cuenta una vez, vaya a la velocidad que vaya.
    const r = new Ruta(3, 'teide');
    const t = new Trafico(r);
    const b = { ...nuevoAutobus(), s: r.baches[0].s - 30, v: 25, x: r.baches[0].x + 0.95 };
    const lances: Lance[] = [];
    while (b.s < r.baches[0].s + 1) {
      t.avanza(b, 1 / 60);
      b.v = 25;
      b.s += 25 / 60;
      lances.push(...t.novedades().filter((x) => x === 'bache'));
    }
    expect(lances).toEqual(['bache']);
    expect([multa('bache', false), arruga('bache')]).toEqual([0, 0]);
  });
});
