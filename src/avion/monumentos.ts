/**
 * Los monumentos de cada ciudad, para verlos desde el aire: tamaño casi real y formas claras, sin fotos.
 * Cada uno va alrededor de su centro: x a la derecha, z hacia quien llega, y hacia arriba, en metros.
 */
import { AZUL, CAL, type Color, FIESTA, hex, LUZ, type Malla, mezcla, NEGRO, NIEVE, PASTO, PIEDRA, ROCA, TEJA, type V } from '../autobus/formas';
import { AGUA, ARENISCA, cuatroAguas, cupula, DORADO, GRANITO, LADRILLO, palmera, PIZARRA, torre } from '../autobus/piezas';
import { SITIOS } from '../autobus/sitios';

export type Dibujo = (m: Malla, noche: boolean) => void;

const BLANCO = hex('#f6f7f5');
const VIDRIO = hex('#5d7f95');
const VIDRIO2 = hex('#7fa3b8');
const ACERO = hex('#aab4ba');
const PIEDRA_CLARA = hex('#e6dcc4');
const COBRE = hex('#7fc0a4');
const BOSQUE = [hex('#3f7a42'), hex('#4c8a48'), hex('#376c3c')];

/** Barra de sección cuadrada entre dos puntos, más ancha por un lado que por otro. */
export function barra(m: Malla, a: V, wa: number, b: V, wb: number, c: Color, luz?: number): void {
  const recta = Math.abs(b[1] - a[1]) >= Math.max(Math.abs(b[0] - a[0]), Math.abs(b[2] - a[2])) * 0.35;
  // De pie, la sección va plana; tumbada, de canto.
  const p = (o: V, w: number, i: number): V => {
    const [u, v] = [[-1, 1], [1, 1], [1, -1], [-1, -1]][i];
    if (recta) return [o[0] + u * w, o[1], o[2] + v * w];
    return Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]) ? [o[0], o[1] + v * w, o[2] - u * w] : [o[0] + u * w, o[1] - v * w, o[2]];
  };
  const vuelta = recta ? b[1] > a[1] : Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]) ? b[0] > a[0] : b[2] > a[2];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    if (vuelta) m.cuad(p(a, wa, i), p(a, wa, j), p(b, wb, j), p(b, wb, i), c, luz);
    else m.cuad(p(a, wa, j), p(a, wa, i), p(b, wb, i), p(b, wb, j), c, luz);
  }
}
/** Rayas de ventanas de arriba abajo en las tres caras que se ven. */
function rayas(m: Malla, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, n: number, c: Color, parte = 0.42): void {
  for (let k = 0; k < n; k++) {
    const f = (t: number, a: number, b: number) => a + ((k + 0.5 + t * parte) / n) * (b - a);
    const [xa, xb, za, zb] = [f(-0.5, x0, x1), f(0.5, x0, x1), f(-0.5, z0, z1), f(0.5, z0, z1)];
    m.cuad([xa, y0, z1 + 0.25], [xb, y0, z1 + 0.25], [xb, y1, z1 + 0.25], [xa, y1, z1 + 0.25], c, 1);
    m.cuad([x1 + 0.25, y0, zb], [x1 + 0.25, y0, za], [x1 + 0.25, y1, za], [x1 + 0.25, y1, zb], c, 0.9);
    m.cuad([x0 - 0.25, y0, za], [x0 - 0.25, y0, zb], [x0 - 0.25, y1, zb], [x0 - 0.25, y1, za], c, 1.05);
  }
}
/** Cuerpo de edificio con sus rayas de ventanas. */
function cuerpo(m: Malla, x: number, z: number, a: number, b: number, y0: number, y1: number, c: Color, n: number, v: Color): void {
  m.caja(x - a, x + a, y0, y1, z - b, z + b, c);
  if (n) rayas(m, x - a, x + a, y0 + 3, y1 - 3, z - b, z + b, n, v);
}
/** Anillos de ventanas alrededor de una torre redonda. */
function anillos(m: Malla, x: number, z: number, r: (y: number) => number, ys: readonly number[], alto: number, c: Color, n: number): void {
  for (const y of ys) torre(m, x, z, r(y) + 0.3, r(y + alto) + 0.3, y, y + alto, c, n);
}
/** Lo ya dibujado por el autobús, agrandado y centrado. */
const prestado = (que: keyof typeof SITIOS, lado: number, cx: number, cz: number, g: number): Dibujo => (m, noche) => {
  const antes = m.marco;
  m.marco = ([x, y, z]) => {
    const p: V = [(x - cx) * g, Math.max(-2, y) * g, (z - cz) * g];
    return antes ? antes(p) : p;
  };
  (SITIOS[que] as (m: Malla, l: number, n: boolean) => void)(m, lado, noche);
  m.marco = antes;
};
/** Puente recto a lo largo de x, con arcos o pilares. */
function puenteLlano(m: Malla, largo: number, alto: number, ancho: number, pilares: number, c: Color): void {
  m.caja(-largo / 2, largo / 2, alto - 2.4, alto, -ancho / 2, ancho / 2, c);
  for (let k = 0; k <= pilares; k++) {
    const x = -largo / 2 + (k / pilares) * largo;
    m.caja(x - 3, x + 3, -6, alto - 2, -ancho / 2 + 1, ancho / 2 - 1, mezcla(c, PIEDRA, 0.4));
  }
  m.cuad([-largo / 2, alto + 0.1, ancho * 0.32], [largo / 2, alto + 0.1, ancho * 0.32], [largo / 2, alto + 0.1, -ancho * 0.32], [-largo / 2, alto + 0.1, -ancho * 0.32], hex('#6b6a6e'), 1);
}
/** Cable colgado entre dos puntos altos, con sus péndolas. */
function catenaria(m: Malla, x0: number, x1: number, y: number, baja: number, z: number, tablero: number, n: number, c: Color, w = 0.7): void {
  const h = (t: number) => y - baja * (1 - (2 * t - 1) ** 2);
  for (let k = 0; k < n; k++) {
    const [a, b] = [k / n, (k + 1) / n];
    barra(m, [x0 + (x1 - x0) * a, h(a), z], w, [x0 + (x1 - x0) * b, h(b), z], w, c);
    if (k) barra(m, [x0 + (x1 - x0) * a, tablero, z], w * 0.35, [x0 + (x1 - x0) * a, h(a), z], w * 0.35, c);
  }
}
const suelo = (m: Malla, x0: number, x1: number, z0: number, z1: number, c: Color, y = 0.5) => m.cuad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c, 1);
const arbol = (m: Malla, x: number, z: number, g = 1, k = 0) => {
  torre(m, x, z, 5 * g, 6.4 * g, 2.5 * g, 7 * g, BOSQUE[k % 3], 5);
  torre(m, x, z, 6.4 * g, 0.4, 7 * g, 14 * g, BOSQUE[k % 3], 5);
};

