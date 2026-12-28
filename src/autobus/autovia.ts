/** Lo que se dibuja solo en la autovía y en las zonas de baches. */
import type { Bache } from './baches';
import { ACERA, type Color, FIESTA, hex, Malla, mezcla, NEGRO, PIEDRA, POSTE, RAYA, type V } from './formas';

const GRIS = hex('#8f959c');
const CHAPA = hex('#c3c8cf');
const ADELFA = [hex('#4f8a4d'), hex('#437a45')];
const FLOR = [hex('#e58aa8'), hex('#f7eef0'), hex('#d96a8c')];
/** Raya entre los dos carriles, en cada sentido. */
export const RAYA_AUTOVIA = [4.3, -5.4];
/** Mediana: de aquí a aquí. */
const [M0, M1] = [-1.15, -0.25];

/** Un punto del suelo: `x` a la derecha y `z` hacia atrás. */
type En = (x: number, z: number) => V;
const sube = (p: V, y: number): V => [p[0], p[1] + y, p[2]];

/** Cuatro metros de mediana: murete, y adelfas en flor por encima. `q`, al azar. */
export function mediana(m: Malla, en: En, i: number, q: number, punta: boolean): void {
  const [a, b] = [en(M1, 0), en(M1, -4)];
  const [c, d] = [en(M0, 0), en(M0, -4)];
  m.cuad(b, a, sube(a, 0.7), sube(b, 0.7), ACERA[0], 0.94);
  m.cuad(sube(c, 0.7), sube(a, 0.7), sube(b, 0.7), sube(d, 0.7), ACERA[0], 1.02);
  if (punta) m.cuad(c, a, sube(a, 0.7), sube(c, 0.7), FIESTA[1], 1);
  if (q < 0.12) return;
  const [x, y, z] = en((M0 + M1) / 2, -2);
  m.copa(x, y + 1, z, 0.62, 0.35, 0.5 + q * 0.35, q < 0.62 ? FLOR[(i >> 1) % 3] : ADELFA[i % 2], 5);
}
/** Quitamiedos: solo la cara que da a la carretera. */
export function quitamiedos(m: Malla, en: En, x: number, x2: number): void {
  const [a, b] = [en(x, 0), en(x2, -4)];
  const [p, q] = x > 0 ? [b, a] : [a, b];
  m.cuad(sube(p, 0.45), sube(q, 0.45), sube(q, 0.85), sube(p, 0.85), CHAPA, 1);
}
/** Un puente que cruza por encima, con su barandilla. */
export function puente(m: Malla): void {
  const [y0, y1] = [8.6, 9.8];
  for (const [x0, x1] of [[-14.6, -13.4], [-1.2, -0.2], [11.6, 12.8]]) m.caja(x0, x1, -1, y0, -3.4, 3.4, PIEDRA);
  m.caja(-46, 46, y0, y1, -4, 4, mezcla(PIEDRA, ACERA[0], 0.6));
  m.cuad([-46, y1 + 0.1, 3.9], [46, y1 + 0.1, 3.9], [46, y1 + 1, 3.9], [-46, y1 + 1, 3.9], hex('#3f8fc4'), 1);
  // Los taludes donde se apoya.
  for (const l of [-1, 1]) {
    const [a, b, c]: V[] = [[l * 18, -1.5, 4], [l * 40, -1.5, 4], [l * 40, y0 + 0.4, 4]];
    m.tri(l > 0 ? a : b, l > 0 ? b : a, c, hex('#a9a05a'), 0.94);
  }
}
/** Señal de velocidad: redonda, con su borde rojo. */
export function limite(m: Malla, x: number): void {
  m.caja(x - 0.07, x + 0.07, -0.5, 2, -0.07, 0.07, GRIS);
  const disco = (r: number, z: number, c: Color) => {
    for (let j = 0; j < 8; j++) {
      const p = (k: number): V => [x + Math.cos((k / 8) * Math.PI * 2) * r, 2.9 + Math.sin((k / 8) * Math.PI * 2) * r, z];
      m.tri(p(j), p(j + 1), [x, 2.9, z], c, 1);
    }
  };
  disco(1, 0.08, FIESTA[0]);
  disco(0.76, 0.12, RAYA);
  // Un 120, a rayas gordas.
  const t = (x0: number, x1: number, y0: number, y1: number) => m.cuad([x + x0, 2.9 + y0, 0.16], [x + x1, 2.9 + y0, 0.16], [x + x1, 2.9 + y1, 0.16], [x + x0, 2.9 + y1, 0.16], NEGRO, 1);
  t(-0.6, -0.48, -0.32, 0.32);
  for (const y of [-0.32, -0.06, 0.2]) t(-0.32, 0.06, y, y + 0.12);
  t(-0.06, 0.06, 0, 0.3);
  t(-0.32, -0.2, -0.3, 0);
  for (const y of [-0.32, 0.2]) t(0.2, 0.6, y, y + 0.12);
  for (const x0 of [0.2, 0.48]) t(x0, x0 + 0.12, -0.3, 0.3);
}

