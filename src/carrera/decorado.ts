/** La pista y lo que tiene a los lados: cada circuito, con lo suyo. Colores planos, como el autobús. */
import { azar } from '../autobus/azar';
import { ARENA, cara, CIPRES, type Color, FIESTA, hex, Malla, MAR, marcoEn, mezcla, NEGRO, NIEVE, type Ojo, OLIVO, PALMA, PINO, POSTE, RAYA, ROCA, TRONCO, type V } from '../autobus/formas';
import { casa, hito } from '../autobus/hitos';
import { banderita, cuatroAguas, molino, torre } from '../autobus/piezas';
import type { Clima } from '../autobus/ruta';
import { bloque } from '../autobus/urbe';
import { ATAJO, type Clave, MEDIA, PASO, type Pista, TOPE } from './pista';

/** La cámara: a cuánta altura va, cuánto mira hacia abajo y su campo de visión de alto, en grados. */
export const CAMARA = { alto: 8.4, baja: 17, campo: 40 };
/** Puntos de cada trozo. */
export const TROZO = 24;
export const CLIMA: Record<Clave, Clima> = { feria: 'tarde', nieve: 'dia', pueblo: 'dia', playa: 'dia' };
export const FONDO: Record<Clave, { alto: number; color?: string }> = { feria: { alto: 0.7 }, nieve: { alto: 3.4, color: '#c6d0e2' }, pueblo: { alto: 1.2 }, playa: { alto: 0.5 } };

const ruido = (i: number, j: number) => azar((i * 73856093) ^ (j * 19349663))();
const BLANCO = hex('#fbf7ee');
const CREMA = hex('#f3e6c8');
const PIEL = hex('#d99f78');

interface Suelos {
  asfalto: readonly [Color, Color];
  orilla: readonly [Color, Color];
  campo: readonly [Color, Color];
  bordillo: readonly [Color, Color];
}
const SUELOS: Record<Clave, Suelos> = {
  feria: { asfalto: [hex('#756d6c'), hex('#6d6564')], orilla: [hex('#e0b566'), hex('#d8ab5b')], campo: [hex('#d9ad60'), hex('#d1a456')], bordillo: [FIESTA[0], BLANCO] },
  nieve: { asfalto: [hex('#7f8797'), hex('#778090')], orilla: [hex('#e6ecf5'), hex('#dbe3ee')], campo: [NIEVE, hex('#d6deea')], bordillo: [FIESTA[0], BLANCO] },
  pueblo: { asfalto: [hex('#8b8177'), hex('#83796f')], orilla: [hex('#d6cbb6'), hex('#cdc1ab')], campo: [hex('#cdb079'), hex('#c4a66f')], bordillo: [hex('#3f8fc4'), BLANCO] },
  playa: { asfalto: [hex('#77706f'), hex('#6f6867')], orilla: [ARENA[0], ARENA[1]], campo: [ARENA[0], ARENA[1]], bordillo: [hex('#f3c33c'), hex('#2f6f9f')] },
};
/** Separación del centro de cada franja de suelo, de fuera adentro. */
const FRANJAS = [95, 42, 17, TOPE + 0.6, MEDIA + 0.7, MEDIA, 0];