export const MONUMENTOS = {
  // ---------- París ----------
  eiffel(m, noche) {
    const c = noche ? hex('#ffd27a') : hex('#94704c');
    const o = noche ? hex('#e0a040') : hex('#6f5338');
    suelo(m, -46, 46, -190, 260, PASTO[0]);
    suelo(m, -9, 9, -190, 260, hex('#d8caa6'), 0.8);
    const N: [number, number, number][] = [[0, 56, 13], [28, 42, 10.5], [57, 31, 8.5], [86, 22.5, 7], [116, 16, 5.6]];
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
      for (let k = 0; k < 4; k++) {
        const [[y0, d0, w0], [y1, d1, w1]] = [N[k], N[k + 1]];
        barra(m, [sx * d0, y0, sz * d0], w0, [sx * d1, y1, sz * d1], w1, k % 2 ? c : mezcla(c, o, 0.25));
        // La celosía: aspas oscuras por la cara que se ve.
        const z = sz * d0 + w0 + 0.3;
        const z2 = sz * d1 + w1 + 0.3;
        for (const l of [-1, 1]) {
          const [xa, xb] = [sx * d0 - l * w0, sx * d1 + l * w1];
          m.cuad([Math.min(xa, xa + 2.4), y0, z], [Math.max(xa, xa + 2.4), y0, z], [Math.max(xb, xb + 2), y1, z2], [Math.min(xb, xb + 2), y1, z2], o, 1);
        }
      }
    // Los arcos de abajo.
    for (const z of [58, -58])
      for (let k = 0; k < 8; k++) {
        const p = (j: number): readonly [number, number] => [-Math.cos((j / 8) * Math.PI) * 44, 10 + Math.sin((j / 8) * Math.PI) * 36];
        const [[ax, ay], [bx, by]] = [p(k), p(k + 1)];
        const [f, g] = [z * 0.86, z * 0.86];
        m.cuad([ax, ay, f], [bx, by, f], [bx, by + 5, g], [ax, ay + 5, g], c, 0.9);
        m.cuad([bx, by, f - 1], [ax, ay, f - 1], [ax, ay + 5, g - 1], [bx, by + 5, g - 1], o, 0.9);
      }
    m.caja(-41, 41, 55, 61, -41, 41, c);
    m.caja(-42, 42, 61, 63, -42, 42, o);
    m.caja(-23, 23, 113, 119, -23, 23, c);
    const T: [number, number][] = [[119, 13.5], [150, 9.6], [190, 6.6], [235, 4.5], [276, 3.4]];
    for (let k = 0; k < 4; k++) {
      const [[y0, a], [y1, b]] = [T[k], T[k + 1]];
      torre(m, 0, 0, a * 1.41, b * 1.41, y0, y1, k % 2 ? c : mezcla(c, o, 0.2), 4, Math.PI / 4);
      m.cuad([-a * 0.32, y0, a + 0.4], [a * 0.32, y0, a + 0.4], [b * 0.32, y1, b + 0.4], [-b * 0.32, y1, b + 0.4], o, 1);
    }
    m.caja(-7, 7, 274, 281, -7, 7, c);
    cupula(m, 0, 281, 0, 5, 7, 5, c, 6, 2);
    torre(m, 0, 0, 1.1, 0.3, 286, 316, o, 4);
  },
  arcotriunfo(m) {
    const c = PIEDRA_CLARA;
    torre(m, 0, 0, 78, 78, 0, 0.6, hex('#8d8a88'), 20);
    torre(m, 0, 0, 40, 40, 0.6, 1.2, c, 16);
    for (const l of [-1, 1]) m.caja(l * 15 - 8.5, l * 15 + 8.5, 0, 32, -12, 12, c);
    m.caja(-23.5, 23.5, 32, 42, -12, 12, c);
    m.caja(-25, 25, 42, 44, -13.4, 13.4, CAL);
    m.caja(-22.5, 22.5, 44, 51, -11.5, 11.5, c);
    for (let k = 0; k < 6; k++) {
      const p = (j: number): readonly [number, number] => [-Math.cos((j / 6) * Math.PI) * 6.6, 25 + Math.sin((j / 6) * Math.PI) * 6.6];
      const [[ax, ay], [bx, by]] = [p(k), p(k + 1)];
      m.cuad([ax, ay, 12], [bx, by, 12], [bx, 32, 12], [ax, 32, 12], c);
    }
    for (const l of [-1, 1]) {
      m.caja(l * 15 - 5, l * 15 + 5, 8, 21, 12, 13.6, CAL);
      m.caja(l * 15 - 6, l * 15 + 6, 34, 40, 12, 12.6, mezcla(c, PIEDRA, 0.4));
    }
    // Las avenidas, en estrella, con sus árboles.
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 + 0.26;
      for (const r of [96, 116, 136]) arbol(m, Math.cos(a) * r, Math.sin(a) * r, 0.8, k);
    }
  },
  notredame(m) {
    const c = mezcla(PIEDRA_CLARA, PIEDRA, 0.25);
    m.caja(-20, 20, 0, 34, -96, 0, c);
    cuatroAguas(m, -20, 20, 34, -96, 2, 13, PIZARRA);
    m.caja(-34, 34, 0, 32, -62, -46, c);
    cuatroAguas(m, -34, 34, 32, -63, -45, 11, PIZARRA);
    for (const l of [-1, 1]) {
      m.caja(l * 15 - 7.5, l * 15 + 7.5, 0, 69, 0, 15, c);
      for (const k of [-3, 3]) m.cuad([l * 15 + k - 1.6, 44, 15.2], [l * 15 + k + 1.6, 44, 15.2], [l * 15 + k + 1.6, 63, 15.2], [l * 15 + k - 1.6, 63, 15.2], NEGRO, 1);
      for (let z = -84; z < -6; z += 13) barra(m, [l * 33, 0, z], 1.6, [l * 20, 30, z], 1, c);
    }
    m.caja(-8, 8, 0, 46, 0, 14, c);
    torre(m, 0, 14.4, 6.6, 6.6, 26, 26.1, NEGRO, 12);
    for (let k = 0; k < 10; k++) {
      const [a, b] = [(k / 10) * 6.283, ((k + 1) / 10) * 6.283];
      m.tri([0, 32, 14.5], [Math.cos(a) * 6, 32 + Math.sin(a) * 6, 14.5], [Math.cos(b) * 6, 32 + Math.sin(b) * 6, 14.5], k % 2 ? hex('#4a6fae') : hex('#a83a5a'), 1);
    }
    for (const k of [-14, 0, 14]) m.cuad([k - 3, 0, 15.3], [k + 3, 0, 15.3], [k + 3, 12, 15.3], [k - 3, 12, 15.3], NEGRO, 1);
    torre(m, 0, -54, 2.6, 0.2, 44, 96, PIZARRA, 6);
  },
  sacrecoeur(m) {
    // La colina de Montmartre, con sus escaleras.
    torre(m, 0, 0, 170, 120, -8, 22, PASTO[1], 14);
    torre(m, 0, 0, 120, 74, 22, 46, PASTO[0], 14);
    for (let k = 0; k < 8; k++) suelo(m, -9, 9, 140 - (k + 1) * 12, 140 - k * 12, k % 2 ? CAL : PIEDRA_CLARA, 10 + k * 5);
    const y = 46;
    m.caja(-24, 24, y, y + 26, -40, 26, BLANCO);
    m.caja(-14, 14, y, y + 18, 26, 34, BLANCO);
    for (const k of [-8, 0, 8]) m.cuad([k - 2.6, y, 34.2], [k + 2.6, y, 34.2], [k + 2.6, y + 12, 34.2], [k - 2.6, y + 12, 34.2], NEGRO, 1);
    torre(m, 0, -6, 13, 12, y + 26, y + 46, BLANCO, 10);
    cupula(m, 0, y + 46, -6, 13, 27, 13, [BLANCO, CAL], 10, 4);
    torre(m, 0, -6, 2.6, 2, y + 71, y + 80, BLANCO, 6);
    cupula(m, 0, y + 80, -6, 2.4, 6, 2.4, BLANCO, 6, 2);
    for (const [x, z] of [[-18, 16], [18, 16], [-18, -30], [18, -30]]) {
      torre(m, x, z, 6, 5.6, y + 26, y + 36, BLANCO, 8);
      cupula(m, x, y + 36, z, 6, 13, 6, [CAL, BLANCO], 8, 3);
    }
    m.caja(-5, 5, y, y + 74, -54, -44, BLANCO);
    cupula(m, 0, y + 74, -49, 5, 9, 5, BLANCO, 6, 2);
  },
  louvre(m, noche) {
    const c = PIEDRA_CLARA;
    suelo(m, -96, 96, -88, 120, hex('#d9cdb2'));
    for (const [x0, x1, z0, z1] of [[-118, -92, -110, 120], [92, 118, -110, 120], [-118, 118, -116, -90]]) {
      m.caja(x0, x1, 0, 24, z0, z1, c);
      cuatroAguas(m, x0 - 1, x1 + 1, 24, z0 - 1, z1 + 1, 9, PIZARRA);
    }
    for (const [x, z] of [[-105, 108], [105, 108], [0, -103], [-105, -103], [105, -103]]) {
      m.caja(x - 17, x + 17, 0, 32, z - 16, z + 16, c);
      cuatroAguas(m, x - 18, x + 18, 32, z - 17, z + 17, 16, PIZARRA);
    }
    for (let z = -80; z < 90; z += 14) for (const l of [-1, 1]) m.cuad(l > 0 ? [91.6, 5, z] : [-91.6, 5, z + 6], l > 0 ? [91.6, 5, z + 6] : [-91.6, 5, z], l > 0 ? [91.6, 18, z + 6] : [-91.6, 18, z], l > 0 ? [91.6, 18, z] : [-91.6, 18, z + 6], noche ? LUZ : VIDRIO, 1);
    const p = noche ? hex('#ffe79a') : hex('#a8d3e2');
    torre(m, 0, 10, 30, 0, 0.6, 26, p, 4, Math.PI / 4);
    for (const [x, z] of [[-40, 10], [40, 10]]) torre(m, x, z, 9, 0, 0.6, 7, p, 4, Math.PI / 4);
    for (const l of [-1, 1]) barra(m, [l * 21.2, 0.6, 31.2], 0.5, [0, 26, 10], 0.3, BLANCO);
  },

  // ---------- Londres ----------
  bigben(m, noche) {
    const c = hex('#cfa766');
    const v = hex('#8a6a3c');
    // El Parlamento, a lo largo del río.
    cuerpo(m, 0, -70, 18, 88, 0, 27, c, 14, v);
    for (let z = -150; z <= 10; z += 20) for (const l of [-1, 1]) torre(m, l * 18, z, 2.4, 0.2, 22, 40, c, 4);
    cuatroAguas(m, -17, 17, 27, -157, 17, 7, PIZARRA);
    m.caja(-13, 13, 0, 86, -170, -144, c);
    rayas(m, -13, 13, 8, 80, -170, -144, 3, v);
    for (const [x, z] of [[-13, -170], [13, -170], [-13, -144], [13, -144]]) torre(m, x, z, 3, 0.2, 80, 102, c, 6);
    // La torre del reloj.
    const [x, z] = [0, 34];
    m.caja(x - 8, x + 8, 0, 60, z - 8, z + 8, c);
    rayas(m, x - 8, x + 8, 4, 56, z - 8, z + 8, 3, v, 0.35);
    m.caja(x - 9.6, x + 9.6, 60, 79, z - 9.6, z + 9.6, mezcla(c, CAL, 0.2));
    const cara4 = (r: number, col: Color, d: number) => {
      for (let k = 0; k < 12; k++) {
        const [a, b] = [(k / 12) * 6.2832, ((k + 1) / 12) * 6.2832];
        const [ca, sa, cb, sb] = [Math.cos(a) * r, Math.sin(a) * r, Math.cos(b) * r, Math.sin(b) * r];
        m.tri([x, 69.5, z + d], [x + ca, 69.5 + sa, z + d], [x + cb, 69.5 + sb, z + d], col, 1);
        m.tri([x + d, 69.5, z], [x + d, 69.5 + sa, z - ca], [x + d, 69.5 + sb, z - cb], col, 1);
        m.tri([x - d, 69.5, z], [x - d, 69.5 + sa, z + ca], [x - d, 69.5 + sb, z + cb], col, 1);
      }
    };
    cara4(8, NEGRO, 9.8);
    cara4(7, noche ? LUZ : BLANCO, 10);
    m.cuad([x - 0.5, 69.5, z + 10.3], [x + 0.5, 69.5, z + 10.3], [x + 0.5, 75.6, z + 10.3], [x - 0.5, 75.6, z + 10.3], NEGRO, 1);
    m.cuad([x, 69, z + 10.3], [x + 4.4, 69, z + 10.3], [x + 4.4, 70, z + 10.3], [x, 70, z + 10.3], NEGRO, 1);
    torre(m, x, z, 13, 8, 79, 88, PIZARRA, 4, Math.PI / 4);
    m.caja(x - 5, x + 5, 88, 93, z - 5, z + 5, DORADO);
    torre(m, x, z, 7.6, 0, 93, 112, PIZARRA, 4, Math.PI / 4);
  },
  noria(m, noche) {
    const c = noche ? hex('#b9a4ff') : BLANCO;
    const [R, y] = [62, 70];
    const N = 24;
    const p = (k: number, r: number, z: number): V => [Math.cos((k / N) * 6.2832) * r, y + Math.sin((k / N) * 6.2832) * r, z];
    for (let k = 0; k < N; k++) {
      m.cuad(p(k, R, 2), p(k, R + 2.4, 2), p(k + 1, R + 2.4, 2), p(k + 1, R, 2), c, 1);
      m.cuad(p(k, R + 2.4, -2), p(k, R, -2), p(k + 1, R, -2), p(k + 1, R + 2.4, -2), c, 0.8);
      m.cuad(p(k, R + 2.4, 2), p(k, R + 2.4, -2), p(k + 1, R + 2.4, -2), p(k + 1, R + 2.4, 2), c);
      m.cuad(p(k, R, -2), p(k, R, 2), p(k + 1, R, 2), p(k + 1, R, -2), c);
      if (k % 2) continue;
      const [q, w] = [p(k, R, 0), 0.35];
      const [cs, sn] = [Math.cos((k / N) * 6.2832), Math.sin((k / N) * 6.2832)];
      m.cuad([sn * w, y - cs * w, 0.2], [q[0] + sn * w, q[1] - cs * w, 0.2], [q[0] - sn * w, q[1] + cs * w, 0.2], [-sn * w, y + cs * w, 0.2], ACERO, 1);
      const e = p(k, R + 6, 0);
      torre(m, e[0], e[2], 3, 3, e[1] - 2, e[1] + 2, noche ? LUZ : VIDRIO2, 6);
    }
    torre(m, 0, 0, 4, 4, y - 4, y + 4, ACERO, 8);
    for (const l of [-1, 1]) barra(m, [l * 30, 0, -34], 2.4, [0, y, -2], 1.6, BLANCO);
  },
  towerbridge(m) {
    const c = hex('#d8cba8');
    puenteLlano(m, 300, 14, 20, 1, hex('#6fa6c9'));
    for (const l of [-1, 1]) {
      const x = l * 42;
      m.caja(x - 16, x + 16, -8, 12, -18, 18, PIEDRA);
      cuerpo(m, x, 0, 10, 11, 12, 62, c, 3, PIZARRA);
      for (const [a, b] of [[-10, -11], [10, -11], [-10, 11], [10, 11]]) {
        torre(m, x + a, b, 2.6, 2.6, 12, 66, c, 6);
        torre(m, x + a, b, 2.8, 0, 66, 77, PIZARRA, 6);
      }
      cuatroAguas(m, x - 10, x + 10, 62, -11, 11, 18, PIZARRA);
      // Los tirantes azules de los lados.
      for (const z of [-9, 9]) {
        barra(m, [x + l * 10, 48, z], 1.2, [l * 104, 16, z], 1.2, hex('#4f8fc0'));
        barra(m, [l * 104, 16, z], 1.2, [l * 134, 32, z], 1.2, hex('#4f8fc0'));
      }
      m.caja(l * 138 - 6, l * 138 + 6, 0, 36, -10, 10, c);
      cuatroAguas(m, l * 138 - 6, l * 138 + 6, 36, -10, 10, 9, PIZARRA);
    }
    for (const z of [-6, 6]) m.caja(-32, 32, 46, 51, z - 2, z + 2, hex('#4f8fc0'));
  },
  sanpablo(m) {
    const c = PIEDRA_CLARA;
    m.caja(-20, 20, 0, 32, -84, 56, c);
    m.caja(-42, 42, 0, 32, -28, 6, c);
    cuatroAguas(m, -19, 19, 32, -84, 56, 6, PIZARRA);
    for (const l of [-1, 1]) {
      m.caja(l * 21 - 7, l * 21 + 7, 0, 46, 48, 62, c);
      torre(m, l * 21, 55, 6, 5, 46, 60, c, 8);
      cupula(m, l * 21, 60, 55, 5, 9, 5, PIZARRA, 8, 2);
    }
    for (let k = -14; k <= 14; k += 5.6) torre(m, k, 60, 1.4, 1.4, 0, 22, BLANCO, 6);
    m.tri([-17, 32, 57], [17, 32, 57], [0, 41, 57], c);
    torre(m, 0, -11, 20, 19, 32, 50, c, 14);
    torre(m, 0, -11, 17, 16, 50, 66, c, 14);
    cupula(m, 0, 66, -11, 17, 24, 17, [hex('#8fa0a6'), hex('#9fb0b4')], 14, 4);
    torre(m, 0, -11, 3, 2.4, 89, 101, c, 8);
    torre(m, 0, -11, 2, 0, 101, 111, DORADO, 6);
  },
  pepinillo(m, noche) {
    // El Gherkin, el Shard y sus vecinos de la City.
    const P: [number, number][] = [[0, 24], [30, 27], [70, 28], [110, 25], [140, 18], [160, 10], [178, 0.4]];
    for (let k = 0; k < 6; k++) torre(m, 0, 0, P[k][1], P[k + 1][1], P[k][0], P[k + 1][0], k % 2 ? VIDRIO : hex('#4a6f86'), 12, k * 0.26);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * 6.2832;
      for (let j = 0; j < 4; j++) barra(m, [Math.cos(a + j * 0.3) * (P[j][1] + 0.5), P[j][0], Math.sin(a + j * 0.3) * (P[j][1] + 0.5)], 0.8, [Math.cos(a + (j + 1) * 0.3) * (P[j + 1][1] + 0.5), P[j + 1][0], Math.sin(a + (j + 1) * 0.3) * (P[j + 1][1] + 0.5)], 0.8, noche ? LUZ : BLANCO, 1);
    }
    cuerpo(m, 70, -30, 18, 20, 0, 190, hex('#7f98a6'), 5, noche ? LUZ : VIDRIO);
    m.cuad([52, 190, -10], [88, 190, -10], [88, 226, -50], [52, 190, -50], VIDRIO2);
    m.tri([88, 190, -10], [88, 190, -50], [88, 226, -50], VIDRIO);
    cuerpo(m, -66, -24, 20, 18, 0, 128, hex('#6f8794'), 5, noche ? LUZ : VIDRIO);
  },
  shard(m, noche) {
    torre(m, 0, 0, 34, 3, 0, 296, VIDRIO2, 4, Math.PI / 4);
    for (const l of [-1, 1]) barra(m, [l * 23, 0, 23], 1.3, [l * 1.4, 306, 1.4], 0.5, BLANCO);
    for (let y = 20; y < 280; y += 26) {
      const r = (34 - (31 * y) / 296) * 0.707;
      m.cuad([-r, y, r + 0.4], [r, y, r + 0.4], [r * 0.97, y + 3, r + 0.3], [-r * 0.97, y + 3, r + 0.3], noche ? LUZ : hex('#4f6f84'), 1);
    }
  },

  // ---------- Roma ----------
  coliseo(m) {
    const c = hex('#dcb98a');
    const [N, RX, RZ] = [28, 88, 72];
    const p = (k: number, f: number, y: number): V => [Math.cos((k / N) * 6.2832) * RX * f, y, -Math.sin((k / N) * 6.2832) * RZ * f];
    // La mitad de atrás conserva el piso alto; la de delante está rota.
    for (let k = 0; k < N; k++) {
      const alto = k > 2 && k < 17 ? 50 : k === 2 || k === 17 ? 42 : 34;
      m.cuad(p(k, 1, 0), p(k + 1, 1, 0), p(k + 1, 1, alto), p(k, 1, alto), c);
      m.cuad(p(k + 1, 0.9, 0), p(k, 0.9, 0), p(k, 0.9, alto), p(k + 1, 0.9, alto), mezcla(c, LADRILLO, 0.25));
      m.cuad(p(k, 1, alto), p(k + 1, 1, alto), p(k + 1, 0.9, alto), p(k, 0.9, alto), CAL);
      for (const y of [4, 15.5, 27]) m.cuad(p(k + 0.24, 1.008, y), p(k + 0.76, 1.008, y), p(k + 0.76, 1.008, y + 7.6), p(k + 0.24, 1.008, y + 7.6), hex('#5a4030'), 1);
      if (alto > 45) m.cuad(p(k + 0.38, 1.008, 40), p(k + 0.62, 1.008, 40), p(k + 0.62, 1.008, 44), p(k + 0.38, 1.008, 44), hex('#5a4030'), 1);
      m.cuad(p(k, 0.9, 27), p(k + 1, 0.9, 27), p(k + 1, 0.5, 6), p(k, 0.5, 6), k % 2 ? hex('#c9a071') : hex('#bd9264'));
      m.tri([0, 5, 0], p(k, 0.5, 6), p(k + 1, 0.5, 6), k % 3 ? hex('#c79a68') : hex('#8a6242'), 1);
    }
  },
  sanpedro(m) {
    const c = PIEDRA_CLARA;
    m.caja(-32, 32, 0, 42, -130, 20, c);
    m.caja(-62, 62, 0, 42, -86, -46, c);
    m.caja(-46, 46, 0, 46, 14, 30, mezcla(c, CAL, 0.4));
    rayas(m, -46, 46, 4, 36, 14, 30, 8, hex('#a08f70'), 0.3);
    m.tri([-15, 46, 30.4], [15, 46, 30.4], [0, 54, 30.4], CAL);
    torre(m, 0, -66, 26, 25, 42, 66, c, 16);
    for (let k = 0; k < 16; k++) torre(m, Math.cos((k / 16) * 6.283) * 26, -66 + Math.sin((k / 16) * 6.283) * 26, 1.4, 1.4, 44, 64, BLANCO, 4);
    cupula(m, 0, 66, -66, 25, 36, 25, [hex('#9fb4bd'), hex('#b3c5cb')], 16, 5);
    torre(m, 0, -66, 4.6, 4, 101, 114, c, 8);
    torre(m, 0, -66, 3.4, 0, 114, 126, DORADO, 6);
    // La plaza, con los dos brazos de columnas y el obelisco.
    suelo(m, -74, 74, 34, 196, hex('#cfc4ae'));
    for (let k = 0; k < 11; k++)
      for (const l of [-1, 1]) {
        const p = (j: number, r: number): readonly [number, number] => [l * (44 + Math.cos(-1.35 + (j / 11) * 2.7) * r), 118 - Math.sin(-1.35 + (j / 11) * 2.7) * r * 1.25];
        const [[ax, az], [bx, bz]] = [p(k + 0.5, 48), p(k + 1.5, 48)];
        barra(m, [ax, 0, az], 4.6, [ax, 17, az], 4.6, c);
        barra(m, [ax, 17, az], 5.4, [bx, 17.2, bz], 5.4, CAL);
      }
    torre(m, 0, 118, 2.4, 1.3, 0, 38, hex('#c98f72'), 4);
  },
  vittoriano(m) {
    const c = BLANCO;
    for (let k = 0; k < 5; k++) m.caja(-64 + k * 5, 64 - k * 5, k * 7, k * 7 + 7, -36, 40 - k * 13, k % 2 ? CAL : c);
    for (let k = -46; k <= 46; k += 7.6) torre(m, k, -14, 2, 1.8, 35, 58, c, 6);
    m.caja(-52, 52, 58, 66, -34, -10, c);
    m.caja(-50, 50, 35, 58, -34, -22, hex('#cfc8ba'));
    for (const l of [-1, 1]) {
      m.caja(l * 52 - 9, l * 52 + 9, 35, 72, -36, -8, c);
      m.caja(l * 52 - 6, l * 52 + 6, 72, 80, -28, -14, hex('#4a4f45'));
    }
    m.caja(-4, 4, 35, 44, 4, 14, c);
    m.caja(-2, 2, 44, 53, 6, 13, hex('#5a6050'));
    for (const l of [-1, 1]) for (let k = 0; k < 3; k++) m.cuad([l * 70, 20 - k * 2.4, 34], [l * 70 + 9, 20 - k * 2.4, 34], [l * 70 + 9, 22.4 - k * 2.4, 34], [l * 70, 22.4 - k * 2.4, 34], [hex('#3f9a56'), BLANCO, hex('#d0393a')][k], 1);
  },
  santangelo(m) {
    m.caja(-46, 46, 0, 12, -46, 46, hex('#b98d62'));
    torre(m, 0, 0, 33, 32, 12, 38, hex('#c79c70'), 18);
    torre(m, 0, 0, 34, 34, 38, 41, hex('#d8b48a'), 18);
    m.caja(-12, 12, 41, 56, -10, 10, hex('#c98c62'));
    torre(m, 0, 0, 2, 1, 56, 66, COBRE, 5);
    // El puente de los ángeles.
    for (let k = 0; k < 6; k++) m.caja(-6, 6, 3, 9, 46 + k * 24, 70 + k * 24, CAL);
    for (let k = 0; k < 6; k++) for (const l of [-1, 1]) torre(m, l * 7, 58 + k * 24, 1.4, 0.8, 9, 17, BLANCO, 5);
  },

  // ---------- El Cairo ----------
  piramides(m) {
    const c = hex('#dcb469');
    const una = (x: number, z: number, r: number, alto: number, punta = false) => {
      for (let k = 0; k < 9; k++) {
        const [a, b] = [1 - k / 9, 1 - (k + 0.82) / 9];
        torre(m, x, z, r * 1.414 * a, r * 1.414 * b, (alto * k) / 9, (alto * (k + 1)) / 9, punta && k > 6 ? CAL : k % 2 ? c : hex('#d2a85c'), 4, Math.PI / 4);
      }
    };
    una(0, 0, 115, 142);
    una(-190, -170, 108, 138, true);
    una(-330, -300, 54, 64);
    for (let k = 0; k < 3; k++) una(-400 + k * 44, -230, 15, 19);
  },
  esfinge(m) {
    const c = hex('#d6ad66');
    const o = hex('#b98d4c');
    m.caja(-9, 9, 0, 14, -44, 14, c);
    for (const l of [-1, 1]) m.caja(l * 9 - 3.6, l * 9 + 3.6, 0, 6, 8, 44, c);
    m.caja(-8, 8, 12, 24, 4, 18, c);
    // La cabeza, con su tocado de rayas y sin nariz.
    m.caja(-5.6, 5.6, 20, 33, 8, 20, c);
    for (const l of [-1, 1]) m.cuad(l > 0 ? [5.6, 18, 19] : [-12, 16, 14], l > 0 ? [12, 16, 14] : [-5.6, 18, 19], l > 0 ? [5.6, 34, 17] : [-5.6, 34, 17], l > 0 ? [5.6, 34, 17] : [-5.6, 34, 17], o);
    m.caja(-6.6, 6.6, 33, 35.5, 5, 20, o);
    for (const l of [-1, 1]) m.cuad([l * 2.7 - 1.3, 27.5, 20.3], [l * 2.7 + 1.3, 27.5, 20.3], [l * 2.7 + 1.3, 29, 20.3], [l * 2.7 - 1.3, 29, 20.3], NEGRO, 1);
    m.cuad([-2.4, 22.6, 20.3], [2.4, 22.6, 20.3], [2.4, 23.6, 20.3], [-2.4, 23.6, 20.3], o, 0.8);
  },
  ciudadela(m) {
    const c = hex('#d9c193');
    torre(m, 0, 0, 150, 120, -6, 26, hex('#c9a469'), 12);
    for (let k = 0; k < 12; k++) torre(m, Math.cos((k / 12) * 6.283) * 116, Math.sin((k / 12) * 6.283) * 116, 9, 9, 22, 42, c, 8);
    torre(m, 0, 0, 112, 112, 24, 36, c, 12);
    m.caja(-30, 30, 30, 58, -30, 30, mezcla(c, CAL, 0.4));
    for (const [x, z] of [[-24, 24], [24, 24], [-24, -24], [24, -24]]) cupula(m, x, 58, z, 9, 9, 9, PIEDRA, 8, 2);
    torre(m, 0, 0, 17, 17, 58, 66, CAL, 12);
    cupula(m, 0, 66, 0, 17, 17, 17, [hex('#b9b7b0'), hex('#c9c7c0')], 12, 3);
    for (const l of [-1, 1]) {
      torre(m, l * 34, 26, 3, 2.6, 30, 104, CAL, 8);
      for (const y of [74, 94]) torre(m, l * 34, 26, 4.4, 4.4, y, y + 2.4, CAL, 8);
      torre(m, l * 34, 26, 2.8, 0, 104, 124, PIZARRA, 8);
    }
  },
  torrecairo(m, noche) {
    torre(m, 0, 0, 17, 9, 0, 40, CAL, 12);
    torre(m, 0, 0, 9, 8, 40, 150, hex('#e6d3ae'), 12);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 6.283;
      for (let j = 0; j < 4; j++) barra(m, [Math.cos(a + (j % 2) * 0.4) * 9.4, 40 + j * 27, Math.sin(a + (j % 2) * 0.4) * 9.4], 0.8, [Math.cos(a + ((j + 1) % 2) * 0.4) * 8.9, 67 + j * 27, Math.sin(a + ((j + 1) % 2) * 0.4) * 8.9], 0.8, noche ? hex('#c58cff') : hex('#b98f58'), 1);
    }
    torre(m, 0, 0, 8, 15, 150, 164, CAL, 12);
    torre(m, 0, 0, 12, 10, 164, 172, noche ? LUZ : VIDRIO, 12);
    torre(m, 0, 0, 1.2, 0.3, 172, 200, NEGRO, 4);
  },

  // ---------- Nueva York ----------
  libertad(m) {
    // La isla, el zócalo de estrella y la estatua.
    torre(m, 0, 0, 120, 112, -8, 5, BOSQUE[1], 12);
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * 6.283;
      const [b0, b1] = [a - 0.285, a + 0.285];
      m.tri([Math.cos(a) * 62, 14, Math.sin(a) * 62], [Math.cos(b0) * 44, 14, Math.sin(b0) * 44], [Math.cos(b1) * 44, 14, Math.sin(b1) * 44], PIEDRA_CLARA);
      m.cuad([Math.cos(b1) * 44, 4, Math.sin(b1) * 44], [Math.cos(a) * 62, 4, Math.sin(a) * 62], [Math.cos(a) * 62, 14, Math.sin(a) * 62], [Math.cos(b1) * 44, 14, Math.sin(b1) * 44], GRANITO);
      m.cuad([Math.cos(a) * 62, 4, Math.sin(a) * 62], [Math.cos(b0) * 44, 4, Math.sin(b0) * 44], [Math.cos(b0) * 44, 14, Math.sin(b0) * 44], [Math.cos(a) * 62, 14, Math.sin(a) * 62], GRANITO);
    }
    torre(m, 0, 0, 45, 45, 13.8, 14.1, PIEDRA_CLARA, 12);
    torre(m, 0, 0, 24, 17, 14, 52, GRANITO, 4, Math.PI / 4);
    m.caja(-14, 14, 52, 56, -14, 14, PIEDRA_CLARA);
    const o = hex('#66a88e');
    torre(m, 0, 0, 13, 11, 56, 78, COBRE, 9);
    torre(m, 0, 0, 11, 8.6, 78, 96, COBRE, 9);
    for (let k = -8; k <= 8; k += 4) m.cuad([k - 0.7, 57, 13], [k + 0.7, 57, 13], [k * 0.75 + 0.5, 94, 9], [k * 0.75 - 0.5, 94, 9], o, 1);
    torre(m, 0, 0, 8.6, 3, 96, 103, COBRE, 9);
    torre(m, 0, 0, 3.4, 4, 102, 108, COBRE, 8);
    cupula(m, 0, 107, 0, 4.2, 6, 4.2, COBRE, 8, 2);
    for (let k = 0; k < 7; k++) {
      const a = -0.3 + (k / 6) * 3.74;
      barra(m, [Math.cos(a) * 4, 110, 0], 0.7, [Math.cos(a) * 11.5, 110 + Math.sin(a) * 9, 0], 0.15, COBRE);
    }
    // El brazo con la antorcha y la tabla.
    barra(m, [-8, 97, 0], 3, [-13, 118, 2], 2, COBRE);
    torre(m, -13, 2, 1.8, 3.6, 118, 124, COBRE, 8);
    torre(m, -13, 2, 3, 0, 124, 133, DORADO, 6);
    barra(m, [8, 97, 1], 3, [11, 84, 7], 2.4, COBRE);
    m.caja(9, 12, 80, 96, 5, 14, o);
  },
  empire(m, noche) {
    const c = hex('#cbbfa8');
    const v = noche ? LUZ : hex('#7a7468');
    cuerpo(m, 0, 0, 62, 30, 0, 26, c, 10, v);
    cuerpo(m, 0, 0, 44, 26, 26, 86, c, 9, v);
    cuerpo(m, 0, 0, 30, 22, 86, 250, c, 7, v);
    cuerpo(m, 0, 0, 23, 17, 250, 300, c, 5, v);
    cuerpo(m, 0, 0, 14, 11, 300, 318, c, 0, v);
    torre(m, 0, 0, 7, 5.6, 318, 352, noche ? hex('#ff6a55') : ACERO, 8);
    torre(m, 0, 0, 5.6, 1, 352, 362, ACERO, 8);
    torre(m, 0, 0, 1.2, 0.2, 362, 404, ACERO, 4);
  },
  chrysler(m, noche) {
    const c = hex('#d3cec4');
    const v = noche ? LUZ : hex('#6d6a68');
    cuerpo(m, 0, 0, 30, 30, 0, 70, c, 6, v);
    cuerpo(m, 0, 0, 19, 19, 70, 214, c, 5, v);
    // Los arcos de acero, cada vez más pequeños, y la aguja.
    const P: [number, number][] = [[214, 18], [232, 15.5], [246, 12], [258, 8.6], [268, 5.4], [278, 2.8]];
    for (let k = 0; k < 5; k++) {
      const [[y0, a], [y1, b]] = [P[k], P[k + 1]];
      torre(m, 0, 0, a * 1.414, b * 1.414, y0, y1, k % 2 ? hex('#cfd8dc') : hex('#e4eaec'), 4, Math.PI / 4);
      for (const l of [-0.45, 0, 0.45]) m.tri([a * (l - 0.16), y0 + 2, a * 0.99 + 0.3], [a * (l + 0.16), y0 + 2, a * 0.99 + 0.3], [a * l, y1 - 2, b + 0.4], noche ? LUZ : PIZARRA, 1);
    }
    torre(m, 0, 0, 3, 0.2, 278, 320, hex('#dfe6e8'), 4);
  },
  brooklyn(m) {
    const c = hex('#b08a66');
    puenteLlano(m, 620, 34, 22, 1, ACERO);
    for (const x of [-170, 170]) {
      m.caja(x - 9, x + 9, -8, 36, -21, 21, c);
      for (const z of [-17, 0, 17]) m.caja(x - 8, x + 8, 36, 78, z - 4, z + 4, c);
      m.caja(x - 8.5, x + 8.5, 74, 88, -21, 21, c);
      for (const z of [-8.5, 8.5]) for (const l of [-1, 1]) m.tri([x + l * 8.6, 74, z + (l > 0 ? 5 : -5)], [x + l * 8.6, 74, z - (l > 0 ? 5 : -5)], [x + l * 8.6, 81, z], hex('#7a5c40'), 1);
    }
    for (const z of [-10, 10]) {
      catenaria(m, -170, 170, 86, 46, z, 34, 14, ACERO, 0.8);
      for (const l of [-1, 1]) {
        barra(m, [l * 170, 86, z], 0.8, [l * 310, 36, z], 0.8, ACERO);
        for (let k = 1; k < 6; k++) barra(m, [l * 170, 84, z], 0.3, [l * (170 + k * 20), 35, z], 0.3, ACERO);
      }
    }
  },
  flatiron(m, noche) {
    const c = hex('#d8c39c');
    const P: V[] = [[-4, 0, 34], [4, 0, 34], [26, 0, -34], [-26, 0, -34]];
    for (let k = 0; k < 4; k++) {
      const [a, b] = [P[k], P[(k + 1) % 4]];
      m.cuad(a, b, [b[0], 87, b[2]], [a[0], 87, a[2]], c);
      for (let y = 8; y < 80; y += 11) for (let j = 0; j < 5; j++) {
        if (k === 0) continue;
        const f = (t: number, h: number): V => [a[0] + (b[0] - a[0]) * t + (k === 1 ? 0.4 : k === 3 ? -0.4 : 0), h, a[2] + (b[2] - a[2]) * t - (k === 2 ? 0.4 : 0)];
        m.cuad(f((j + 0.25) / 5, y), f((j + 0.7) / 5, y), f((j + 0.7) / 5, y + 6), f((j + 0.25) / 5, y + 6), noche && (j + y) % 3 ? LUZ : hex('#6d5f4c'), 1);
      }
    }
    m.cuad([-5, 88, 36], [5, 88, 36], [28, 88, -36], [-28, 88, -36], CAL);
  },

  // ---------- Río ----------
  cristo(m, noche) {
    // El Corcovado, de selva y roca, y el Cristo con los brazos abiertos.
    torre(m, 0, 0, 250, 170, -10, 70, BOSQUE[2], 12);
    torre(m, 0, 0, 170, 82, 70, 160, BOSQUE[0], 11, 0.4);
    torre(m, 0, 0, 82, 24, 160, 236, mezcla(ROCA[0], BOSQUE[0], 0.4), 9);
    m.caja(-14, 14, 234, 240, -12, 12, CAL);
    const c = noche ? hex('#fffbe0') : hex('#efece2');
    m.caja(-6, 6, 240, 250, -6, 6, GRANITO);
    torre(m, 0, 0, 7, 5.6, 250, 276, c, 8);
    torre(m, 0, 0, 5.6, 5, 276, 288, c, 8);
    barra(m, [-31, 283, 0], 2, [0, 283, 0], 3.6, c);
    barra(m, [0, 283, 0], 3.6, [31, 283, 0], 2, c);
    // Las mangas cuelgan.
    for (const l of [-1, 1]) m.cuad([l * 25, 281, 1.4 * l], [l * 5, 281, 3 * l], [l * 5, 270, 2 * l], [l * 16, 277, 1.6 * l], c, 0.85);
    torre(m, 0, 0, 2.2, 3, 288, 292, c, 8);
    cupula(m, 0, 292, 0, 3.2, 5.4, 3.2, c, 8, 2);
  },
  panazucar(m) {
    const P: [number, number][] = [[-10, 92], [30, 90], [80, 80], [130, 64], [165, 44], [188, 20], [196, 3]];
    for (let k = 0; k < 6; k++) torre(m, 0, 0, P[k][1], P[k + 1][1], P[k][0], P[k + 1][0], k < 1 ? BOSQUE[0] : k % 2 ? ROCA[0] : hex('#968f8c'), 11, k * 0.2);
    torre(m, 0, 0, 40, 20, 170, 190.5, BOSQUE[1], 9);
    m.caja(-9, 9, 189, 200, -7, 7, BLANCO);
    // El morro de Urca y el teleférico.
    torre(m, 210, 60, 100, 78, -10, 50, BOSQUE[0], 11);
    torre(m, 210, 60, 78, 24, 50, 96, BOSQUE[1], 10);
    m.caja(200, 220, 94, 104, 52, 68, BLANCO);
    barra(m, [9, 197, 4], 0.6, [204, 104, 58], 0.6, NEGRO);
    m.caja(98, 112, 141, 150, 26, 36, FIESTA[1]);
    m.cuad([99, 144, 36.2], [111, 144, 36.2], [111, 148.6, 36.2], [99, 148.6, 36.2], VIDRIO, 1);
  },
  maracana(m) {
    torre(m, 0, 0, 118, 122, 0, 30, hex('#d7dde0'), 24);
    const N = 24;
    const p = (k: number, r: number, y: number): V => [Math.cos((k / N) * 6.283) * r, y, -Math.sin((k / N) * 6.283) * r];
    for (let k = 0; k < N; k++) {
      m.cuad(p(k, 122, 30.5), p(k + 1, 122, 30.5), p(k + 1, 74, 36), p(k, 74, 36), k % 2 ? BLANCO : hex('#e3e8ea'), 1);
      m.cuad(p(k, 74, 30.4), p(k + 1, 74, 30.4), p(k + 1, 52, 30.6), p(k, 52, 30.6), k % 3 ? FIESTA[1] : hex('#4a86c8'), 0.95);
    }
    suelo(m, -36, 36, -25, 25, hex('#4fa84f'), 30.9);
    suelo(m, -1, 1, -25, 25, BLANCO, 31.1);
  },

  // ---------- Dubái ----------
  burjkhalifa(m, noche) {
    const c = hex('#b9c9d2');
    const v = noche ? LUZ : hex('#7f97a5');
    // Tres alas que se van quedando a distintas alturas, girando alrededor.
    for (let k = 0; k < 9; k++) {
      const ala = k % 3;
      const a = (ala / 3) * 6.283 + 0.52;
      const [d, r, alto] = [30 - k * 3, 13 - k * 0.7, 96 + k * 34];
      torre(m, Math.cos(a) * d, Math.sin(a) * d, r, r * 0.96, 0, alto, k % 2 ? c : hex('#a9bcc7'), 8);
      anillos(m, Math.cos(a) * d, Math.sin(a) * d, () => r, [alto - 20, alto - 44], 4, v, 8);
    }
    torre(m, 0, 0, 15, 11, 0, 400, c, 9);
    anillos(m, 0, 0, (y) => 15 - y / 100, [300, 330, 360, 384], 4, v, 9);
    torre(m, 0, 0, 7, 4, 400, 470, hex('#cfdbe0'), 7);
    torre(m, 0, 0, 2.4, 0.2, 470, 560, ACERO, 5);
    torre(m, 0, 0, 120, 120, 0, 0.7, hex('#4fb3c9'), 18);
    torre(m, 0, 0, 62, 60, 0.7, 5, hex('#d9cfba'), 14);
  },
  burjalarab(m, noche) {
    // La vela, en su isla.
    torre(m, 0, 0, 80, 74, -8, 4, hex('#e2cfa0'), 14);
    const N = 10;
    const vela = (y: number) => 52 * Math.sqrt(Math.max(0, 1 - (y / 214) ** 1.7));
    for (let k = 0; k < N; k++) {
      const [y0, y1] = [4 + (k / N) * 200, 4 + ((k + 1) / N) * 200];
      const [a, b] = [vela(y0), vela(y1)];
      const col = k % 2 ? BLANCO : hex('#e4ebee');
      // La tela mira a quien llega; por detrás, los dos costados.
      m.cuad([-26, y0, 14], [-26 + a, y0, 24 - k], [-26 + b, y1, 23 - k], [-26, y1, 14], noche ? hex('#9fd8ff') : col, 1);
      m.cuad([-26 + a, y0, 24 - k], [-26, y0, -34], [-26, y1, -34], [-26 + b, y1, 23 - k], hex('#8fb2c2'));
      m.cuad([-26, y0, -34], [-26, y0, 14], [-26, y1, 14], [-26, y1, -34], VIDRIO2);
    }
    barra(m, [-28, 0, 14], 2.6, [-28, 236, -2], 1.2, BLANCO);
    barra(m, [30, 4, 25], 2, [-26, 206, 15], 1.2, BLANCO);
    torre(m, -28, -2, 0.9, 0.2, 236, 262, BLANCO, 4);
    torre(m, -44, 4, 12, 13, 176, 179, BLANCO, 12);
  },
  marco(m, noche) {
    const c = noche ? hex('#ffd874') : DORADO;
    for (const l of [-1, 1]) cuerpo(m, l * 42, 0, 7, 6, 0, 150, c, 2, hex('#f1dc9a'));
    m.caja(-49, 49, 140, 156, -6, 6, c);
    m.caja(-49, 49, 0, 14, -6, 6, c);
  },
  torresdubai(m, noche) {
    const v = noche ? LUZ : VIDRIO;
    for (const [x, z, a, h, c] of [[-70, 0, 15, 210, '#9fb6c4'], [-26, -30, 14, 168, '#c9b892'], [16, 8, 17, 246, '#86a4b6'], [62, -20, 13, 190, '#b7c5cc'], [100, 14, 15, 150, '#a89a7c']] as const) {
      cuerpo(m, x, z, a, a, 0, h, hex(c), 4, v);
      torre(m, x, z, a * 1.3, 0.4, h, h + a * 2.2, hex(c), 4, Math.PI / 4);
    }
  },

  // ---------- Tokio ----------
  torretokio(m, noche) {
    const N = noche ? hex('#ffb05c') : hex('#e4572e');
    const P: [number, number, number][] = [[0, 44, 7], [40, 31, 5.6], [84, 20, 4.6], [126, 12.6, 4]];
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
      for (let k = 0; k < 3; k++) barra(m, [sx * P[k][1], P[k][0], sz * P[k][1]], P[k][2], [sx * P[k + 1][1], P[k + 1][0], sz * P[k + 1][1]], P[k + 1][2], k % 2 ? BLANCO : N);
    for (const [y, d] of [[40, 32], [84, 21]]) for (const l of [-1, 1]) {
      m.caja(-d, d, y - 1.6, y + 1.6, l * d - 1.6, l * d + 1.6, BLANCO);
      m.caja(l * d - 1.6, l * d + 1.6, y - 1.6, y + 1.6, -d, d, BLANCO);
    }
    for (const l of [-1, 1]) barra(m, [l * 30, 42, 31], 1.2, [-l * 19, 84, 21], 1, N);
    m.caja(-18, 18, 126, 140, -18, 18, BLANCO);
    m.cuad([-17, 130, 18.4], [17, 130, 18.4], [17, 136, 18.4], [-17, 136, 18.4], noche ? LUZ : VIDRIO, 1);
    const T: [number, number][] = [[140, 14], [176, 10], [212, 7], [236, 5]];
    for (let k = 0; k < 3; k++) torre(m, 0, 0, T[k][1], T[k + 1][1], T[k][0], T[k + 1][0], k % 2 ? BLANCO : N, 4, Math.PI / 4);
    torre(m, 0, 0, 8, 8, 212, 220, BLANCO, 10);
    for (let k = 0; k < 5; k++) torre(m, 0, 0, 3 - k * 0.5, 2.5 - k * 0.5, 236 + k * 19, 255 + k * 19, k % 2 ? BLANCO : N, 4);
  },
  skytree(m, noche) {
    const c = noche ? hex('#8fc6ff') : hex('#e6ecef');
    torre(m, 0, 0, 30, 15, 0, 180, c, 9);
    torre(m, 0, 0, 15, 12, 180, 330, c, 9);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * 6.283;
      for (let j = 0; j < 5; j++) barra(m, [Math.cos(a + (j % 2) * 0.35) * (30.6 - j * 3), j * 36, Math.sin(a + (j % 2) * 0.35) * (30.6 - j * 3)], 0.9, [Math.cos(a + ((j + 1) % 2) * 0.35) * (27.6 - j * 3), j * 36 + 36, Math.sin(a + ((j + 1) % 2) * 0.35) * (27.6 - j * 3)], 0.9, hex('#a9b8c0'), 1);
    }
    torre(m, 0, 0, 13, 23, 318, 336, BLANCO, 14);
    torre(m, 0, 0, 22, 20, 336, 346, noche ? LUZ : VIDRIO, 14);
    torre(m, 0, 0, 10, 15, 386, 394, BLANCO, 12);
    torre(m, 0, 0, 10, 8, 346, 402, c, 9);
    torre(m, 0, 0, 4, 1, 402, 500, c, 6);
  },
  pagoda(m) {
    const R = hex('#c8372d');
    const T = hex('#4a5560');
    suelo(m, -60, 60, -50, 90, hex('#d3c6ae'));
    for (let k = 0; k < 5; k++) {
      const [y, a] = [4 + k * 12, 14 - k * 1.7];
      m.caja(-a, a, y, y + 8, -a, a, k % 2 ? R : hex('#d2483c'));
      m.caja(-a * 0.5, a * 0.5, y + 1, y + 6, a, a + 0.4, CAL);
      torre(m, 0, 0, (a + 8) * 1.414, a * 1.2, y + 8, y + 13, T, 4, Math.PI / 4);
    }
    torre(m, 0, 0, 1.4, 0.4, 66, 90, DORADO, 6);
    // El templo de al lado y la puerta del farol.
    m.caja(34, 92, 0, 16, -30, 14, R);
    cuatroAguas(m, 24, 102, 16, -42, 26, 19, T);
    for (const l of [-1, 1]) m.caja(60 + l * 16 - 3, 60 + l * 16 + 3, 0, 16, 72, 80, R);
    m.caja(36, 84, 15, 19, 70, 82, R);
    cuatroAguas(m, 32, 88, 19, 66, 86, 9, T);
    torre(m, 60, 77, 5, 5, 4, 15, hex('#e5483c'), 8);
    for (const [x, z] of [[-40, 60], [-46, 20], [-40, -30], [110, 50], [20, 60]]) {
      torre(m, x, z, 1.2, 1, 0, 8, hex('#6b4a3a'), 5);
      torre(m, x, z, 8, 10, 7, 13, hex('#f3b6c8'), 7);
      torre(m, x, z, 10, 2, 13, 20, hex('#f7c9d6'), 7);
    }
  },
  fuji(m) {
    const P: [number, number][] = [[-20, 620], [60, 440], [140, 300], [220, 200], [290, 130], [350, 84], [372, 74]];
    for (let k = 0; k < 6; k++) torre(m, 0, 0, P[k][1], P[k + 1][1], P[k][0], P[k + 1][0], k > 3 ? NIEVE : k === 3 ? hex('#8a93b4') : k > 1 ? hex('#6f7ba0') : hex('#5f7f78'), 18, k * 0.09);
    // La nieve baja en lenguas.
    for (let k = 0; k < 18; k++) {
      const [a, b] = [(k / 18) * 6.283 + 0.1, ((k + 1) / 18) * 6.283 + 0.1];
      const p = (g: number, r: number, y: number): V => [Math.cos(g) * r, y, -Math.sin(g) * r];
      const baja = 205 + (k * 37) % 50;
      const r = 200 - ((baja - 220) / 70) * 70;
      m.tri(p((a + b) / 2, r + 4, baja), p(b, 132, 291), p(a, 132, 291), NIEVE);
    }
  },
  torii(m) {
    const R = hex('#e0492f');
    for (const l of [-1, 1]) {
      barra(m, [l * 22, -6, 0], 2.8, [l * 19, 40, 0], 2.4, R);
      m.caja(l * 22 - 4, l * 22 + 4, -6, 3, -4, 4, NEGRO);
    }
    m.caja(-27, 27, 29, 32.5, -1.6, 1.6, R);
    m.caja(-31, 31, 39, 43, -2.6, 2.6, R);
    m.caja(-35, 35, 43, 45.4, -3.6, 3.6, hex('#3c3a40'));
    m.caja(-3, 3, 32.5, 39, -1.4, 1.4, DORADO);
  },

  // ---------- Sídney ----------
  opera(m, noche) {
    const c = noche ? hex('#fff3d2') : BLANCO;
    // La punta de tierra y el zócalo de escaleras.
    m.caja(-62, 62, -8, 9, -100, 70, hex('#cda98c'));
    m.caja(-52, 52, 9, 14, -92, 40, hex('#d9b79b'));
    const concha = (x: number, z: number, a: number, alto: number, fondo: number, da: number) => {
      // Dos medios gajos que se tocan arriba, abiertos hacia `da`.
      const N = 7;
      const p = (l: number, t: number, u: number): V => {
        const y = Math.sin(t * Math.PI * 0.5);
        return [x + l * a * Math.cos(t * Math.PI * 0.5) * (1 - u * 0.75), 14 + alto * y * (1 - u * u * 0.92), z + da * (fondo * (y * 0.62 - u * 1.05))];
      };
      for (let k = 0; k < N; k++)
        for (const l of [-1, 1])
          for (let j = 0; j < 4; j++) {
            const [t0, t1, u0, u1] = [k / N, (k + 1) / N, j / 4, (j + 1) / 4];
            const q: [V, V, V, V] = [p(l, t0, u0), p(l, t0, u1), p(l, t1, u1), p(l, t1, u0)];
            const col = (k + j) % 2 ? c : mezcla(c, PIEDRA_CLARA, 0.35);
            if (l * da > 0) m.cuad(q[0], q[1], q[2], q[3], col);
            else m.cuad(q[3], q[2], q[1], q[0], col);
          }
      // La boca, cerrada con su cristalera.
      for (let k = 0; k < N; k++) {
        const q: [V, V, V, V] = [p(-1, k / N, 0.07), p(1, k / N, 0.07), p(1, (k + 1) / N, 0.07), p(-1, (k + 1) / N, 0.07)];
        const col = noche ? LUZ : hex(k % 2 ? '#5b4636' : '#6d5642');
        if (da > 0) m.cuad(...q, col, 1);
        else m.cuad(q[1], q[0], q[3], q[2], col, 1);
      }
    };
    concha(24, 6, 19, 34, 36, 1);
    concha(24, -30, 22, 50, 42, 1);
    concha(24, -66, 18, 38, 34, 1);
    concha(24, -74, 16, 26, 26, -1);
    concha(-24, 0, 16, 28, 30, 1);
    concha(-24, -30, 18, 42, 36, 1);
    concha(-24, -60, 15, 32, 30, 1);
    concha(-24, -68, 13, 22, 22, -1);
  },
  harbour(m) {
    const c = hex('#7f8890');
    const L = 250;
    const y = (x: number, a: number) => a * (1 - (x / L) ** 2);
    m.caja(-L - 90, L + 90, 48, 52, -16, 16, c);
    m.cuad([-L - 90, 52.2, 12], [L + 90, 52.2, 12], [L + 90, 52.2, -12], [-L - 90, 52.2, -12], hex('#5f5e63'), 1);
    const N = 14;
    for (const z of [-15, 15])
      for (let k = 0; k < N; k++) {
        const [a, b] = [-L + (k / N) * 2 * L, -L + ((k + 1) / N) * 2 * L];
        barra(m, [a, 10 + y(a, 106), z], 2, [b, 10 + y(b, 106), z], 2, c);
        barra(m, [a, 58 + y(a, 82), z], 2, [b, 58 + y(b, 82), z], 2, c);
        barra(m, [a, 10 + y(a, 106), z], 1.1, [b, 58 + y(b, 82), z], 1.1, c);
        if (k) barra(m, [a, Math.min(52, 10 + y(a, 106)), z], 0.8, [a, 58 + y(a, 82), z], 0.8, c);
      }
    for (let k = 1; k < N; k++) {
      const a = -L + (k / N) * 2 * L;
      m.caja(a - 1, a + 1, 57 + y(a, 82), 59 + y(a, 82), -15, 15, c);
    }
    for (const l of [-1, 1]) for (const z of [-22, 22]) {
      m.caja(l * (L + 10) - 11, l * (L + 10) + 11, -8, 84, z - 8, z + 8, hex('#d6bd96'));
      m.caja(l * (L + 10) - 8, l * (L + 10) + 8, 84, 90, z - 6, z + 6, hex('#dfc9a4'));
    }
    for (const l of [-1, 1]) for (const k of [40, 80]) m.caja(l * (L + 10 + k) - 4, l * (L + 10 + k) + 4, -8, 48, -10, 10, hex('#d6bd96'));
  },
  torresidney(m, noche) {
    cuerpo(m, 0, 0, 26, 22, 0, 60, hex('#b8a48a'), 5, noche ? LUZ : VIDRIO);
    torre(m, 0, 0, 4.6, 4.2, 60, 250, DORADO, 8);
    torre(m, 0, 0, 5, 19, 238, 254, DORADO, 14);
    torre(m, 0, 0, 19, 17, 254, 268, noche ? LUZ : hex('#d9a441'), 14);
    torre(m, 0, 0, 17, 9, 268, 276, DORADO, 14);
    torre(m, 0, 0, 1.6, 0.3, 276, 309, BLANCO, 5);
    for (const [x, z, a, h, col] of [[-62, -20, 16, 150, '#8aa0ac'], [58, -16, 17, 172, '#6f8da0'], [-34, -70, 18, 196, '#a9b6bc'], [44, -76, 15, 134, '#c3b69c']] as const) cuerpo(m, x, z, a, a, 0, h, hex(col), 5, noche ? LUZ : VIDRIO);
  },
  faroblanco(m) {
    torre(m, 0, 0, 60, 34, -8, 26, ROCA[0], 9);
    torre(m, 0, 0, 34, 30, 26, 27, PASTO[0], 9);
    torre(m, 0, 0, 6, 4.4, 26, 58, BLANCO, 10);
    torre(m, 0, 0, 5.4, 5.4, 58, 60, FIESTA[0], 10);
    torre(m, 0, 0, 3.4, 3.4, 60, 66, VIDRIO2, 8);
    cupula(m, 0, 66, 0, 3.8, 4, 3.8, FIESTA[0], 8, 2);
  },

  // ---------- España ----------
  sagrada(m, noche) {
    const c = ARENISCA;
    m.caja(-32, 32, 0, 42, -46, 40, c);
    m.caja(-48, 48, 0, 34, -26, 2, c);
    cuatroAguas(m, -32, 32, 42, -46, 40, 12, mezcla(TEJA, PIEDRA, 0.4));
    // Las dos fachadas, de cuatro torres cada una, y las del centro.
    const mazorca = (x: number, z: number, r: number, h: number, punta: Color) => {
      torre(m, x, z, r, r * 0.94, 0, h * 0.5, c, 8);
      torre(m, x, z, r * 0.94, r * 0.66, h * 0.5, h * 0.78, mezcla(c, PIEDRA, 0.25), 8);
      torre(m, x, z, r * 0.66, r * 0.24, h * 0.78, h * 0.94, c, 8);
      torre(m, x, z, r * 0.4, 0, h * 0.94, h + 5, punta, 6);
      for (const y of [0.44, 0.53, 0.62, 0.71]) for (const g of [0, 1]) {
        const k = g ? r * 0.4 : -r * 0.4;
        m.cuad([x + k - r * 0.14, h * y, z + r * 0.95], [x + k + r * 0.14, h * y, z + r * 0.95], [x + k + r * 0.14, h * (y + 0.06), z + r * 0.93], [x + k - r * 0.14, h * (y + 0.06), z + r * 0.93], hex('#5a4634'), 1);
      }
    };
    for (const [k, h] of [[-19.5, 100], [-6.8, 112], [6.8, 112], [19.5, 100]]) {
      mazorca(k, 45, 5.4, h, FIESTA[1]);
      mazorca(k, -50, 5.4, h, FIESTA[0]);
    }
    for (const [x, z] of [[-14, 8], [14, 8], [-14, -20], [14, -20]]) mazorca(x, z, 7, 135, BLANCO);
    mazorca(0, -34, 8, 138, noche ? LUZ : hex('#dfeaf0'));
    mazorca(0, -6, 10.4, 168, BLANCO);
    m.caja(-1.4, 1.4, 172, 186, -7.4, -4.6, noche ? LUZ : BLANCO);
    m.caja(-6, 6, 178, 181, -7.4, -4.6, noche ? LUZ : BLANCO);
    for (const k of [-13, 0, 13]) m.tri([k - 6, 0, 50.8], [k + 6, 0, 50.8], [k, 34 - Math.abs(k) * 0.5, 47], hex('#4c3b2e'), 1);
    // Las grúas de siempre.
    for (const l of [-1, 1]) {
      barra(m, [l * 40, 0, -8], 1.4, [l * 40, 150, -8], 1.4, FIESTA[1]);
      barra(m, [l * 58, 150, -8], 1, [l * 6, 151, -8], 1, FIESTA[1]);
    }
  },
  glories(m, noche) {
    const P: [number, number][] = [[0, 19], [60, 20], [100, 18], [124, 13], [138, 7], [144, 0.5]];
    const A = [hex('#c0394a'), hex('#8a4a8c'), hex('#4f6fb0'), hex('#6fa3c8'), hex('#a9d0dc')];
    for (let k = 0; k < 5; k++) torre(m, 0, 0, P[k][1], P[k + 1][1], P[k][0], P[k + 1][0], noche ? mezcla(A[k], LUZ, 0.3) : A[k], 12);
    for (let y = 12; y < 110; y += 14) anillos(m, 0, 0, () => 20 - Math.max(0, y - 70) * 0.06, [y], 3, k(y), 12);
    function k(y: number): Color {
      return y % 28 ? hex('#4a86b8') : hex('#d8604f');
    }
  },
  colon(m) {
    torre(m, 0, 0, 40, 40, 0, 0.8, hex('#cfc3ab'), 16);
    torre(m, 0, 0, 15, 11, 0.8, 12, PIEDRA, 8);
    torre(m, 0, 0, 3.4, 2.9, 12, 62, hex('#7a6a52'), 10);
    torre(m, 0, 0, 5, 6, 62, 68, DORADO, 8);
    torre(m, 0, 0, 1.8, 1.4, 68, 78, hex('#4f5a52'), 6);
    barra(m, [0, 76, 0], 0.8, [6, 78, 2], 0.5, hex('#4f5a52'));
  },
  montjuic(m) {
    torre(m, 0, 0, 260, 170, -8, 44, BOSQUE[0], 13);
    torre(m, 0, 0, 170, 90, 44, 84, BOSQUE[1], 12, 0.3);
    for (const [x, z] of [[-26, 26], [26, 26], [-26, -26], [26, -26]]) torre(m, x, z, 9, 8, 80, 98, ARENISCA, 5);
    m.caja(-26, 26, 80, 94, -26, 26, ARENISCA);
    // El palacio, mirando a la ciudad.
    m.caja(60, 170, 30, 58, 60, 96, PIEDRA_CLARA);
    cupula(m, 115, 58, 78, 16, 22, 16, hex('#b9a58a'), 10, 3);
    for (const x of [72, 158]) {
      m.caja(x - 6, x + 6, 58, 74, 72, 84, PIEDRA_CLARA);
      cupula(m, x, 74, 78, 6, 8, 6, hex('#b9a58a'), 8, 2);
    }
  },
  artes: prestado('artes', 1, 44, -36, 2.7),
  micalet: prestado('micalet', 1, 44, -8, 2.1),
  alcala: prestado('alcala', 1, 27, 0, 2.3),
  metropolis: prestado('metropolis', 1, 22, 0, 2.2),
  /** Las Cuatro Torres. */
  cuatrotorres(m, noche) {
    const v = noche ? LUZ : VIDRIO;
    cuerpo(m, -105, 0, 19, 17, 0, 250, hex('#9fb0ba'), 5, v);
    m.caja(-124, -86, 172, 250, -17.5, 17.5, hex('#c6cfd4'));
    for (const y of [0, 86, 172]) m.caja(-125, -85, y, y + 8, -18, 18, hex('#d7dde0'));
    const P: [number, number, number][] = [[0, 20, 0], [80, 19, 0.2], [160, 17, 0.42], [236, 15, 0.62]];
    for (let k = 0; k < 3; k++) for (let j = 0; j < 4; j++) {
      const p = (i: number, q: number): V => [-35 + Math.cos((j + i) * 1.5708 + 0.785 + P[q][2]) * P[q][1] * 1.3, P[q][0], -Math.sin((j + i) * 1.5708 + 0.785 + P[q][2]) * P[q][1] * 1.3];
      m.cuad(p(0, k), p(1, k), p(1, k + 1), p(0, k + 1), k % 2 ? VIDRIO2 : hex('#6f93a8'));
    }
    torre(m, 35, 0, 22, 20, 0, 230, hex('#7fa0b2'), 14);
    anillos(m, 35, 0, () => 22, [30, 62, 94, 126, 158, 190], 6, v, 14);
    m.cuad([35 - 18, 230.2, 14], [35 + 18, 230.2, 14], [35 + 14, 244, -14], [35 - 14, 244, -14], BLANCO);
    // La de cristal, tallada como una joya.
    const [a, b] = [20, 13];
    cuerpo(m, 105, 0, a, a * 0.8, 0, 110, hex('#8fb6c8'), 0, v);
    torre(m, 105, 0, a * 1.2, b * 1.2, 110, 249, hex('#a9cddb'), 5, 0.4);
  },
  bernabeu(m, noche) {
    torre(m, 0, 0, 104, 110, 0, 46, hex('#c9d2d8'), 18);
    for (const y of [8, 18, 28, 38]) torre(m, 0, 0, 105.5 + y * 0.06, 106 + y * 0.06, y, y + 4, noche ? hex('#8fd0ff') : hex('#aebac2'), 18);
    torre(m, 0, 0, 110, 70, 46, 50, hex('#e7ecef'), 18);
    suelo(m, -52, 52, -34, 34, hex('#4fa84f'), 50.4);
    suelo(m, -1, 1, -34, 34, BLANCO, 50.7);
  },
  palacio(m) {
    const c = hex('#ece4d2');
    for (const [x0, x1, z0, z1] of [[-66, 66, -16, 16], [-66, -40, 16, 110], [40, 66, 16, 110]]) cuerpo(m, (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, 38, c, x1 - x0 > 60 ? 12 : 7, PIZARRA);
    suelo(m, -40, 40, 16, 110, hex('#d3c7a8'));
    suelo(m, -80, 80, -150, -20, PASTO[0]);
    for (let k = 0; k < 10; k++) arbol(m, -70 + (k % 5) * 35, -50 - Math.floor(k / 5) * 60, 1, k);
  },
  /** Benidorm en una isla: adonde quieren ir los jubilados. */
  benidorm(m, noche) {
    torre(m, 0, 0, 175, 160, -8, 3, hex('#f0dca6'), 16);
    torre(m, 0, -26, 122, 116, 3, 4, hex('#cfc7b8'), 14);
    const v = noche ? LUZ : hex('#5f7f94');
    const C = ['#f3e2c4', '#efc9a8', '#e9e9e2', '#d9e4ea', '#f1d3a0'];
    for (let k = 0; k < 13; k++) {
      const x = -96 + (k % 7) * 32 + (k > 6 ? 14 : 0);
      const z = k > 6 ? -80 : -34;
      const h = 48 + ((k * 53) % 90) + (k > 6 ? 30 : 0);
      cuerpo(m, x, z, 9, 8, 4, h, hex(C[k % 5]), 3, v);
    }
    for (const l of [-1, 1]) cuerpo(m, l * 13, -112, 8, 9, 4, 168, hex('#d9b26a'), 2, v);
    m.caja(-21, 21, 150, 168, -120, -104, DORADO);
    // Sombrillas y palmeras.
    for (let k = 0; k < 14; k++) torre(m, -110 + k * 17, 96 + ((k * 29) % 40), 6.4, 0, 5, 8.6, FIESTA[k % 4], 7);
    for (let k = 0; k < 7; k++) {
      const antes = m.marco;
      const [px, pz] = [-96 + k * 32, 66];
      m.marco = (p) => {
        const q: V = [(p[0] - px) * 2.4 + px, p[1] * 2.4 + 3, (p[2] - pz) * 2.4 + pz];
        return antes ? antes(q) : q;
      };
      palmera(m, px, 0, pz, 6, k);
      m.marco = antes;
    }
  },
} satisfies Record<string, Dibujo>;

export type Monumento = keyof typeof MONUMENTOS;
export { AGUA, AZUL };
