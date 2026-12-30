/** Lo que se ve a los lados en cada tierra: el color del suelo y lo que crece en él. */
import { CAL, CAMPOS, CIPRES, type Color, FIESTA, hex, Malla, NEGRO, NIEVE, OLIVO, PALMA, PASTO, PIEDRA, PINO, POSTE, ROCA, TEJA, TRONCO, type V } from './formas';
import { flamenco, naranjo } from './hitos';
import { LAVA, palmera, torre } from './piezas';
import type { Paisaje } from './ruta';
import { bomboEn } from './tierras';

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
  huerta: [hex('#8a6a45'), hex('#7f9f4a'), hex('#96764c'), hex('#8fae55')],
  vega: [hex('#8fae55'), hex('#a88a55'), hex('#9ab05a')],
  girasol: [hex('#b5a23f'), hex('#a8983c'), hex('#c4a043')],
  dehesa: [hex('#c4b26a'), hex('#b5ac62'), hex('#cdb874')],
  valsain: [hex('#7f9152'), hex('#8f9a58'), hex('#87964f')],
  bancal: [hex('#c08a5c'), hex('#b3a35c'), hex('#c49a62')],
  arrozal: [hex('#8fbf55'), hex('#a3c9b8'), hex('#7fb04a')],
  palmeral: [hex('#c9a574'), hex('#b8a06a'), hex('#cfb083')],
  desierto: [hex('#dda15e'), hex('#e3ad6c'), hex('#d4935a'), hex('#e8b97c')],
  paramo: [hex('#c0714a'), hex('#cf9a68'), hex('#b8663f'), hex('#c9a86a')],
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
  /** El suelo a `d` metros de la carretera, y el mismo sitio un punto más allá. */
  en(d: number): V;
  sigue(d: number): V;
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

