/** El avión, hacia −z: rechoncho, de dos hélices, con la baca llena de maletas como el autobús. En metros. */
import { type Color, hex, Malla, mezcla, NEGRO, type V } from '../autobus/formas';

const ROJO = hex('#c22f35');
const CREMA = hex('#f6e8c9');
const CROMO = hex('#d5d3cc');
const CRISTAL = hex('#33485a');
const GOMA = hex('#2b2929');

/** Cuerpo de revolución tumbado: cada vuelta, [z, radio, alto del centro]. */
function tubo(m: Malla, cx: number, cy: number, P: readonly (readonly [number, number, number])[], n: number, tono: (sen: number, k: number) => Color): void {
  const p = (j: number, [z, r, dy]: readonly [number, number, number]): V => [cx + Math.cos((j / n) * Math.PI * 2) * r, cy + dy + Math.sin((j / n) * Math.PI * 2) * r, z];
  for (let k = 0; k < P.length - 1; k++)
    for (let j = 0; j < n; j++) m.cuad(p(j, P[k + 1]), p(j, P[k]), p(j + 1, P[k]), p(j + 1, P[k + 1]), tono(Math.sin(((j + 0.5) / n) * Math.PI * 2), k));
}
/** Tabla con grosor entre la raíz y la punta: alas, timones. Cada extremo, [x, y, z de delante, z de detrás, grueso]. */
function tabla(m: Malla, a: readonly number[], b: readonly number[], arriba: Color, abajo: Color): void {
  const p = (o: readonly number[], z: 0 | 1, l: number): V => [o[0], o[1] + (l * o[4]) / 2, o[2 + z]];
  // Siempre de izquierda a derecha, para que las caras miren hacia fuera.
  const [i, d] = a[0] < b[0] ? [a, b] : [b, a];
  m.cuad(p(i, 1, 1), p(d, 1, 1), p(d, 0, 1), p(i, 0, 1), arriba);
  m.cuad(p(i, 0, -1), p(d, 0, -1), p(d, 1, -1), p(i, 1, -1), abajo);
  m.cuad(p(i, 1, -1), p(d, 1, -1), p(d, 1, 1), p(i, 1, 1), mezcla(arriba, NEGRO, 0.12));
  m.cuad(p(d, 0, -1), p(i, 0, -1), p(i, 0, 1), p(d, 0, 1), arriba);
  m.cuad(p(d, 1, -1), p(d, 0, -1), p(d, 0, 1), p(d, 1, 1), arriba);
  m.cuad(p(i, 0, -1), p(i, 1, -1), p(i, 1, 1), p(i, 0, 1), arriba);
}

export interface Aparato {
  cuerpo: Malla;
  helice: Malla;
  disco: Malla;
  /** Alerón, con el eje en su borde de delante. El otro es el mismo, del revés. */
  aleron: Malla;
  timon: Malla;
  ruedas: Malla;
  sombra: Malla;
  maletas: { malla: Malla; en: V }[];
}
export const HELICES: readonly V[] = [[-6.2, 0.1, -6.5], [6.2, 0.1, -6.5]];
export const ALERON: V = [10.7, 0.72, 2.0];
export const TIMON: V = [0, 1.9, 11.4];
/** Alto del centro del avión con las ruedas en el suelo. */
export const PATAS = 4.1;
/** Altura del techo, donde van las maletas y los polizones. */
export const LOMO = 2.75;