/** Alguien del público: ropa, cabeza y brazos en alto. */
function gente(m: Malla, x: number, z: number, y: number, q: number): void {
  const ropa = FIESTA[Math.floor(q * 97) % 4];
  m.caja(x - 0.3, x + 0.3, y, y + 1.35, z - 0.2, z + 0.2, ropa);
  m.caja(x - 0.2, x + 0.2, y + 1.38, y + 1.82, z - 0.2, z + 0.2, PIEL);
  if (q > 0.5) for (const l of [-1, 1]) m.caja(x + l * 0.42 - 0.08, x + l * 0.42 + 0.08, y + 1.1, y + 2.1, z - 0.08, z + 0.08, ropa);
}
/** Caseta de feria: lona a rayas, frente abierto y gente dentro. */
function caseta(m: Malla, lado: number, d: number, largo: number, q: number): void {
  const raya = [FIESTA[0], FIESTA[3], FIESTA[2]][Math.floor(q * 3)];
  const [f, z0, n] = [lado * (d + 7), -largo / 2, 8];
  const p = largo / n;
  const [a, b] = lado > 0 ? [d, d + 7] : [-d - 7, -d];
  cara(m, lado, d + 6.9, 0, 3.6, z0, z0 + largo, CREMA, 0.86);
  for (const z of [z0, z0 + largo]) {
    m.cuad([a, 0, z], [b, 0, z], [b, 3.6, z], [a, 3.6, z], CREMA, 0.95);
    m.cuad([b, 0, z], [a, 0, z], [a, 3.6, z], [b, 3.6, z], CREMA, 0.8);
  }
  for (let j = 0; j < n; j++) {
    const [u, v, c] = [z0 + j * p, z0 + (j + 1) * p, j % 2 ? raya : BLANCO];
    const [x, medio] = [lado * (d - 0.5), lado * (d + 3.5)];
    const s: [V, V, V, V] = [[x, 3.6, u], [x, 3.6, v], [medio, 5.9, v], [medio, 5.9, u]];
    if (lado > 0) m.cuad(s[0], s[1], s[2], s[3], c);
    else m.cuad(s[1], s[0], s[3], s[2], c);
    const t: [V, V, V, V] = [[f, 3.6, u], [f, 3.6, v], [medio, 5.9, v], [medio, 5.9, u]];
    if (lado > 0) m.cuad(t[1], t[0], t[3], t[2], c);
    else m.cuad(t[0], t[1], t[2], t[3], c);
    // El faldón, en picos.
    cara(m, lado, d - 0.52, 3, 3.6, u, v, c, 1);
  }
  for (const z of [z0, z0 + largo]) {
    const x = lado * (d + 3.5);
    m.tri([a - 0.3, 3.6, z], [b, 3.6, z], [x, 5.9, z], BLANCO, 1);
    m.tri([b, 3.6, z], [a - 0.3, 3.6, z], [x, 5.9, z], BLANCO, 0.85);
  }
  for (const k of [-0.3, 0.05, 0.36]) gente(m, lado * (d + 1.8), k * largo, 0, (q * 7 + k + 1) % 1);
}
function noria(m: Malla, x: number, y: number): void {
  const [cy, r, n] = [y + 17, 14, 14];
  const p = (k: number, q: number, z: number): V => [x + Math.cos((k / n) * Math.PI * 2) * q, cy + Math.sin((k / n) * Math.PI * 2) * q, z];
  for (const l of [-1, 1]) {
    m.cuad([x + l * 9 - 0.5, y - 2, 0], [x + l * 9 + 0.5, y - 2, 0], [x + 0.5, cy, 0], [x - 0.5, cy, 0], FIESTA[2], 1);
  }
  for (let k = 0; k < n; k++) {
    m.cuad(p(k, r, 0.3), p(k + 1, r, 0.3), p(k + 1, r + 0.7, 0.3), p(k, r + 0.7, 0.3), k % 2 ? FIESTA[0] : FIESTA[1], 1);
    const [a, b] = [p(k, r, 0.2), p(k + 0.14, r, 0.2)];
    m.tri([x, cy, 0.2], a, b, RAYA, 1);
    const [gx, gy] = [p(k, r + 0.3, 0)[0], p(k, r + 0.3, 0)[1]];
    m.caja(gx - 1, gx + 1, gy - 2.4, gy - 0.6, -0.8, 1.2, FIESTA[k % 4]);
  }
  m.caja(x - 1.2, x + 1.2, cy - 1.2, cy + 1.2, -0.2, 0.8, FIESTA[0]);
}
/** Carpa redonda a rayas: tiovivo o circo. */
function carpa(m: Malla, x: number, y: number, r: number, c: Color): void {
  const n = 12;
  const p = (k: number, q: number, h: number): V => [x + Math.cos((k / n) * Math.PI * 2) * q, y + h, -Math.sin((k / n) * Math.PI * 2) * q];
  for (let k = 0; k < n; k++) {
    const t = k % 2 ? c : BLANCO;
    m.cuad(p(k, r, -1), p(k + 1, r, -1), p(k + 1, r, r * 0.55), p(k, r, r * 0.55), t);
    m.tri(p(k, r * 1.12, r * 0.55), p(k + 1, r * 1.12, r * 0.55), [x, y + r * 1.25, 0], t);
  }
  m.caja(x - 0.12, x + 0.12, y + r * 1.2, y + r * 1.25 + 2.4, -0.12, 0.12, NEGRO);
  m.tri([x + 0.1, y + r * 1.25 + 1.3, 0.1], [x + 2.2, y + r * 1.25 + 1.85, 0.1], [x + 0.1, y + r * 1.25 + 2.4, 0.1], FIESTA[0], 1);
}
function pino(m: Malla, [x, y, z]: V, g: number): void {
  m.copa(x, y + 1.1, z, g, 0, 2.6, PINO, 5);
  m.copa(x, y + 2.7, z, g * 0.75, 0, 2.6, mezcla(PINO, NIEVE, 0.75), 5);
}
function refugio(m: Malla, x: number): void {
  const MADERA = hex('#8a5a38');
  m.caja(x - 5, x + 5, -1, 2.4, -4, 4, ROCA[0]);
  m.caja(x - 5, x + 5, 2.4, 5, -4, 4, MADERA);
  cuatroAguas(m, x - 6, x + 6, 5, -5, 5, 4, NIEVE);
  for (const k of [-2.6, 0, 2.6]) m.cuad([x + k - 0.7, 2.9, 4.05], [x + k + 0.7, 2.9, 4.05], [x + k + 0.7, 4.3, 4.05], [x + k - 0.7, 4.3, 4.05], hex('#ffe9a8'), 1);
  m.caja(x + 2.6, x + 3.6, 6, 9.4, -1, 0, ROCA[1]);
}
function palmera(m: Malla, [x, y, z]: V, q: number): void {
  const alto = 6 + q * 2.5;
  m.caja(x - 0.2, x + 0.2, y - 0.5, y + alto, z - 0.2, z + 0.2, TRONCO);
  for (let k = 0; k < 7; k++) {
    const g = (k / 7) * Math.PI * 2 + q;
    const [cx, cz] = [Math.cos(g), Math.sin(g)];
    const punta: V = [x + cx * 3, y + alto - 1.1, z + cz * 3];
    const [u, w]: V[] = [[x + cx - cz * 0.5, y + alto + 0.4, z + cz + cx * 0.5], [x + cx + cz * 0.5, y + alto + 0.4, z + cz - cx * 0.5]];
    m.cuad([x, y + alto, z], u, punta, w, PALMA[k % 2], 1);
    m.cuad([x, y + alto, z], w, punta, u, PALMA[k % 2], 0.8);
  }
}
function sombrilla(m: Malla, [x, y, z]: V, c: Color): void {
  m.caja(x - 0.06, x + 0.06, y, y + 2.3, z - 0.06, z + 0.06, POSTE);
  m.copa(x, y + 2, z, 1.8, 0, 0.8, c, 7);
}
/** Guirnalda de lado a lado, por encima de la cámara. */
function guirnalda(m: Malla, farolillos: boolean, i: number): void {
  for (const l of [-1, 1]) m.caja(l * 12.4 - 0.1, l * 12.4 + 0.1, 0, 13, -0.1, 0.1, POSTE);
  const y = (x: number) => 11.2 + (x * x) / 90;
  for (let j = -6; j <= 6; j++) {
    const x = j * 1.9;
    if (farolillos) m.copa(x, y(x), 0, 0.5, 0.5, 0.5, FIESTA[(j + 6 + i) % 4], 5);
    else if ((j + 6 + i) % 4 === 1) banderita(m, x - 0.6, y(x) + 0.3, 1.2);
    else m.tri([x - 0.5, y(x) + 0.3, 0], [x, y(x) - 0.9, 0], [x + 0.5, y(x) + 0.3, 0], FIESTA[(j + 6 + i) % 4], 1);
  }
  for (let j = -6; j < 6; j++) {
    const [a, b] = [j * 2.05, (j + 1) * 2.05];
    m.cuad([a, y(a) + 0.3, 0.02], [b, y(b) + 0.3, 0.02], [b, y(b) + 0.4, 0.02], [a, y(a) + 0.4, 0.02], NEGRO, 1);
  }
}

