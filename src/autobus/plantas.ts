/** Lo que se ve a los lados en cada tierra: el color del suelo y lo que crece en él. */
import { CAL, CAMPOS, CIPRES, type Color, FIESTA, hex, Malla, NIEVE, OLIVO, PALMA, PASTO, PIEDRA, PINO, ROCA, TEJA, TRONCO, type V } from './formas';
import { flamenco, naranjo } from './hitos';
import { LAVA } from './piezas';
import type { Paisaje } from './ruta';

const HUERTA = [hex('#8fae55'), hex('#b99a5e'), hex('#9db35f')];
const ROJIZA = [hex('#b86a45'), hex('#c27d52'), hex('#ad7a4e')];
const SECA = [hex('#cda866'), hex('#c49a62'), hex('#b3a35c')];
/** Color de cada bancal, que cambia cada pocos metros. */
export const TIERRA: Record<Paisaje, readonly Color[]> = {
  olivar: [hex('#c2794a'), hex('#c99a62'), hex('#b3a35c')],
  naranjos: HUERTA,
  mancha: [hex('#e2c05e'), hex('#d9b455'), hex('#b86a45'), hex('#e6cb78')],
  castilla: [hex('#dcb75c'), hex('#cda866'), hex('#b8ae66')],
  verde: [PASTO[0], hex('#79a24c'), hex('#93b85c')],
  pinar: [hex('#8f9a58'), hex('#a08a5e'), hex('#7f9152')],
  vina: ROJIZA,
  secano: SECA,
  manzanos: [PASTO[1], hex('#a9a85c'), hex('#93a352')],
  esparragos: [hex('#a8744c'), hex('#b8834f'), hex('#93a352')],
  platanera: [hex('#7a8f4a'), hex('#8a6a4a'), hex('#6f9a4a')],
  lava: [hex('#9c7a5a'), LAVA, hex('#b08a5e'), hex('#7a5c4c')],
  laguna: [hex('#cfbf8a'), hex('#c2b070'), hex('#dcd0a8')],
};
/** Agua de la laguna, casi blanca de sal, y su orilla. */
export const SALADA = [hex('#cfdfe2'), hex('#e6d2d2')];
export const SAL = [hex('#efe9dc'), hex('#e4dcc8')];

const PINO_BAJO = hex('#4f7a4a');
const RETAMA = [hex('#8f9a5a'), hex('#a3a05a')];

export interface Sitio {
  i: number;
  /** Hasta dónde hay suelo por este lado. */
  cabe: number;
  /** Al azar, de 0 a 1, siempre lo mismo para el mismo `k`. */
  azar(k: number): number;
  /** El suelo a `d` metros de la carretera. */
  en(d: number): V;
}

/** Copa redonda sobre su tronco. */
function arbol(m: Malla, [x, y, z]: V, g: number, alto: number, c: Color): void {
  m.caja(x - 0.18, x + 0.18, y - 0.4, y + alto, z - 0.18, z + 0.18, TRONCO);
  m.copa(x, y + alto + 0.5 * g, z, g, g * 0.65, g * 0.8, c);
}
function pinoAlto(m: Malla, [x, y, z]: V, g: number): void {
  m.caja(x - 0.2, x + 0.2, y - 0.5, y + 2.4 * g, z - 0.2, z + 0.2, TRONCO);
  m.copa(x, y + 2 * g, z, 1.7 * g, 0, 2.8 * g, PINO_BAJO, 6);
  m.copa(x, y + 3.6 * g, z, 1.25 * g, 0, 2.9 * g, PINO, 6);
}