const PIZARROSA = hex('#a39c93');
const ENCINA = [hex('#5c6f45'), hex('#66794b'), hex('#546840')];
/** Dos piedras redondas, una encima de otra: así son las de la sierra. */
function berrocal(m: Malla, [x, y, z]: V, g: number): void {
  const bolo = (x: number, y: number, z: number, r: number, c: Color) => {
    torre(m, x, z, r, r * 0.86, y - r * 0.5, y + r * 0.55, c, 6);
    m.copa(x, y + r * 0.55, z, r * 0.86, 0, r * 0.35, c, 6);
  };
  bolo(x, y + 0.3 * g, z, 1.4 * g, PIZARROSA);
  bolo(x + 1.6 * g, y + 0.1 * g, z + 0.9 * g, 0.8 * g, hex('#b3aca2'));
  if (g > 1.2) bolo(x - 0.2, y + 1.9 * g, z, 0.85 * g, hex('#b0a99f'));
}
/** Res pastando de lado: negra, de lidia, o parda. */
function res(m: Malla, [x, y, z]: V, c: Color): void {
  m.caja(x - 1.1, x + 1.1, y + 0.75, y + 1.75, z - 0.4, z + 0.4, c);
  m.caja(x + 1.05, x + 1.75, y + 0.5, y + 1.2, z - 0.25, z + 0.25, c);
  for (const [a, b] of [[-0.95, 0.25], [0.85, 0.25], [-0.75, -0.3], [0.65, -0.3]]) m.caja(x + a - 0.12, x + a + 0.12, y - 0.2, y + 0.8, z + b - 0.1, z + b + 0.1, c);
  m.caja(x + 1.35, x + 1.5, y + 1.2, y + 1.5, z - 0.4, z + 0.4, POSTE);
}
function oveja(m: Malla, [x, y, z]: V): void {
  m.caja(x - 0.6, x + 0.6, y + 0.35, y + 1.05, z - 0.35, z + 0.35, hex('#efe6d2'));
  m.caja(x + 0.55, x + 0.9, y + 0.5, y + 0.95, z - 0.15, z + 0.15, hex('#6b5a4c'));
}
/** Barraca de la huerta: paredes de cal, techo de paja muy empinado y una cruz. */
function barraca(m: Malla, [x, y, z]: V): void {
  const PAJA = hex('#c9a45c');
  m.caja(x - 3, x + 3, y - 1, y + 2.4, z - 4.5, z + 4.5, CAL);
  m.cuad([x + 3.5, y + 2, z + 4.8], [x + 3.5, y + 2, z - 4.8], [x, y + 7.2, z - 4.8], [x, y + 7.2, z + 4.8], PAJA);
  m.cuad([x - 3.5, y + 2, z - 4.8], [x - 3.5, y + 2, z + 4.8], [x, y + 7.2, z + 4.8], [x, y + 7.2, z - 4.8], PAJA);
  m.tri([x - 3, y + 2.4, z + 4.5], [x + 3, y + 2.4, z + 4.5], [x, y + 6.9, z + 4.5], CAL);
  m.cuad([x - 0.6, y - 0.5, z + 4.55], [x + 0.6, y - 0.5, z + 4.55], [x + 0.6, y + 1.9, z + 4.55], [x - 0.6, y + 1.9, z + 4.55], hex('#3a5f8a'), 1);
  m.caja(x - 0.07, x + 0.07, y + 7, y + 8.4, z + 4.4, z + 4.55, TRONCO);
  m.caja(x - 0.4, x + 0.4, y + 7.7, y + 7.85, z + 4.4, z + 4.55, TRONCO);
}
/** Chimenea de ladrillo de las fábricas viejas. */
function chimenea(m: Malla, [x, y, z]: V): void {
  const L = hex('#b9694a');
  m.caja(x - 1.5, x + 1.5, y - 1, y + 3, z - 1.5, z + 1.5, L);
  torre(m, x, z, 1.15, 0.7, y + 3, y + 19, L, 8);
  torre(m, x, z, 0.95, 0.95, y + 19, y + 19.8, hex('#a35a3f'), 8);
}
/** Secadero de tabaco de la Vega: ladrillo a celosía y tejado a dos aguas. */
function secadero(m: Malla, [x, y, z]: V): void {
  const L = hex('#b5795a');
  m.caja(x - 3.4, x + 3.4, y - 1, y + 5, z - 8, z + 8, L);
  for (const k of [-1, 1]) {
    for (let j = -6.5; j < 7; j += 2.6) for (const h of [1, 3]) {
      const q: V[] = [[x + 3.45 * k, y + h, z + j], [x + 3.45 * k, y + h, z + j + 1.4], [x + 3.45 * k, y + h + 1.2, z + j + 1.4], [x + 3.45 * k, y + h + 1.2, z + j]];
      if (k < 0) m.cuad(q[0], q[1], q[2], q[3], hex('#5e4336'), 1);
      else m.cuad(q[1], q[0], q[3], q[2], hex('#5e4336'), 1);
    }
  }
  m.cuad([x + 3.9, y + 4.9, z + 8.4], [x + 3.9, y + 4.9, z - 8.4], [x, y + 7, z - 8.4], [x, y + 7, z + 8.4], TEJA);
  m.cuad([x - 3.9, y + 4.9, z - 8.4], [x - 3.9, y + 4.9, z + 8.4], [x, y + 7, z + 8.4], [x, y + 7, z - 8.4], TEJA);
  m.tri([x - 3.4, y + 5, z + 8], [x + 3.4, y + 5, z + 8], [x, y + 6.9, z + 8], L);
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
  // Tapia de piedra seca o margen de un bancal, de este punto al siguiente.
  const tapia = (d: number, alto: number, c: Color) => {
    if (d + 3 > s.cabe) return;
    const [a, b] = [s.en(d), s.sigue(d)];
    const sube = (p: V, h: number): V => [p[0], p[1] + h, p[2]];
    m.cuad(sube(a, -0.5), sube(b, -0.5), sube(b, alto), sube(a, alto), c, 0.92);
    m.cuad(sube(b, -0.5), sube(a, -0.5), sube(a, alto), sube(b, alto), c, 0.92);
  };
  // Cada muchos puntos, una cosa grande: `cada` puntos y a partir de cuál.
  const hay = (cada: number, en: number, d: number) => i % cada === en && s.azar(9) < 0.6 && s.cabe > d + 8;
  switch (que) {
    case 'huerta': {
      if (hay(26, 9, 22)) return barraca(m, s.en(22));
      if (hay(52, 30, 30)) return chimenea(m, s.en(30));
      if (Math.abs((i % 26) - 9) < 3) return;
      // Hortalizas en caballones; más allá, naranjos.
      const lechuga = [hex('#7fb04a'), hex('#5f9a45'), hex('#a3bf5a')][Math.floor(i / 9) % 3];
      hilera([8.5, 11, 13.5, 16], ([x, y, z]) => m.copa(x, y + 0.25, z, 0.62, 0, 0.55, lechuga, 5), 0.06);
      if (i % 2 === 0) hilera([24, 31], ([x, y, z], q) => naranjo(m, x, y, z, 1 + q * 0.3, false));
      return;
    }
    case 'arrozal': {
      // La Albufera: tablas de arroz con el agua a la vista, cañas en el borde y barracas.
      if (hay(28, 12, 24)) return barraca(m, s.en(24));
      if (Math.abs((i % 28) - 12) < 3) return;
      const crecido = Math.floor(i / 20) % 3 !== 1;
      hilera(crecido ? [9, 11.5, 14, 17, 20.5, 25] : [9, 14, 20.5], ([x, y, z], q) => m.copa(x, y - 0.1, z, 0.7, 0, 0.7 + q * 0.4, hex(q < 0.5 ? '#7fae3f' : '#9cc24f'), 4), 0.06);
      if (i % 28 > 22) hilera([30], ([x, y, z], q) => m.copa(x, y, z, 0.8, 0, 3 + q * 1.4, hex('#8a9a4a'), 4));
      return;
    }
    case 'desierto':
      // Arena, piedras rojas, matas secas y, cada tanto, uno de los faroles que le dan nombre.
      if (i % 9 === 0) hilera([9.6], ([x, y, z]) => {
        m.caja(x - 0.16, x + 0.16, y - 0.3, y + 4.4, z - 0.16, z + 0.16, hex('#3b342e'));
        m.caja(x - 0.42, x + 0.42, y + 4.4, y + 5.5, z - 0.42, z + 0.42, hex('#ffd98a'));
        m.copa(x, y + 5.5, z, 0.7, 0, 0.6, hex('#3b342e'), 4);
      }, 0);
      suelto(0.3, 13, 46, ([x, y, z], q) => m.copa(x, y - 0.3, z, 1.2 + q * 2.6, 0.2, 1 + q * 3.4, hex(q < 0.5 ? '#b5653c' : '#c67d4c'), 5));
      suelto(0.14, 9, 26, ([x, y, z], q) => m.copa(x, y, z, 0.5 + q * 0.6, 0, 0.6 + q * 0.5, hex('#9a8a4a'), 5));
      return;
    case 'palmeral':
      // Tierra seca y palmeras datileras, unas más altas que otras.
      if (i % 3 === 0) hilera([11, 18, 27], ([x, y, z], q) => palmera(m, x, y, z, 5 + q * 4, q * 6, 6), 0.35);
      suelto(0.12, 9, 30, ([x, y, z], q) => m.copa(x, y, z, 0.6 + q * 0.7, 0, 0.7 + q * 0.6, hex('#8f9a5a'), 5));
      return cortijo();
    case 'vega':
      if (hay(34, 12, 24)) return secadero(m, s.en(24));
      if (Math.abs((i % 34) - 12) < 4) return;
      // Choperas apretadas, cuadros de espárragos y algún granado.
      if (i % 22 < 9) return hilera([15, 20, 25], (p, q) => {
        m.caja(p[0] - 0.13, p[0] + 0.13, p[1] - 0.4, p[1] + 2.6, p[2] - 0.13, p[2] + 0.13, hex('#cfc7b0'));
        m.copa(p[0], p[1] + 3.6, p[2], 1.15, 1.8, 7.5 + q * 2.5, hex(q < 0.5 ? '#9ab84f' : '#8aa84a'), 5);
      }, 0.08);
      hilera([9.5, 12, 14.5], ([x, y, z], q) => m.copa(x, y + 0.1, z, 0.5, 0, 1 + q * 0.4, hex('#6f9a45'), 4), 0.08);
      return cortijo();
    case 'girasol':
      if (i % 30 > 24) return cortijo();
      return hilera(i % 2 ? [9, 13, 18] : [11, 15.5, 22], ([x, y, z], q) => {
        const alto = y + 1.4 + q * 0.3;
        m.copa(x, y - 0.3, z, 0.22, 0, 1.8 + q * 0.3, hex('#6f8f3f'), 3);
        m.copa(x, alto, z, 0.85, 0.12, 0.2, hex('#f2b91f'), 6);
        m.copa(x, alto + 0.1, z, 0.42, 0, 0.2, hex('#6b4326'), 4);
      }, 0.05);
    case 'dehesa':
      if (s.azar(41) < 0.92) tapia(8.4, 0.75, PIZARROSA);
      suelto(0.16, 13, 44, (p, q) => {
        m.caja(p[0] - 0.28, p[0] + 0.28, p[1] - 0.4, p[1] + 1.7, p[2] - 0.28, p[2] + 0.28, TRONCO);
        m.copa(p[0], p[1] + 2.7, p[2], 2.6 + q, 1.1, 1.7 + q * 0.5, ENCINA[Math.floor(q * 3)], 7);
      });
      if (s.azar(43) < 0.12) berrocal(m, s.en(11 + s.azar(44) * 16), 0.8 + s.azar(45) * 1.1);
      if (s.azar(46) < 0.06) res(m, s.en(12 + s.azar(47) * 12), s.azar(48) < 0.6 ? NEGRO : hex('#8a5a3c'));
      return;
    case 'valsain':
      // Pino de Valsaín: tronco pelado, naranja, y la copa arriba.
      hilera([10, 15, 21, 29], ([x, y, z], q) => {
        const g = 1 + q * 0.5;
        m.caja(x - 0.2, x + 0.2, y - 0.5, y + 2.2 * g, z - 0.2, z + 0.2, hex('#8a5f48'));
        m.caja(x - 0.17, x + 0.17, y + 2.2 * g, y + 5.6 * g, z - 0.17, z + 0.17, hex('#d98a4f'));
        m.copa(x, y + 6 * g, z, 1.7 * g, 1.1 * g, 2.4 * g, q < 0.5 ? PINO_BAJO : hex('#5f8a50'), 6);
      }, 0.5);
      if (s.azar(43) < 0.05) berrocal(m, s.en(9.5 + s.azar(44) * 8), 0.8 + s.azar(45) * 0.7);
      return;
    case 'bancal':
      // Terrazas con su margen de piedra, almendros en flor y algarrobos.
      tapia(11, 0.8, hex('#b8a184'));
      tapia(21, 1.1, hex('#ae977a'));
      if (i % 3 === 0) hilera([15, 25, 34], (p, q) => arbol(m, p, 1.4 + q * 0.8, 1.3, q < 0.4 ? hex('#f3d9de') : q < 0.75 ? hex('#5f7a45') : OLIVO[0]), 0.2);
      return cortijo();
    case 'paramo':
      // Arcilla roja en cárcavas, sabinas y algún rebaño.
      if (i % 5 === 0) hilera([30, 42], ([x, y, z], q) => m.copa(x, y - 1, z, 5 + q * 4, 0, 4 + q * 5, hex(q < 0.5 ? '#b8603c' : '#c97a4f'), 6), 0.35);
      suelto(0.2, 9, 26, ([x, y, z], q) => m.copa(x, y + 0.8, z, 0.8 + q * 0.5, 0.9, 2.2 + q * 1.4, hex('#4f6b48'), 6));
      if (s.azar(46) < 0.05) for (const [a, b] of [[0, 0], [1.8, 1.1], [-1.6, 1.6], [0.6, 2.8], [3.2, -0.6]]) {
        const [x, y, z] = s.en(12 + s.azar(47) * 8);
        oveja(m, [x + a, y, z + b]);
      }
      return cortijo(hex('#d9b48a'));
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
      if (hay(46, 20, 20)) return bomboEn(m, ...s.en(20), 0.95);
      if (Math.abs((i % 46) - 20) < 3) return;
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