const HOYO = hex('#38363b');
const BORDE = hex('#8a8788');
const PARCHE = hex('#57565b');
/** Bache: el agujero, su borde levantado y un parche viejo al lado. `z`, metros por detrás del punto. */
export function bache(m: Malla, en: En, { x, r, s }: Bache, z: number): void {
  const n = 7;
  const disco = (g: number, y: number, c: Color) => {
    const p = (k: number): V => {
      const a = (k / n) * Math.PI * 2;
      const w = g * (0.82 + 0.26 * Math.abs(Math.sin((k % n) * 2.4 + s)));
      return sube(en(x + Math.cos(a) * w, z - Math.sin(a) * w * 1.35), y);
    };
    const c0 = sube(en(x, z), y);
    for (let k = 0; k < n; k++) m.tri(p(k), p(k + 1), c0, c, 1);
  };
  const l = x > 2.2 ? -1 : 1;
  const [x0, x1] = [x + l * (r + 0.35), x + l * (r + 1.3)].sort((a, b) => a - b);
  m.cuad(sube(en(x0, z + 1.1), -0.015), sube(en(x1, z + 1.1), -0.015), sube(en(x1, z - 0.9), -0.015), sube(en(x0, z - 0.9), -0.015), PARCHE, 1);
  disco(r + 0.16, 0, BORDE);
  disco(r, 0.02, HOYO);
}
/** Triángulo de firme irregular, con sus dos jorobas. */
export function senalBaches(m: Malla, x: number): void {
  m.caja(x - 0.07, x + 0.07, -0.4, 1.5, -0.07, 0.07, GRIS);
  m.tri([x - 1.25, 1.4, 0.05], [x + 1.25, 1.4, 0.05], [x, 3.55, 0.05], hex('#c8262d'), 1);
  m.tri([x - 0.82, 1.65, 0.1], [x + 0.82, 1.65, 0.1], [x, 3.06, 0.1], RAYA, 1);
  m.cuad([x - 0.6, 1.8, 0.15], [x + 0.6, 1.8, 0.15], [x + 0.6, 1.92, 0.15], [x - 0.6, 1.92, 0.15], NEGRO, 1);
  for (const k of [-0.27, 0.27]) m.cuad([x + k - 0.24, 1.9, 0.15], [x + k + 0.24, 1.9, 0.15], [x + k + 0.11, 2.2, 0.15], [x + k - 0.11, 2.2, 0.15], NEGRO, 1);
}

/** Camión con su remolque, mirando hacia −z. */
export function camion(): Malla {
  const m = new Malla(400);
  const [CABINA, LONA] = [hex('#3f8fc4'), hex('#efe9dc')];
  m.cuad([-1.4, 0.05, 5], [1.2, 0.05, 5], [1.2, 0.05, -4.8], [-1.4, 0.05, -4.8], hex('#4c4a4f'), 1);
  m.caja(-1.1, 1.1, 0.5, 2.8, -4.7, -2.7, CABINA);
  m.cuad([1, 1.6, -4.72], [-1, 1.6, -4.72], [-1, 2.5, -4.72], [1, 2.5, -4.72], hex('#3a4d5c'), 1.1);
  m.caja(-1.15, 1.15, 0.95, 3.7, -2.4, 4.8, LONA);
  // Las puertas de atrás: lo que se ve al alcanzarlo.
  for (const x of [-0.75, 0, 0.75]) m.caja(x - 0.03, x + 0.03, 1.05, 3.6, 4.8, 4.85, GRIS);
  m.cuad([-1.1, 1.15, 4.86], [1.1, 1.15, 4.86], [1.1, 1.4, 4.86], [-1.1, 1.4, 4.86], FIESTA[1], 1);
  m.caja(-1.1, 1.1, 0.5, 0.7, 4.5, 4.75, NEGRO);
  m.cuad([-0.28, 0.72, 4.78], [0.28, 0.72, 4.78], [0.28, 0.88, 4.78], [-0.28, 0.88, 4.78], POSTE, 1);
  for (const l of [-1, 1]) {
    m.cuad([l * 0.9 - 0.16, 0.72, 4.78], [l * 0.9 + 0.16, 0.72, 4.78], [l * 0.9 + 0.16, 0.92, 4.78], [l * 0.9 - 0.16, 0.92, 4.78], hex('#a5202a'), 1);
    for (const z of [-3.8, -1.4, 2.6, 3.8]) m.caja(l * 0.98 - 0.14, l * 0.98 + 0.14, 0, 0.95, z - 0.48, z + 0.48, NEGRO);
  }
  return m;
}

/** Cabeza que asoma por la luneta de atrás, con el suelo del cristal en y = 0. */
export function cabeza(ropa: Color, k: number): Malla {
  const m = new Malla(60);
  const PIEL = hex(k % 2 ? '#e0a982' : '#c98f68');
  m.caja(-0.19, 0.19, 0, 0.12, 0, 0.03, ropa);
  m.caja(-0.12, 0.12, 0.1, 0.38, 0, 0.05, PIEL);
  // De espaldas: casi todo es pelo.
  m.caja(-0.14, 0.14, 0.19, 0.44, 0, 0.07, hex(['#4a3528', '#d9d4cc', '#2d2a2b', '#8c5330'][k % 4]));
  return m;
}