/** Lo que toca en este punto y este lado. */
export function planta(m: Malla, que: Paisaje, s: Sitio): void {
  const { i } = s;
  const hilera = (ds: readonly number[], f: (p: V, q: number, d: number) => void, falta = 0.12) => {
    for (const d of ds) {
      const q = s.azar(d);
      if (d + 3 > s.cabe || q < falta) continue;
      f(s.en(d), (q - falta) / (1 - falta), d);
    }
  };
  const suelto = (p: number, d0: number, d1: number, f: (p: V, q: number) => void) => {
    const q = s.azar(5);
    const d = d0 + ((q / p) % 1) * (d1 - d0);
    if (q < p && d + 3 < s.cabe) f(s.en(d), (q * 17) % 1);
  };
  const cortijo = (c: Color = CAL) =>
    suelto(0.03, 30, 42, ([x, y, z]) => {
      m.caja(x - 5, x + 5, y - 1, y + 4, z - 4, z + 4, c);
      m.cuad([x - 5.5, y + 3.9, z + 4.5], [x + 5.5, y + 3.9, z + 4.5], [x + 5.5, y + 6, z], [x - 5.5, y + 6, z], TEJA);
      m.cuad([x + 5.5, y + 3.9, z - 4.5], [x - 5.5, y + 3.9, z - 4.5], [x - 5.5, y + 6, z], [x + 5.5, y + 6, z], TEJA);
      for (const k of [-1, 1]) m.tri([x + 5 * k, y + 4, z + 4 * k], [x + 5 * k, y + 4, z - 4 * k], [x + 5 * k, y + 5.9, z], c);
    });
  switch (que) {
    case 'olivar':
      if (i % 2 === 0) hilera([14, 24, 36], (p, q) => arbol(m, p, 1.7 + q * 0.6, 1.2, OLIVO[(i + Math.floor(q * 9)) % 3]));
      return cortijo();
    case 'naranjos':
      if (i % 2 === 0) hilera([11, 17, 23], ([x, y, z], q, d) => naranjo(m, x, y, z, 0.95 + q * 0.3, d < 20), 0.08);
      return cortijo(hex('#f1dcae'));
    case 'manzanos':
      if (i % 2 === 0) hilera([13, 21], ([x, y, z], q) => {
        arbol(m, [x, y, z], 1.4 + q * 0.4, 1.1, hex('#6f9f4a'));
        for (const [a, b] of [[-0.8, 1.6], [0.6, 2.1], [0.9, 1.4]]) m.caja(x + a - 0.16, x + a + 0.16, y + b, y + b + 0.32, z + 0.9, z + 1.2, FIESTA[0]);
      }, 0.15);
      return suelto(0.1, 30, 45, (p) => m.copa(p[0], p[1] + 1.5, p[2], 1, 1.4, 8, hex('#7fae4f')));
    case 'mancha':
      if (s.azar(77 + Math.floor(i / 16)) < 2) {
        // Viñas en vaso, bajas y en hilera, donde la tierra es roja.
        if (Math.floor(i / 20) % 2 === 0) hilera([10, 14.5, 19, 25], ([x, y, z]) => m.copa(x, y + 0.35, z, 0.75, 0.3, 0.55, hex('#6f9444'), 5), 0.1);
        else suelto(0.08, 12, 30, ([x, y, z]) => {
          // Balas de paja.
          m.caja(x - 0.9, x + 0.9, y - 0.2, y + 1.3, z - 0.7, z + 0.7, hex('#f0d47a'));
        });
      }
      return cortijo();
    case 'castilla':
      suelto(0.16, 14, 44, (p, q) => arbol(m, p, 2.2 + q, 1.5, hex('#5f7f45')));
      // Choperas en fila.
      if (i % 40 < 9 && s.cabe > 30) hilera([26], (p, q) => m.copa(p[0], p[1] + 2, p[2], 1, 1.8, 8 + q * 3, hex('#8aa84f')));
      return cortijo(hex('#d9b48a'));
    case 'verde':
      suelto(0.3, 11, 46, (p, q) => arbol(m, p, 2 + q * 1.2, 1.7, hex(q < 0.5 ? '#4f8a45' : '#5f9a4a')));
      if (i % 3 === 0) hilera([44], (p) => m.copa(p[0], p[1] + 1.4, p[2], 2.6, 1.4, 3.4, hex('#3f7a45')), 0.3);
      return cortijo(hex('#f1dcae'));
    case 'pinar':
      return hilera([10.5, 16, 24, 34], (p, q) => pinoAlto(m, p, 1 + q * 0.6), 0.52);
    case 'vina':
      if (i % 24 < 21) hilera([9.5, 12.5, 15.5, 19, 23], ([x, y, z], q) => {
        m.caja(x - 0.06, x + 0.06, y - 0.2, y + 0.9, z - 0.06, z + 0.06, TRONCO);
        m.copa(x, y + 0.75, z, 0.95, 0.35, 0.6, hex(q < 0.6 ? '#6f9444' : '#86a04a'), 5);
      }, 0.06);
      return cortijo();
    case 'secano':
      if (i % 3 === 0) hilera([13, 23, 34], (p, q) => arbol(m, p, 1.3 + q * 1.1, 1.3, q < 0.3 ? hex('#f0d5da') : q < 0.7 ? hex('#5f7f45') : OLIVO[0]), 0.35);
      suelto(0.12, 9, 30, ([x, y, z], q) => m.copa(x, y, z, 0.7 + q, 0, 0.8 + q * 0.6, ROCA[0], 5));
      return cortijo();
    case 'esparragos':
      hilera([9.5, 11, 12.5, 14, 15.5], ([x, y, z], q) => {
        m.caja(x - 0.1, x + 0.1, y - 0.2, y + 0.8 + q * 0.7, z - 0.1, z + 0.1, hex('#7fa84a'));
        m.copa(x, y + 0.8 + q * 0.7, z, 0.16, 0, 0.35, hex('#5f8a45'), 4);
      }, 0.1);
      if (i % 2 === 0) hilera([26, 36], (p, q) => arbol(m, p, 1.7 + q * 0.6, 1.2, OLIVO[i % 3]));
      return cortijo();
    case 'platanera':
      if (i % 2 === 0) hilera([11, 16, 22], ([x, y, z], q) => {
        m.caja(x - 0.2, x + 0.2, y - 0.4, y + 1.9, z - 0.2, z + 0.2, hex('#8a8f4a'));
        for (let k = 0; k < 5; k++) {
          const a = k * 1.256 + q * 3;
          const [c, n] = [Math.cos(a), Math.sin(a)];
          const [p, u, v, w]: V[] = [[x, y + 1.9, z], [x + c - n * 0.4, y + 2.8, z + n + c * 0.4], [x + c * 2.2, y + 1.9, z + n * 2.2], [x + c + n * 0.4, y + 2.8, z + n - c * 0.4]];
          m.cuad(p, u, v, w, PALMA[k % 2], 1);
          m.cuad(p, w, v, u, PALMA[k % 2], 0.8);
        }
      }, 0.15);
      return cortijo();
    case 'lava':
      suelto(0.5, 8.5, 40, ([x, y, z], q) => {
        const g = 0.6 + q * 1.8;
        m.copa(x, y, z, g, 0, g * (0.8 + q), q < 0.5 ? LAVA : hex('#8a5f48'), 5);
      });
      return hilera([10, 19], ([x, y, z], q) => m.copa(x, y + 0.45, z, 0.7 + q * 0.5, 0.4, 0.6, RETAMA[i % 2], 7), 0.72);
    case 'laguna':
      if (i % 3 === 0) hilera([14, 26], (p, q) => arbol(m, p, 1.6 + q * 0.6, 1.2, OLIVO[i % 3]), 0.3);
      return suelto(0.08, 9, 12, (p) => m.copa(p[0], p[1] + 1.2, p[2], 0.9, 1.1, 6, CIPRES));
  }
}
/** Bandada en la orilla. */
export function flamencos(m: Malla, s: Sitio): void {
  for (const d of [15, 19, 24, 30]) {
    const q = s.azar(d * 3);
    if (q > 0.42) continue;
    const [x, y, z] = s.en(d + q * 6);
    flamenco(m, x, y, z, q < 0.16);
  }
}
/** Nubes por debajo de la carretera. */
export function nube(m: Malla, [x, y, z]: V, g: number): void {
  m.copa(x, y, z, 9 * g, 1, 2.6 * g, NIEVE, 7);
  m.copa(x + 7 * g, y - 0.5, z + 4 * g, 6 * g, 1, 1.9 * g, [255, 255, 255], 6);
}
export { CAMPOS, PIEDRA };
