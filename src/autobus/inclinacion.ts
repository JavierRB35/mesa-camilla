/**
 * De la inclinación del móvil al volante. El móvil se sujeta tumbado, como un volante: girarlo gira el
 * autobús, inclinarlo hacia delante acelera y hacia atrás frena.
 *
 * Todo se calcula desde «hacia dónde está arriba» visto por el móvil, no desde los ángulos sueltos
 * (beta y gamma saltan de golpe en apaisado). Vale igual en los dos apaisados, en vertical y aunque la
 * pantalla se gire sola. Sin DOM: se prueba en `tests/autobus.test.ts`.
 */
export type Vec = readonly [number, number, number];

/** Postura cómoda de quien conduce: de ahí se mide todo. */
export interface Postura {
  /** Lado del móvil que queda arriba (en el plano de la pantalla). */
  u: readonly [number, number];
  /** Cuánto mira al techo la pantalla: 0 de pie, 1 plano como una bandeja. */
  plano: number;
  giro: number;
  cabeceo: number;
}

export interface Volante {
  /** −1 (todo a la izquierda) a 1 (todo a la derecha). */
  giro: number;
  /** −1 (freno a fondo) a 1 (acelerador a fondo). 0 es velocidad de paseo. */
  pedal: number;
  /** Grados que se ha girado el móvil, para dibujar el volante. */
  grados: number;
}

const RAD = Math.PI / 180;
const GIRO = { muerto: 2, tope: 32, curva: 1.25 };
const PEDAL = { muerto: 5, tope: 22, curva: 1 };

const lim = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Dirección «arriba» en los ejes del móvil (x a su derecha, y hacia su borde de arriba, z sale de la pantalla). */
export function arriba(beta: number, gamma: number): Vec {
  const b = beta * RAD;
  const g = gamma * RAD;
  return [-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g)];
}

function angulos(v: Vec, u: readonly [number, number], plano: number): { giro: number; cabeceo: number } {
  const alto = v[0] * u[0] + v[1] * u[1];
  const lado = v[0] * u[1] - v[1] * u[0];
  // De pie se gira como un volante; plano, como una bandeja. A medias, la mezcla.
  const p = plano * plano;
  const rueda = Math.atan2(-lado, Math.max(alto, 0.3));
  const bandeja = Math.asin(lim(-lado, -1, 1));
  const cabRueda = Math.atan2(v[2], Math.hypot(alto, lado));
  const cabBandeja = Math.atan2(v[2], alto);
  return { giro: ((1 - p) * rueda + p * bandeja) / RAD, cabeceo: ((1 - p) * cabRueda + p * cabBandeja) / RAD };
}

/** Toma la postura de ahora como centro. `angulo` es el giro de la pantalla, por si el móvil está plano. */
export function centrar(v: Vec, angulo = 90): Postura {
  let u: [number, number];
  if (Math.hypot(v[0], v[1]) > 0.25) u = Math.abs(v[0]) > Math.abs(v[1]) ? [Math.sign(v[0]), 0] : [0, Math.sign(v[1])];
  else {
    const a = (((Math.round(angulo / 90) % 4) + 4) % 4) as 0 | 1 | 2 | 3;
    u = ([[0, 1], [1, 0], [0, -1], [-1, 0]] as [number, number][])[a];
  }
  const plano = lim(Math.abs(v[2]), 0, 1);
  return { u, plano, ...angulos(v, u, plano) };
}

function mando(grados: number, m: { muerto: number; tope: number; curva: number }): number {
  const n = lim((Math.abs(grados) - m.muerto) / (m.tope - m.muerto), 0, 1);
  return Math.sign(grados) * n ** m.curva || 0;
}

export function leer(v: Vec, p: Postura): Volante {
  const a = angulos(v, p.u, p.plano);
  const grados = a.giro - p.giro;
  return { giro: mando(grados, GIRO), pedal: mando(a.cabeceo - p.cabeceo, PEDAL), grados };
}