/** Señal de prohibido el paso, en su poste. */
function prohibido(m: Malla, x: number, r = 1): void {
  const y = 2.6;
  m.caja(x - 0.09, x + 0.09, -0.3, y, -0.09, 0.09, POSTE);
  const p = (k: number, q: number): V => [x + Math.cos((k / 12) * Math.PI * 2) * q, y + Math.sin((k / 12) * Math.PI * 2) * q, 0.1];
  for (let k = 0; k < 12; k++) {
    m.tri(p(k, r), p(k + 1, r), [x, y, 0.1], RAYA, 1);
    m.tri([p(k, r * 0.9)[0], p(k, r * 0.9)[1], 0.13], [p(k + 1, r * 0.9)[0], p(k + 1, r * 0.9)[1], 0.13], [x, y, 0.13], FIESTA[0], 1);
  }
  m.cuad([x - r * 0.62, y - r * 0.17, 0.16], [x + r * 0.62, y - r * 0.17, 0.16], [x + r * 0.62, y + r * 0.17, 0.16], [x - r * 0.62, y + r * 0.17, 0.16], RAYA, 1);
}

export interface Trozo {
  malla: Malla;
  origen: V;
}
/** Un trozo de pista con su campo, punto a punto: se reparte entre varios fotogramas. */
export function* trozoPocoAPoco(c: Pista, n: number): Generator<void, Trozo> {
  const m = new Malla(9000);
  const { clave } = c.circuito;
  const suelos = SUELOS[clave];
  const i0 = n * TROZO;
  const o = c.punto(i0);
  const sitio = (i: number, d: number, alto = 0): V => {
    const p = c.punto(i);
    // Por dentro de la curva el campo no pasa del centro del giro: se doblaría.
    if (p.k * d > 0.8) d = 0.8 / p.k;
    return [p.x + Math.cos(p.rumbo) * d - o.x, p.y + alto - o.y, p.z + Math.sin(p.rumbo) * d - o.z];
  };
  /** Sitio entre punto y punto. */
  const en = (s: number, x: number, alto: number): V => {
    const i = Math.floor(s / PASO);
    const t = s / PASO - i;
    const [a, b] = [sitio(i, x, alto), sitio(i + 1, x, alto)];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  };
  /** Lo que se aparta la valla del centro: por los atajos, más. */
  const valla = (i: number, lado: number): number => c.tope(i * PASO, lado) + 1.4;
  const conAtajo = (i: number, lado: number): boolean => !!c.atajoEn(i * PASO, lado);
  /** Lo que sube o baja el campo en cada franja. */
  const alto = (i: number, j: number, lado: number): number => {
    if (j > 2) return j === 3 ? -0.1 : 0;
    if (j === 2 && conAtajo(i, lado)) return -0.1;
    const ola = [ruido(i >> 2, lado * 7), ruido(i >> 1, lado * 5), 0][j];
    if (clave === 'nieve') return lado > 0 ? [34 + 22 * ola, 13 + 7 * ola, 1.2][j] : [-26 + 10 * ola, -9 + 4 * ola, -1.4][j];
    if (clave === 'playa' && lado < 0) return [-4, -3.2, -0.9][j];
    return [ola * (clave === 'pueblo' ? 12 : 5) - 2, ola * 1.5 - 0.6, -0.3][j];
  };
  const suelo = (i: number, j: number, lado: number): V => sitio(i, FRANJAS[j] * lado, alto(i, j, lado));
  const apoya = (i: number, lado: number, d: number): V => {
    let j = 0;
    while (j < FRANJAS.length - 2 && FRANJAS[j + 1] > d) j++;
    const t = (FRANJAS[j] - d) / (FRANJAS[j] - FRANJAS[j + 1]);
    return sitio(i, d * lado, alto(i, j, lado) + (alto(i, j + 1, lado) - alto(i, j, lado)) * t);
  };
  /** Desde dónde puede verse lo que hay en el punto `i`: la cámara va siempre por el centro de la pista. */
  const ojosDe = (i: number): Ojo[] =>
    [2, 0, 5, -2, 10, 20, 36, 56].map((d) => {
      const e = c.punto(Math.max(0, i - d));
      const atras = Math.min(0, i - d) * PASO;
      const [dx, dz] = [Math.sin(e.rumbo), -Math.cos(e.rumbo)];
      return { x: e.x + dx * atras - o.x, y: e.y + CAMARA.alto - o.y, z: e.z + dz * atras - o.z, dx, dz };
    });
  let suelto = 0;
  for (let i = i0; i < i0 + TROZO; i++) {
    if (i > i0) {
      m.poda(suelto, ojosDe(i - 1));
      yield;
    }
    suelto = m.n;
    const p = c.punto(i);
    const tramo = c.tramoEn(i * PASO);
    /** En el pueblo, un tramo por las calles y otro por el campo. */
    const calle = clave === 'pueblo' && tramo % 2 === 0;
    const marco = (dx = 0) => marcoEn(sitio(i, dx), p.rumbo);
    const dentro = (dx: number, fn: () => void) => {
      m.marco = marco(dx);
      fn();
      m.marco = null;
    };
    for (const lado of [-1, 1]) {
      const mar = clave === 'playa' && lado < 0;
      const tono = [
        mar ? MAR[(i >> 1) % 2] : clave === 'pueblo' ? [hex('#b9a35e'), hex('#c98f5a'), hex('#a9a05a')][Math.floor(ruido(i >> 4, lado * 3) * 3)] : suelos.campo[(i >> 1) % 2],
        mar ? ARENA[i % 2] : suelos.campo[(i >> 1) % 2],
        suelos.orilla[(i >> 1) % 2],
        suelos.orilla[i % 2],
        suelos.bordillo[i % 2],
        suelos.asfalto[(i >> 1) % 2],
      ];
      for (let j = 0; j < FRANJAS.length - 1; j++) {
        const [a, b, d, e] = [suelo(i, j, lado), suelo(i, j + 1, lado), suelo(i + 1, j + 1, lado), suelo(i + 1, j, lado)];
        const luz = j < 2 && !mar ? undefined : 1;
        if (lado < 0) m.cuad(a, b, d, e, tono[j], luz);
        else m.cuad(b, a, e, d, tono[j], luz);
      }
      // La valla: de ahí no se pasa.
      const [a, b] = [sitio(i, lado * valla(i, lado)), sitio(i + 1, lado * valla(i + 1, lado))];
      const s = (q: V, h: number): V => [q[0], q[1] + h, q[2]];
      const tabla = (y0: number, y1: number, col: Color) => (lado < 0 ? m.cuad(s(a, y0), s(b, y0), s(b, y1), s(a, y1), col, 1) : m.cuad(s(b, y0), s(a, y0), s(a, y1), s(b, y1), col, 1));
      if (clave === 'nieve') tabla(-0.4, 1, mezcla(NIEVE, FIESTA[2], i % 2 ? 0.12 : 0.02));
      else if (clave === 'feria') tabla(-0.2, 1.1, i % 2 ? FIESTA[3] : BLANCO);
      else {
        const MADERA = hex('#a87542');
        if (clave === 'pueblo') for (const y of [0.3, 0.95]) tabla(y, y + 0.32, MADERA);
        else tabla(0.55, 0.8, BLANCO);
        if (i % 2 === 0) m.caja(a[0] - 0.13, a[0] + 0.13, a[1] - 0.4, a[1] + 1.4, a[2] - 0.13, a[2] + 0.13, clave === 'pueblo' ? MADERA : BLANCO);
      }
    }
    // Lo pintado en el suelo: manchas y el damero de cada arco.
    for (const h of c.manchas) {
      const [s0, s1] = [Math.max(h.s0, i * PASO), Math.min(h.s1, (i + 1) * PASO)];
      if (s0 >= s1) continue;
      if (h.que === 'corre') {
        m.cuad(en(s0, h.x0, 0.05), en(s0, h.x1, 0.05), en(s1, h.x1, 0.05), en(s1, h.x0, 0.05), hex('#f7d046'), 1);
        const [x, z] = [(h.x0 + h.x1) / 2, (s0 + s1) / 2];
        m.cuad(en(z - 0.8, h.x0 + 0.2, 0.07), en(z + 0.5, x, 0.07), en(z + 1.5, x, 0.07), en(z + 0.2, h.x0 + 0.2, 0.07), FIESTA[0], 1);
        m.cuad(en(z + 0.5, x, 0.07), en(z - 0.8, h.x1 - 0.2, 0.07), en(z + 0.2, h.x1 - 0.2, 0.07), en(z + 1.5, x, 0.07), FIESTA[0], 1);
        continue;
      }
      const c0 = h.que === 'frena' ? (clave === 'feria' ? hex('#e3b45c') : hex('#c9a24a')) : clave === 'nieve' ? hex('#a9dcf2') : hex('#6fc0dd');
      m.cuad(en(s0, h.x0, 0.05), en(s0, h.x1, 0.05), en(s1, h.x1, 0.05), en(s1, h.x0, 0.05), c0, i % 2 ? 1 : 0.95);
      const q = ruido(i, 5);
      m.cuad(en(s0 + 0.6, h.x0 + 1 + q * 2, 0.07), en(s0 + 0.6, h.x0 + 2.8 + q * 2, 0.07), en(s0 + 1.3, h.x0 + 3.2 + q * 2, 0.07), en(s0 + 1.3, h.x0 + 1.4 + q * 2, 0.07), mezcla(c0, BLANCO, 0.55), 1);
    }
    // El atajo: tierra pisada, la señal y la tabla que alguien ha roto para colarse.
    for (const t of c.atajos) {
      const s = i * PASO;
      if (s < t.s0 - PASO || s >= t.s1 + PASO) continue;
      const franja = (x0: number, x1: number, h: number, col: Color) => {
        const [u, v] = t.lado > 0 ? [x0, x1] : [-x1, -x0];
        m.cuad(en(s, u, h), en(s, v, h), en(s + PASO, v, h), en(s + PASO, u, h), col, 1);
      };
      const TIERRA = clave === 'nieve' ? [hex('#a08a72'), hex('#988169')] : [hex('#a9713f'), hex('#a0693a')];
      franja(ATAJO.x0, ATAJO.x1 + 0.6, 0.03, TIERRA[(i >> 1) % 2]);
      for (const x of [10.6, 12.6]) franja(x - 0.3, x + 0.3, 0.05, mezcla(TIERRA[0], NEGRO, 0.28));
      if (s === t.s0) dentro(0, () => {
        prohibido(m, t.lado * 9, 1.1);
        for (const [k, col] of [[0, FIESTA[0]], [1, RAYA], [2, FIESTA[0]]] as [number, Color][]) {
          const q = [9.2 + k * 0.8, 10 + k * 0.8].map((x) => x * t.lado).sort((e, f) => e - f);
          m.caja(q[0], q[1], 1 - k * 0.32, 1.3 - k * 0.32, -0.12, 0.12, col);
        }
      });
    }
    const arco = c.arcos.findIndex((a) => a === i * PASO);
    if (arco >= 0) {
      const meta = arco === c.arcos.length - 1;
      dentro(0, () => {
        for (let f = 0; f < (meta ? 3 : 2); f++) for (let k = 0; k < 16; k++) m.cuad([k - 8, 0.06, -f], [k - 7, 0.06, -f], [k - 7, 0.06, -f - 1], [k - 8, 0.06, -f - 1], (k + f) % 2 ? NEGRO : RAYA, 1);
        const col = meta ? FIESTA[0] : FIESTA[(arco + 1) % 4];
        // Alto: la cámara pasa por debajo.
        for (const l of [-1, 1]) for (let y = 0; y < 12; y += 2) m.caja(l * 10.6 - 0.6, l * 10.6 + 0.6, y, y + 2, -0.6, 0.6, (y / 2) % 2 ? BLANCO : col);
        m.caja(-11.4, 11.4, 12, 15.4, -0.5, 0.5, col);
        for (let k = -11; k < 11; k += 2) m.tri([k, 12, 0.55], [k + 1, 10.9, 0.55], [k + 2, 12, 0.55], (k + 11) % 4 ? BLANCO : FIESTA[1], 1);
      });
      continue;
    }
    const cerca = c.arcos.some((a) => Math.abs(a / PASO - i) < 3);
    if (cerca) {
      // En los arcos se junta el público.
      for (const lado of [-1, 1]) for (let k = 0; k < 4; k++) dentro(0, () => gente(m, lado * (13.4 + (k % 2) * 0.9), -1.5 + k, -0.2, ruido(i, k * lado)));
      continue;
    }
    const q = [ruido(i, -61), ruido(i, 61)];
    /** Por donde va un atajo no se planta nada pegado a la valla. */
    const libre = (lado: number) => !conAtajo(i, lado);
    const paso = libre(-1) && libre(1);
    if (clave === 'feria') {
      if (i % 9 === 4 && paso) dentro(0, () => guirnalda(m, true, i));
      for (const [j, lado] of [-1, 1].entries()) {
        if (i % 4 === (j ? 0 : 2)) {
          if (q[j] < 0.72) dentro(0, () => caseta(m, lado, libre(lado) ? 14 : 17, 13.5, ruido(i, lado * 9)));
          else dentro(0, () => carpa(m, lado * 21, 0, 6, FIESTA[Math.floor(q[j] * 40) % 4]));
        }
        if (i % 46 === (j ? 11 : 34)) dentro(0, () => noria(m, lado * 40, -1));
      }
    } else if (clave === 'nieve') {
      for (const [j, lado] of [-1, 1].entries()) {
        for (const d of [15, 21, 30]) {
          if (d < 16 && !libre(lado)) continue;
          const w = ruido(i, d * lado);
          if (w < (d < 16 ? 0.16 : 0.3)) pino(m, apoya(i, lado, d + w * 8), 1.7 + w * 3);
        }
        if (i % 31 === (j ? 9 : 24)) dentro(0, () => refugio(m, lado * 21));
        if (i % 3 === 0) {
          const [x, y, z] = sitio(i, lado * (valla(i, lado) + 0.3));
          for (let k = 0; k < 3; k++) m.caja(x - 0.1, x + 0.1, y + k * 0.9, y + k * 0.9 + 0.9, z - 0.1, z + 0.1, k % 2 ? POSTE : FIESTA[0]);
        }
      }
      // El telesilla, a la derecha: torres y cables.
      if (i % 12 === 5) {
        const [x, y, z] = apoya(i, 1, 26);
        m.caja(x - 0.35, x + 0.35, y - 1, y + 13, z - 0.35, z + 0.35, hex('#5c6473'));
        m.caja(x - 2.6, x + 2.6, y + 13, y + 13.4, z - 0.3, z + 0.3, hex('#5c6473'));
        m.caja(x - 3, x - 1.4, y + 8.6, y + 9, z - 0.6, z + 0.6, FIESTA[0]);
        m.caja(x - 2.25, x - 2.15, y + 9, y + 13, z - 0.05, z + 0.05, NEGRO);
        gente(m, x - 2.2, z, y + 9, 0.3);
      }
    } else if (clave === 'pueblo') {
      const k = i % 118;
      if (calle) {
        if (i % 8 === 4 && paso) dentro(0, () => guirnalda(m, false, i));
        for (const [j, lado] of [-1, 1].entries()) {
          if (lado < 0 && Math.abs(k - 60) < 5) {
            if (k === 60) dentro(lado * 5, () => hito(m, 'iglesia', lado, false));
            continue;
          }
          if (i % 3 === 1 && q[j] > 0.07) dentro(lado * (libre(lado) ? 6 : 8.5), () => casa(m, lado, 12.1, ruido(i, lado * 57), ruido(i, lado * 59), false, 'color'));
          if (i % 5 === 2 && libre(lado)) dentro(0, () => gente(m, lado * 13.2, 0, -0.1, q[j]));
        }
      } else {
        for (const [j, lado] of [-1, 1].entries()) {
          if (k % 40 === (j ? 10 : 30)) {
            const [x, y, z] = apoya(i, lado, 34);
            molino(m, x, y + 1, z, 1.3);
          } else if (i % 2 === 0)
            for (const d of [16, 25, 35]) {
              if (ruido(i, d * lado) < 0.25) continue;
              const [x, y, z] = apoya(i, lado, d + q[j] * 2);
              m.caja(x - 0.2, x + 0.2, y - 0.4, y + 1.2, z - 0.2, z + 0.2, TRONCO);
              m.copa(x, y + 2.1, z, 1.9 + q[j] * 0.7, 1.1, 1.9, OLIVO[(i + d) % 3]);
            }
          else if (q[j] > 0.86 && libre(lado)) {
            const [x, y, z] = apoya(i, lado, 14.5);
            m.copa(x, y + 1.3, z, 1, 1.3, 7, CIPRES);
          }
        }
      }
    } else {
      // A la izquierda, la arena y el mar; a la derecha, el paseo con sus palmeras y los hoteles.
      const w = ruido(i, 83);
      if (w < 0.62) sombrilla(m, apoya(i, -1, 16 + w * 22), FIESTA[Math.floor(w * 100) % 4]);
      if (w < 0.4) {
        const [x, y, z] = apoya(i, -1, 18.5 + w * 22);
        m.caja(x - 0.5, x + 0.5, y, y + 0.15, z - 1, z + 1, FIESTA[Math.floor(w * 57) % 4]);
      } else if (w > 0.8 && libre(-1)) dentro(0, () => gente(m, -14 - (w - 0.8) * 40, 0, -0.6, w * 5 - 4));
      if (i % 23 === 9) {
        // Un patín de pedales en el agua.
        const [x, , z] = sitio(i, -52);
        const y = suelo(i, 1, -1)[1];
        for (const l of [-1, 1]) m.caja(x + l * 1.3 - 0.4, x + l * 1.3 + 0.4, y, y + 0.7, z - 2.4, z + 2.4, FIESTA[i % 4]);
        m.caja(x - 1.3, x + 1.3, y + 0.7, y + 1, z - 1, z + 1, BLANCO);
      }
      if (i % 5 === 2) palmera(m, sitio(i, valla(i, 1) + 1.4), q[1]);
      if (i % 4 === 0) dentro(0, () => bloque(m, 1, 19, 14.5, ruido(i, 57), ruido(i, 59), false));
      if (i % 29 === 14 && libre(-1)) dentro(0, () => {
        // Chiringuito de cañas.
        torre(m, -17, 0, 0.15, 0.15, -1.4, 3, TRONCO, 4);
        m.caja(-20, -14, -1.2, 0.6, -2, 2, hex('#b98a4e'));
        cuatroAguas(m, -21.2, -12.8, 3, -3.4, 3.4, 2, hex('#d8b25c'));
        gente(m, -13.6, 1, -0.6, 0.8);
      });
    }
  }
  m.poda(suelto, ojosDe(i0 + TROZO - 1));
  return { malla: m, origen: [o.x, o.y, o.z] };
}