export function aparato(): Aparato {
  const m = new Malla(3000);
  const F: [number, number, number][] = [[-12.4, 0.2, -0.5], [-12, 1, -0.45], [-11, 1.75, -0.25], [-9.4, 2.35, -0.05], [-7.2, 2.7, 0], [4, 2.7, 0], [7.6, 2.2, 0.35], [10.6, 1.35, 0.95], [12.8, 0.5, 1.5], [13.1, 0.05, 1.55]];
  tubo(m, 0, 0, F, 14, (s) => (s < -0.3 ? ROJO : s < -0.05 ? mezcla(ROJO, CREMA, 0.08) : CREMA));
  // Raya dorada, ventanillas y cabina.
  for (const l of [-1, 1]) {
    const lado = (z0: number, z1: number, y0: number, y1: number, d: number, c: Color, luz = 1) => {
      const x = (y: number) => l * (Math.sqrt(Math.max(0, 2.7 ** 2 - y * y)) + d);
      if (l > 0) m.cuad([x(y0), y0, z1], [x(y0), y0, z0], [x(y1), y1, z0], [x(y1), y1, z1], c, luz);
      else m.cuad([x(y0), y0, z0], [x(y0), y0, z1], [x(y1), y1, z1], [x(y1), y1, z0], c, luz);
    };
    lado(-7.4, 4.2, -0.38, -0.1, 0.05, hex('#e3b04b'));
    for (let k = 0; k < 8; k++) lado(-6.6 + k * 1.35, -5.75 + k * 1.35, 0.45, 1.35, 0.05, CRISTAL, 1.15);
    lado(4.6, 5.6, -0.9, 1.3, -0.12, mezcla(CREMA, NEGRO, 0.2));
  }
  const cab = (a0: number, a1: number) => {
    const p = (a: number, z: number, r: number, dy: number): V => [Math.sin(a) * r, dy + Math.cos(a) * r, z];
    m.cuad(p(a0, -9.2, 2.45, -0.02), p(a1, -9.2, 2.45, -0.02), p(a1, -10.9, 1.86, -0.24), p(a0, -10.9, 1.86, -0.24), CRISTAL, 1.2);
  };
  for (const a of [-0.95, -0.46, 0.03, 0.52]) cab(a, a + 0.42);
  // Alas, motores, cola.
  for (const l of [-1, 1]) {
    tabla(m, [l * 2, -0.85, -3.3, 2.7, 0.7], [l * 7.5, -0.2, -2.6, 2.4, 0.55], CREMA, ROJO);
    tabla(m, [l * 7.5, -0.2, -2.6, 1.95, 0.55], [l * 14, 0.95, -1.2, 1.5, 0.26], CREMA, ROJO);
    tabla(m, [l * 14, 0.95, -1.2, 1.5, 0.26], [l * 15.4, 1.25, -0.4, 1.2, 0.18], ROJO, ROJO);
    // Dos rayas rojas en el ala, para que se vea ladearse.
    for (const x of [8.6, 9.8]) m.cuad([l * x - 0.3, 0.32 + (x - 8.6) * 0.17, 1.7], [l * x + 0.3, 0.32 + (x - 8.6) * 0.17, 1.7], [l * x + 0.3, 0.32 + (x - 8.6) * 0.17, -2], [l * x - 0.3, 0.32 + (x - 8.6) * 0.17, -2], ROJO, 1);
    tubo(m, l * 6.2, 0.1, [[-6.4, 0.9, 0], [-6.1, 1.2, 0], [-3, 1.3, 0], [0.4, 0.9, 0.05], [2.4, 0.12, 0.1]], 10, (s, k) => (k ? (s > -0.2 ? ROJO : hex('#a3262c')) : CROMO));
    m.cuad([l * 6.2 - 0.8, -0.7, -6.42], [l * 6.2 - 0.8, 0.9, -6.42], [l * 6.2 + 0.8, 0.9, -6.42], [l * 6.2 + 0.8, -0.7, -6.42], NEGRO, 1);
    tabla(m, [l * 0.6, 1.9, 8.6, 11.4, 0.34], [l * 5.6, 2.15, 9.7, 11.5, 0.18], CREMA, ROJO);
    m.cuad([l * 6.2 - 0.18, 0.5, 2.1], [l * 6.2 + 0.18, 0.5, 2.1], [l * 6.2 + 0.18, 0.75, 2.05], [l * 6.2 - 0.18, 0.75, 2.05], NEGRO, 1);
  }
  // Deriva roja con su lunar crema.
  const D: V[] = [[0, 2, 7.2], [0, 7.4, 10.8], [0, 7.5, 12.6], [0, 1.7, 12.7]];
  for (const l of [-1, 1]) {
    const q = D.map(([, y, z]): V => [l * 0.2, y, z]);
    if (l > 0) m.cuad(q[3], q[0], q[1], q[2], ROJO, 0.95);
    else m.cuad(q[0], q[3], q[2], q[1], ROJO, 1.1);
    for (let k = 0; k < 10; k++) {
      const [a, b] = [(k / 10) * 6.2832, ((k + 1) / 10) * 6.2832];
      const p = (g: number): V => [l * 0.24, 5.2 + Math.sin(g) * 0.95, 11 - l * Math.cos(g) * 0.95];
      m.tri([l * 0.24, 5.2, 11], p(a), p(b), CREMA, 1);
    }
  }
  m.cuad([-0.2, 1.7, 12.7], [0.2, 1.7, 12.7], [0.2, 7.5, 12.6], [-0.2, 7.5, 12.6], hex('#a3262c'), 1);
  m.cuad([-0.2, 2, 7.2], [-0.2, 7.4, 10.8], [0.2, 7.4, 10.8], [0.2, 2, 7.2], hex('#d8484e'), 1);
  m.caja(-0.25, 0.25, 7.4, 7.8, 11.4, 12.2, [255, 120, 90]);
  // Baca.
  for (const x of [-1.05, 1.05]) m.caja(x - 0.07, x + 0.07, 2.5, 2.8, -5, 4, CROMO);
  for (const z of [-4.6, -1.5, 1.6, 3.8]) m.caja(-1.1, 1.1, 2.62, 2.74, z - 0.07, z + 0.07, CROMO);

  const helice = new Malla(60);
  for (const a of [0, 2.0944, 4.1888]) {
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const p = (r: number, w: number): V => [s * r + c * w, c * r - s * w, 0];
    for (const l of [1, -1]) helice.cuad(p(0.2, -0.16 * l), p(0.2, 0.16 * l), p(2.35, 0.24 * l), p(2.35, -0.24 * l), GOMA, 1);
  }
  tubo(helice, 0, 0, [[-0.7, 0.05, 0], [-0.35, 0.3, 0], [0.1, 0.42, 0]], 8, () => ROJO);
  const disco = new Malla(80);
  for (let k = 0; k < 16; k++) {
    const [a, b] = [(k / 16) * 6.2832, ((k + 1) / 16) * 6.2832];
    disco.tri([0, 0, 0], [Math.cos(a) * 2.4, Math.sin(a) * 2.4, 0], [Math.cos(b) * 2.4, Math.sin(b) * 2.4, 0], k % 4 ? hex('#cfd3d6') : hex('#f2f2f2'), 1);
    disco.tri([0, 0, 0], [Math.cos(b) * 2.4, Math.sin(b) * 2.4, 0], [Math.cos(a) * 2.4, Math.sin(a) * 2.4, 0], hex('#cfd3d6'), 1);
  }
  const aleron = new Malla(40);
  tabla(aleron, [-2.9, -0.5, -0.1, 1.1, 0.24], [2.9, 0.5, -0.1, 0.75, 0.16], hex('#ecd9b0'), ROJO);
  const timon = new Malla(60);
  for (const l of [-1, 1]) tabla(timon, [l * 0.7, 0, 0, 1.1, 0.2], [l * 5.2, 0.23, 0, 0.8, 0.12], hex('#ecd9b0'), ROJO);
  const ruedas = new Malla(300);
  for (const [x, z, y] of [[-6.2, -1.6, -1.1], [6.2, -1.6, -1.1], [0, -8.6, -2]] as const) {
    ruedas.caja(x - 0.18, x + 0.18, -3.4, y, z - 0.18, z + 0.18, CROMO);
    for (const l of [-1, 1]) {
      const cx = x + l * 0.42;
      for (let k = 0; k < 10; k++) {
        const [a, b] = [(k / 10) * 6.2832, ((k + 1) / 10) * 6.2832];
        const p = (g: number, w: number): V => [cx + w, -PATAS + 0.85 + Math.sin(g) * 0.85, z + Math.cos(g) * 0.85];
        ruedas.cuad(p(a, 0.24), p(b, 0.24), p(b, -0.24), p(a, -0.24), GOMA);
        ruedas.tri([cx + 0.24, -PATAS + 0.85, z], p(b, 0.24), p(a, 0.24), k % 2 ? CROMO : GOMA, 0.9);
        ruedas.tri([cx - 0.24, -PATAS + 0.85, z], p(a, -0.24), p(b, -0.24), k % 2 ? CROMO : GOMA, 0.9);
      }
    }
  }
  const sombra = new Malla(40);
  const N: Color = [24, 22, 34];
  sombra.cuad([-2.4, 0, 9], [2.4, 0, 9], [2.4, 0, -11], [-2.4, 0, -11], N, 1);
  sombra.cuad([-15, 0, 1.6], [-2.4, 0, 2.8], [-2.4, 0, -3.2], [-15, 0, -0.8], N, 1);
  sombra.cuad([2.4, 0, 2.8], [15, 0, 1.6], [15, 0, -0.8], [2.4, 0, -3.2], N, 1);
  sombra.cuad([-5.4, 0, 12], [5.4, 0, 12], [5.4, 0, 9.4], [-5.4, 0, 9.4], N, 1);
  const bultos: [number, number, number, number, number, string][] = [[-0.95, 0.05, 2.3, 3.7, 1, '#8a5a34'], [0.12, 0.98, 2, 3.6, 0.7, '#2f6f73'], [-0.9, 0.3, 0.2, 2, 0.72, '#d99a3a'], [0.36, 1, 0.1, 1.7, 1.1, '#7c3b4b'], [-0.8, 0.8, -1.8, -0.2, 0.85, '#a9764a'], [-0.7, 0.8, -4, -2.2, 0.9, '#4b6a8a']];
  const maletas = bultos.map(([x0, x1, z0, z1, alto, c]) => {
    const malla = new Malla(80);
    const [a, b] = [(x1 - x0) / 2, (z1 - z0) / 2];
    malla.caja(-a, a, -alto / 2, alto / 2, -b, b, hex(c));
    malla.caja(-a - 0.02, a + 0.02, -alto / 2, alto / 2 + 0.02, -0.08, 0.08, mezcla(hex(c), NEGRO, 0.45));
    return { malla, en: [(x0 + x1) / 2, LOMO + alto / 2, (z0 + z1) / 2] as V };
  });
  return { cuerpo: m, helice, disco, aleron, timon, ruedas, sombra, maletas };
}
