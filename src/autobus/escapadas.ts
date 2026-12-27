/**
 * Lo que se ve camino de Cuenca, de Córdoba y de Santiago. Dibujado mirando fotos de cada sitio. Mismas medidas
 * que en `hitos.ts`: x a la derecha, z hacia quien llega, y hacia arriba, en metros.
 */
import { CAL, type Color, FIESTA, hex, LUZ, type Malla, mezcla, NEGRO, PIEDRA, POSTE, RAYA, TEJA, TRONCO, type V } from './formas';
import { penasco, pueblo } from './costa';
import { almenado, arcos, ARENISCA, casita, cerro, cipres, cuatroAguas, cupula, DORADO, estanque, GRANITO, hueco, LADRILLO, palmera, PIZARRA, torre, ventanas, ventanasLado } from './piezas';

type Dibujo = (m: Malla, lado: number, noche: boolean) => void;
const HUECO = hex('#4f4238');

/** Caja entre dos distancias a la carretera, sea cual sea el lado. */
const entre = (m: Malla, l: number, d0: number, d1: number, y0: number, y1: number, z0: number, z1: number, c: Color) => m.caja(Math.min(l * d0, l * d1), Math.max(l * d0, l * d1), y0, y1, z0, z1, c);
/** Puerta o ventana acabada en medio punto. */
function arcoEn(m: Malla, x: number, a: number, y0: number, y1: number, z: number, c: Color = NEGRO): void {
  hueco(m, x - a, x + a, y0, y1, z, c);
  const p = (k: number): V => [x + Math.cos((k / 5) * Math.PI) * a, y1 + Math.sin((k / 5) * Math.PI) * a, z];
  for (let k = 0; k < 5; k++) m.tri([x, y1, z], p(k), p(k + 1), c, 1);
}
/** Tejado a dos aguas a lo largo, con su hastial de cara. */
function nave(m: Malla, x0: number, x1: number, y: number, z0: number, z1: number, alto: number, pared: Color, teja: Color = TEJA): void {
  const x = (x0 + x1) / 2;
  m.cuad([x1 + 0.4, y - 0.1, z1], [x1 + 0.4, y - 0.1, z0], [x, y + alto, z0], [x, y + alto, z1], teja);
  m.cuad([x0 - 0.4, y - 0.1, z0], [x0 - 0.4, y - 0.1, z1], [x, y + alto, z1], [x, y + alto, z0], teja);
  m.tri([x0, y, z1], [x1, y, z1], [x, y + alto - 0.2, z1], pared);
}
/** Ropa de peregrino: sombrero, mochila y bordón. */
function peregrino(m: Malla, x: number, z: number, c: Color): void {
  for (const k of [-0.13, 0.13]) m.caja(x + k - 0.09, x + k + 0.09, 0, 0.75, z - 0.1 + k, z + 0.1 + k, NEGRO);
  m.caja(x - 0.28, x + 0.28, 0.75, 1.4, z - 0.16, z + 0.16, c);
  m.caja(x - 0.3, x + 0.3, 0.85, 1.55, z + 0.16, z + 0.5, hex('#c8553d'));
  // La vieira, colgada de la mochila.
  hueco(m, x - 0.12, x + 0.12, 1.05, 1.3, z + 0.51, RAYA);
  m.caja(x - 0.16, x + 0.16, 1.42, 1.78, z - 0.16, z + 0.16, hex('#d9a27c'));
  m.caja(x - 0.36, x + 0.36, 1.74, 1.82, z - 0.36, z + 0.36, hex('#b89a63'));
  m.caja(x + 0.5, x + 0.56, 0, 1.75, z - 0.25, z - 0.19, TRONCO);
}
/** Hórreo gallego: largo y estrecho, de piedra, con su cruz. */
function horreo(m: Malla, x: number, z: number): void {
  for (const a of [-1, 1]) for (const b of [-3, 0, 3]) {
    torre(m, x + a, z + b, 0.35, 0.28, -0.5, 1.5, GRANITO, 5);
    m.caja(x + a - 0.55, x + a + 0.55, 1.5, 1.68, z + b - 0.55, z + b + 0.55, PIEDRA);
  }
  m.caja(x - 1.4, x + 1.4, 1.68, 2, z - 3.8, z + 3.8, GRANITO);
  m.caja(x - 1.15, x + 1.15, 2, 4, z - 3.6, z + 3.6, hex('#b9ab98'));
  for (const k of [-1, 1]) for (let q = -3; q < 3; q += 0.5) {
    const f: V[] = [[x + k * 1.17, 2.2, z + q + 0.3], [x + k * 1.17, 2.2, z + q], [x + k * 1.17, 3.8, z + q], [x + k * 1.17, 3.8, z + q + 0.3]];
    if (k > 0) m.cuad(f[0], f[1], f[2], f[3], hex('#6b4a30'), 1);
    else m.cuad(f[1], f[0], f[3], f[2], hex('#6b4a30'), 1);
  }
  nave(m, x - 1.4, x + 1.4, 4, z - 3.9, z + 3.9, 1.1, hex('#b9ab98'));
  m.caja(x - 0.08, x + 0.08, 5, 6, z + 3.6, z + 3.76, GRANITO);
  m.caja(x - 0.3, x + 0.3, 5.5, 5.66, z + 3.6, z + 3.76, GRANITO);
}
/** Palloza: muro redondo de piedra y un sombrero de paja hasta casi el suelo. */
function palloza(m: Malla, x: number, y: number, z: number, g: number): void {
  const P = [hex('#a58a5f'), hex('#93794f'), hex('#b59a6c')];
  torre(m, x, z, 5.2 * g, 5.2 * g, y - 2, y + 2 * g, hex('#9b9184'), 12);
  torre(m, x, z, 6 * g, 3.6 * g, y + 1.7 * g, y + 4.6 * g, P[0], 12);
  torre(m, x, z, 3.6 * g, 0.7 * g, y + 4.6 * g, y + 7 * g, P[2], 12);
  torre(m, x, z, 0.8 * g, 0.2, y + 6.9 * g, y + 7.6 * g, P[1], 7);
  hueco(m, x - 0.6 * g, x + 0.6 * g, y - 0.4, y + 1.7 * g, z + 5.25 * g, HUECO);
}

export const ESCAPADAS = {
  // ---------- De Madrid a Cuenca ----------
  /** Chinchón: la plaza de balcones verdes, con la iglesia encima y la torre del reloj aparte. */
  chinchon(m, l) {
    const verde = hex('#2f8f7a');
    const x = l * 36;
    m.caja(x - 21, x + 21, -1, 0.06, -14, 16, hex('#d9c49a'));
    // Casas con tres galerías: una de frente y otra a lo largo de la calle del fondo.
    const frente = (x0: number, x1: number, z: number) => {
      m.caja(x0, x1, -1, 8.6, z - 6, z, CAL);
      m.cuad([x0 - 0.3, 8.4, z + 1.9], [x1 + 0.3, 8.4, z + 1.9], [x1 + 0.3, 11, z - 3], [x0 - 0.3, 11, z - 3], TEJA);
      for (const y of [2.8, 5.6]) {
        m.caja(x0, x1, y - 0.16, y, z, z + 1.7, hex('#7a5a3c'));
        for (let q = x0; q < x1 - 0.1; q += 0.8) m.caja(q, q + 0.14, y, y + 0.95, z + 1.55, z + 1.66, verde);
        m.caja(x0, x1, y + 0.95, y + 1.1, z + 1.5, z + 1.7, verde);
        ventanas(m, x0, x1, Math.max(2, Math.round((x1 - x0) / 3.4)), [y + 0.05], 2, z + 0.03, HUECO, 0.32);
      }
      for (let q = x0 + 0.1; q < x1 + 0.1; q += 3.4) m.caja(q - 0.12, q + 0.12, 0, 8.4, z + 1.45, z + 1.68, verde);
      ventanas(m, x0, x1, Math.max(2, Math.round((x1 - x0) / 4)), [0], 2.2, z + 0.03, HUECO, 0.4);
    };
    frente(x - 19, x + 19, -12);
    entre(m, l, 55, 61, -1, 8.4, -12, 14, CAL);
    for (const y of [2.8, 5.6]) {
      entre(m, l, 53.4, 55, y - 0.16, y, -12, 14, hex('#7a5a3c'));
      entre(m, l, 53.4, 53.6, y + 0.8, y + 1.1, -12, 14, verde);
      ventanasLado(m, l, 54.97, -11, 13, 6, [y + 0.05], 2, HUECO, 0.32);
    }
    entre(m, l, 53, 61.4, 8.4, 9, -12.4, 14.4, TEJA);
    // La iglesia, blanca y cuadrada, en lo alto.
    cerro(m, x + l * 4, -46, 34, 20, 13, hex('#c2ab74'), 10);
    m.caja(x - 3, x + 13, 12, 33, -60, -38, hex('#efe3c8'));
    nave(m, x - 3, x + 13, 33, -60, -38, 2.4, hex('#efe3c8'));
    arcoEn(m, x + 5, 1.6, 13, 17, -37.95, HUECO);
    disco(m, x + 5, 25.4, -37.95, 1.4, HUECO, 8);
    m.caja(x - 21, x - 16, 6, 28, -42, -37, mezcla(LADRILLO, ARENISCA, 0.45));
    arcoEn(m, x - 18.5, 0.9, 22, 24.6, -36.95, HUECO);
    cuatroAguas(m, x - 21.5, x - 15.5, 28, -42.5, -36.5, 3, TEJA);
  },
  /** Uclés: el monasterio, enorme y dorado, sobre el pueblo. */
  ucles(m, l) {
    const x = l * 58;
    const c = hex('#d9b787');
    const s = hex('#c4a274');
    cerro(m, x, -8, 48, 32, 13, hex('#b8a468'), 11);
    m.caja(x - 20, x + 20, 11, 26, -34, 2, c);
    m.caja(x - 20.5, x + 20.5, 26, 26.8, -34.5, 2.5, s);
    cuatroAguas(m, x - 20.5, x + 20.5, 26.8, -34.5, 2.5, 4, TEJA);
    ventanas(m, x - 19, x + 6, 7, [14, 18, 22], 1.8, 2.05, HUECO, 0.26);
    ventanasLado(m, l, Math.abs(x) - 20.05, -33, 1, 9, [14, 18, 22], 1.8, HUECO, 0.26);
    // La iglesia, con sus dos cuerpos cuadrados y el chapitel detrás.
    m.caja(x + 7, x + 20, 11, 31, 0, 5, c);
    for (const k of [9.5, 17.5]) {
      m.caja(x + k - 2.6, x + k + 2.6, 31, 37, -0.5, 4.8, c);
      hueco(m, x + k - 0.8, x + k + 0.8, 32.5, 35, 4.85, HUECO);
      cuatroAguas(m, x + k - 3, x + k + 3, 37, -0.9, 5.2, 2, PIZARRA);
    }
    arcoEn(m, x + 13.5, 1.4, 11.5, 16, 5.05, HUECO);
    m.tri([x + 10.5, 31, 5], [x + 16.5, 31, 5], [x + 13.5, 34, 5], c);
    torre(m, x + 13.5, -18, 4.6, 4.4, 27, 33, s, 8);
    torre(m, x + 13.5, -18, 4.7, 1, 33, 37, PIZARRA, 8);
    torre(m, x + 13.5, -18, 0.9, 0, 37, 46, PIZARRA, 6);
    pueblo(m, l, x, -8, 44, 37, 0, 6, 2, 9, CAL, TEJA);
    for (const [d, z] of [[-26, 8], [26, 10], [-24, -12]]) cipres(m, x + d, 9, z, 8);
  },
  /** Cuenca: las casas colgadas asomadas a la hoz, y el puente de hierro rojo que la cruza. */
  colgadas(m, l, noche) {
    const R = [hex('#b59a78'), hex('#c9ac86'), hex('#a88f72'), hex('#bfa27e')];
    entre(m, l, 14, 120, -18, -13, -60, 40, hex('#7f9a55'));
    // El farallón, a gajos desiguales.
    for (let k = 0; k < 13; k++) {
      const z = 34 - k * 8;
      const d = 62 + ((k * 5) % 4) * 1.6;
      torre(m, l * (d + 14), z, 17, 15.5 - (k % 3), -16, 14 + ((k * 3) % 4), R[k % 4], 7, k);
    }
    entre(m, l, 68, 120, 8, 13, -76, 40, hex('#a8955f'));
    // Las tres casas, con sus balcones de madera volados.
    const madera = hex('#5b3f2c');
    for (const [z, h, w] of [[13, 13, 5], [3, 16, 5.5], [-8, 12, 5]] as const) {
      const c = mezcla(ARENISCA, CAL, 0.35);
      entre(m, l, 58, 72, 11, 13 + h, z - w, z + w, c);
      cuatroAguas(m, Math.min(l * 57, l * 73), Math.max(l * 57, l * 73), 13 + h, z - w - 0.8, z + w + 0.8, 2.6, TEJA);
      ventanas(m, Math.min(l * 59, l * 71), Math.max(l * 59, l * 71), 3, [15, 19], 1.8, z + w + 0.05, noche ? LUZ : HUECO, 0.3);
      for (let y = 14; y < 11 + h; y += 3.8) {
        entre(m, l, 54.6, 58, y - 0.3, y, z - w + 0.6, z + w - 0.6, madera);
        entre(m, l, 54.6, 54.8, y + 0.9, y + 1.1, z - w + 0.6, z + w - 0.6, madera);
        for (let q = z - w + 0.6; q < z + w - 0.5; q += 1.7) entre(m, l, 54.6, 54.8, y, y + 3.4, q, q + 0.2, madera);
        ventanasLado(m, l, 57.95, z - w + 0.8, z + w - 0.8, 3, [y + 0.1], 2.5, noche ? LUZ : HUECO, 0.5);
      }
    }
    const ocre = hex('#c9764a');
    entre(m, l, 64, 84, 13, 28, -34, -16, ocre);
    entre(m, l, 63.5, 84.5, 28, 28.8, -34.5, -15.5, TEJA);
    ventanasLado(m, l, 63.95, -33, -17, 5, [16, 20, 24], 2, HUECO, 0.32);
    for (let k = 0; k < 5; k++) casita(m, l * (74 + (k % 3) * 9), 13, -44 - k * 7, 4, 3.4, 8 + ((k * 3) % 5), k % 2 ? hex('#e6c79a') : hex('#d99a6a'));
    // El puente de San Pablo, en celosía, sobre dos pilares.
    const rojo = hex('#8f3530');
    const viga = (d0: number, y0: number, d1: number, y1: number, z: number) => {
      const q: V[] = [[l * d0, y0 - 0.22, z], [l * d1, y1 - 0.22, z], [l * d1, y1 + 0.22, z], [l * d0, y0 + 0.22, z]];
      if (l > 0) m.cuad(q[0], q[1], q[2], q[3], rojo, 1);
      else m.cuad(q[1], q[0], q[3], q[2], rojo, 1);
    };
    entre(m, l, 13, 62, 8.6, 9, 24, 27, hex('#a58a6a'));
    for (const y of [5.6, 8.8, 10.2]) entre(m, l, 13, 62, y - 0.15, y + 0.15, 26.8, 27.1, rojo);
    for (let d = 13; d < 61; d += 3.5) {
      viga(d, 5.6, d + 3.5, 8.8, 27.15);
      viga(d, 8.8, d + 3.5, 5.6, 27.15);
      entre(m, l, d, d + 0.2, 8.8, 10.2, 26.9, 27.1, rojo);
    }
    for (const d of [27, 46]) {
      for (const a of [-1.6, 1.6]) {
        entre(m, l, d + a - 0.2, d + a + 0.2, -7, 5.6, 26.6, 27, rojo);
        entre(m, l, d + a - 0.2, d + a + 0.2, -7, 5.6, 24, 24.4, rojo);
      }
      for (let y = -7; y < 4; y += 3.1) {
        viga(d - 1.6, y, d + 1.6, y + 3.1, 27.05);
        viga(d - 1.6, y + 3.1, d + 1.6, y, 27.05);
      }
      entre(m, l, d - 3, d + 3, -17, -7, 23, 28, PIEDRA);
    }
    for (let k = 0; k < 8; k++) m.copa(l * (22 + (k % 4) * 9), -14, 18 - k * 9, 3, 2, 7, hex(k % 2 ? '#5f8a45' : '#7a9a4a'), 6);
  },
  /** La catedral de Cuenca: tres arcos hondos y dos ventanales por los que se ve el cielo. */
  catedralcuenca(m, l) {
    const x = l * 25;
    const c = hex('#d6c6a4');
    const s = hex('#b8a582');
    m.caja(x - 13, x + 13, -1, 0.9, 1, 6, GRANITO);
    m.caja(x - 11, x + 11, 0, 13, -22, 0, c);
    nave(m, x - 9, x + 9, 13, -26, -4, 4, c);
    for (const k of [-6.8, 0, 6.8]) {
      for (const [a, q] of [[2.6, s], [2, mezcla(s, NEGRO, 0.25)], [1.4, NEGRO]] as const) arcoEn(m, x + k, a, 0.9, 5.4, 0.05 + (2.6 - a) * 0.05, q);
      m.tri([x + k - 3.2, 9, 0.06], [x + k + 3.2, 9, 0.06], [x + k, 12.4, 0.06], s, 1);
    }
    for (const k of [-10.6, -3.4, 3.4, 10.6]) {
      m.caja(x + k - 0.7, x + k + 0.7, 0, 20, -0.6, 0.9, c);
      torre(m, x + k, 0.1, 0.8, 0.1, 20, 23, s, 4);
    }
    // El cuerpo alto: rosetón en medio y, a los lados, arcos abiertos.
    m.caja(x - 3, x + 3, 13, 20, -1, 0, c);
    disco(m, x, 16.5, 0.05, 2.2, s);
    disco(m, x, 16.5, 0.1, 1.7, HUECO);
    for (let k = 0; k < 6; k++) disco(m, x + Math.cos(k * 1.047) * 1.1, 16.5 + Math.sin(k * 1.047) * 1.1, 0.15, 0.36, c, 6);
    for (const k of [-7, 7]) arcos(m, x + k - 3.2, 1, 6.4, 13, 20, -0.5, 1, 1.4, c, 13);
    m.caja(x - 11.2, x + 11.2, 20, 20.7, -1.1, 0.2, s);
    m.caja(x - 0.5, x + 0.5, 20.7, 24, -0.8, -0.1, s);
    casita(m, x - l * 17, 0, -6, 3.4, 5, 11, hex('#b9583f'));
  },

  // ---------- De Madrid a Córdoba ----------
  /** Aranjuez: el palacio de ladrillo rosa y piedra blanca, con sus dos cúpulas. */
  aranjuez(m, l) {
    const x = l * 48;
    const L = hex('#d59a7c');
    const v = hex('#7a8890');
    m.caja(x - 30, x + 30, -1, 0.05, -26, 22, hex('#d9c6a0'));
    for (const k of [-15, 15]) m.caja(x + k - 9, x + k + 9, 0, 0.12, 4, 20, hex('#7fa04c'));
    const cuerpo = (x0: number, x1: number, z0: number, z1: number, h: number) => {
      m.caja(x0, x1, -1, h, z0, z1, L);
      m.caja(x0 - 0.3, x1 + 0.3, h, h + 0.7, z0 - 0.3, z1 + 0.3, CAL);
      m.caja(x0 - 0.1, x1 + 0.1, -1, 3.4, z0 - 0.1, z1 + 0.1, hex('#eadfcb'));
    };
    cuerpo(x - 24, x + 24, -26, -14, 10.4);
    for (let k = -22; k < 24; k += 3.1) if (Math.abs(k) > 6) {
      arcoEn(m, x + k, 0.75, 0, 1.9, -13.85, HUECO);
      hueco(m, x + k - 0.9, x + k + 0.9, 4.6, 8.4, -13.95, CAL);
      hueco(m, x + k - 0.6, x + k + 0.6, 4.8, 8, -13.9, v);
      m.caja(x + k + 1.4, x + k + 1.75, 3.4, 10.4, -14, -13.8, CAL);
    }
    cuatroAguas(m, x - 24, x + 24, 11.1, -26, -14, 2.6, PIZARRA);
    // El cuerpo del centro, más alto.
    cuerpo(x - 6, x + 6, -24, -12.4, 14);
    for (const k of [-3.8, 0, 3.8]) {
      arcoEn(m, x + k, 0.95, 0, 2, -12.25, HUECO);
      for (const y of [4.6, 9.6]) hueco(m, x + k - 0.7, x + k + 0.7, y, y + 3.2, -12.35, v);
    }
    for (const k of [-5.6, -1.9, 1.9, 5.6]) m.caja(x + k - 0.25, x + k + 0.25, 3.4, 14, -12.4, -12.1, CAL);
    m.caja(x - 3, x + 3, 14.7, 17, -14, -12.6, CAL);
    m.tri([x - 3, 17, -12.6], [x + 3, 17, -12.6], [x, 18.6, -12.6], CAL);
    for (const k of [-20, 20]) {
      m.caja(x + k - 4.2, x + k + 4.2, 10, 14.4, -24, -15.6, L);
      m.caja(x + k - 4.5, x + k + 4.5, 14.4, 15, -24.3, -15.3, CAL);
      torre(m, x + k, -19.8, 3.4, 3.4, 15, 16.6, CAL, 8);
      cupula(m, x + k, 16.6, -19.8, 3.6, 4, 3.6, PIZARRA, 8, 2);
      torre(m, x + k, -19.8, 0.8, 0.6, 20.4, 22.4, CAL, 6);
      torre(m, x + k, -19.8, 0.7, 0, 22.4, 24.4, PIZARRA, 6);
    }
    // Las alas de arcos, a los dos lados de la plaza.
    entre(m, l, 74, 80, -1, 6.4, -14, 20, L);
    entre(m, l, 73.6, 80.4, 6.4, 7, -14, 20, CAL);
    ventanasLado(m, l, 73.95, -13, 19, 9, [0], 4, HUECO, 0.6);
    for (let k = 0; k < 4; k++) m.copa(l * 19, 4, 16 - k * 9, 2.6, 2.6, 4, hex(k % 2 ? '#4f8a45' : '#5f9a4a'), 7);
  },
  /** Despeñaperros: Los Órganos, paredones de roca en tubos, de pie. */
  organos(m, l) {
    const M = [hex('#5f7f45'), hex('#7a8a55'), hex('#8a8f63')];
    penasco(m, [[l * 96, -14, 66, 78, -10], [l * 96, -14, 52, 62, 14], [l * 100, -16, 38, 48, 30], [l * 104, -18, 20, 28, 44]], M, 13);
    const R = [hex('#a39a8f'), hex('#b8ada0'), hex('#8f877e'), hex('#aaa093')];
    for (let k = 0; k < 24; k++) {
      const f = k % 2;
      const z = 38 - k * 3.6;
      const d = 47 + f * 9 + ((k * 5) % 3) * 2 + Math.abs(k - 12) * 0.5;
      const h = 17 + f * 13 + ((k * 7) % 5) * 2.6 - Math.abs(k - 11) * 0.5;
      torre(m, l * d, z, 3.6, 2.7, -4 + f * 10, h, R[k % 4], 5, k);
      torre(m, l * d, z, 2.7, 0.5, h, h + 3 + (k % 3), R[(k + 1) % 4], 5, k);
    }
    for (let k = 0; k < 16; k++) m.copa(l * (30 + ((k * 5) % 4) * 5), 1 + ((k * 5) % 4) * 1.6, 40 - k * 6, 2 + (k % 3) * 0.6, 0.8, 2.4, hex(k % 3 ? '#4f6f3f' : '#66804a'), 6);
  },
  /** Andújar: el puente romano, de piedra roja, con sus ojos pequeños entre los grandes. */
  andujar(m, l) {
    const c = hex('#b8674a');
    entre(m, l, 13, 120, -9, -6, -44, 34, hex('#d2ba86'));
    estanque(m, Math.min(l * 24, l * 100), Math.max(l * 24, l * 100), -5.9, -44, 34, hex('#8fae9c'));
    const n = 7;
    const x0 = l > 0 ? 18 : -18 - n * 11;
    arcos(m, x0, n, 11, -8, 5, 0, 5, 3.6, c, -9);
    for (let k = 0; k <= n; k++) {
      const x = x0 + k * 11;
      torre(m, x, 2.6, 2, 1.7, -8, -1.4, mezcla(c, PIEDRA, 0.2), 6);
      arcoEn(m, x, 0.7, 0, 2.4, 2.56, HUECO);
    }
    for (const z of [-2.5, 2.2]) m.caja(x0 - 2, x0 + n * 11 + 2, 5, 6.1, z, z + 0.4, c);
    m.caja(x0 - 4, x0 + n * 11 + 4, 4.4, 5, -2.6, 2.6, mezcla(c, CAL, 0.2));
    for (let k = 0; k < 9; k++) m.copa(l * (20 + k * 9), -6, 10 + (k % 3) * 6, 2.4, 0.8, 2.2 + (k % 2), hex(k % 2 ? '#7f9a4a' : '#5f8a45'), 6);
    // El pueblo, al otro lado, con su torre de ladrillo.
    for (let k = 0; k < 12; k++) casita(m, l * (30 + k * 7), 0, -40 - (k % 3) * 6, 3.6, 3, 4.4 + (k % 3), CAL);
    m.caja(l * 66 - 2.4, l * 66 + 2.4, 0, 19, -52, -47, LADRILLO);
    torre(m, l * 66, -49.5, 2, 1.8, 19, 25, LADRILLO, 8);
    torre(m, l * 66, -49.5, 2.1, 0, 25, 29, hex('#8f4a38'), 8);
  },
  /** Montoro: el pueblo blanco en el meandro, con la torre roja de San Bartolomé. */
  montoro(m, l) {
    const x = l * 74;
    const r = hex('#b5573f');
    entre(m, l, 16, 124, -9, -5.6, -54, 44, hex('#b08a5a'));
    estanque(m, Math.min(l * 19, l * 34), Math.max(l * 19, l * 34), -5.4, -54, 44, hex('#6f9a8a'));
    penasco(m, [[x, -8, 42, 48, -8], [x, -8, 36, 42, 4], [x, -8, 26, 32, 13]], [hex('#b0684a'), hex('#a8905a'), hex('#b59a66')], 12);
    pueblo(m, l, x, -8, 36, 16, 3, 14, 4, 11, CAL, TEJA);
    m.caja(x - 7, x + 7, 13, 22, -22, -4, r);
    nave(m, x - 7, x + 7, 22, -22, -4, 3, r);
    arcoEn(m, x, 1.3, 14, 17.4, -3.95, HUECO);
    const t = x - l * 9;
    m.caja(t - 2.8, t + 2.8, 11, 32, -9, -3.4, r);
    for (const k of [-1.2, 1.2]) arcoEn(m, t + k, 0.75, 26.5, 29.4, -3.35, HUECO);
    torre(m, t, -6.2, 2.3, 2.1, 32, 38, r, 8);
    torre(m, t, -6.2, 2.4, 0.3, 38, 42, hex('#8f4a38'), 8);
    // El puente de las Donadas.
    const x0 = l > 0 ? 15 : -15 - 27;
    arcos(m, x0, 3, 9, -8, 2.4, 30, 4, 2.6, hex('#b06a4c'), -9);
  },
  /** Córdoba: la Calahorra, tres torres en una, al pie del puente. */
  calahorra(m, l) {
    const x = l * 27;
    const c = hex('#dcc296');
    const s = hex('#c9ac7c');
    m.caja(x - 15, x + 15, -1, 0.05, -14, 14, hex('#cdbd9c'));
    almenado(m, x - 11, x + 11, -1, 7, -11, 7, s);
    torre(m, x + l * 9, 6, 4.6, 4, -1, 7, s, 10);
    for (const [a, b] of [[-4.6, -1], [4.6, -1], [0, -6]]) almenado(m, x + a - 3.2, x + a + 3.2, 5, 20, b - 4, b + 3.4, c);
    torre(m, x, 1.6, 2.6, 2.6, 5, 20, c, 10);
    for (let k = 0; k < 6; k++) m.caja(x + Math.cos(k * 0.6 + 0.1) * 2.3 - 0.4, x + Math.cos(k * 0.6 + 0.1) * 2.3 + 0.4, 20, 21, 1.6 + Math.sin(k * 0.6 + 0.1) * 2.3 - 0.4, 1.6 + Math.sin(k * 0.6 + 0.1) * 2.3 + 0.4, c);
    for (const a of [-5.6, 5.6]) for (const y of [10, 15]) hueco(m, x + a - 0.25, x + a + 0.25, y, y + 1.6, 2.45, HUECO);
    palmera(m, x - l * 12, 0, 10, 9, 1);
    palmera(m, x - l * 14, 0, 2, 7, 3);
    cipres(m, x + l * 13, 0, 9, 8);
  },
  /** La Mezquita: el muro almenado, la catedral que le nació en medio, la torre y el puente romano delante. */
  mezquita(m, l) {
    const c = hex('#d9b783');
    const s = hex('#c9a46e');
    entre(m, l, 13, 128, -8, -5, -20, 46, hex('#8aa05a'));
    estanque(m, Math.min(l * 14, l * 124), Math.max(l * 14, l * 124), -4.9, -14, 46, hex('#6f9fae'));
    // El puente, cruzando a lo ancho.
    const n = 9;
    const x0 = l > 0 ? 15 : -15 - n * 9;
    arcos(m, x0, n, 9, -7, 3, 22, 5, 3.2, hex('#dcc79c'), -8);
    for (let k = 0; k <= n; k++) torre(m, x0 + k * 9, 24.6, 1.9, 1.5, -7, -0.6, hex('#c4ae84'), 6);
    m.caja(x0 - 2, x0 + n * 9 + 2, 3, 4, 24, 24.5, hex('#dcc79c'));
    for (let k = 0; k < 7; k++) m.copa(l * (22 + k * 12), -5, 8 - (k % 2) * 6, 3, 1, 2.6, hex(k % 2 ? '#5f8a45' : '#7f9f4a'), 6);
    // La Mezquita: larga, baja y con sus naves en tejadillos.
    const [a, b] = [l * 34, l * 98];
    const [i, d] = [Math.min(a, b), Math.max(a, b)];
    almenado(m, i, d, -2, 12, -66, -24, c);
    for (let k = i + 4; k < d - 3; k += 7.4) {
      m.caja(k - 0.8, k + 0.8, -2, 13.4, -24, -22.6, s);
      arcoEn(m, k + 3.7, 1.3, 2, 5.6, -23.9, hex('#a8553f'));
      nave(m, k + 0.9, k + 6.5, 12, -62, -25.5, 1.7, c);
    }
    const x = l * 68;
    m.caja(x - 11, x + 11, 12, 24, -54, -36, c);
    ventanas(m, x - 10, x + 10, 5, [16], 4, -35.95, HUECO, 0.3);
    nave(m, x - 11, x + 11, 24, -54, -36, 3, c);
    for (const k of [-12, -6, 6, 12]) torre(m, x + k, -35, 0.7, 0.1, 12, 26, s, 5);
    torre(m, x, -45, 6, 5.8, 25, 29.5, c, 8);
    torre(m, x, -45, 6.3, 0.6, 29.5, 34.5, PIZARRA, 8);
    m.caja(x - 0.15, x + 0.15, 34, 37.4, -45.1, -44.9, POSTE);
    // La torre campanario.
    const t = l * 42;
    m.caja(t - 4, t + 4, -2, 24, -72, -64, s);
    for (const [y, r] of [[24, 3.4], [31, 2.7], [37, 1.9]]) {
      m.caja(t - r, t + r, y, y + 6.4, -68 - r, -68 + r, c);
      arcoEn(m, t, r * 0.42, y + 1.2, y + 3.6, -67.95 + r, HUECO);
      m.caja(t - r - 0.5, t + r + 0.5, y + 6, y + 6.5, -68.5 - r, -67.5 + r, s);
    }
    cupula(m, t, 43.4, -68, 1.8, 2.6, 1.8, s, 8, 2);
    m.caja(t - 0.2, t + 0.2, 45.8, 48.6, -68.2, -67.8, DORADO);
  },

  // ---------- De León a Santiago ----------
  /** Astorga: el palacio de Gaudí, blanco y con torres de cuento, y la catedral rosada detrás. */
  astorga(m, l) {
    const x = l * 27;
    const c = hex('#e6e0d2');
    const s = hex('#cfc8b8');
    m.caja(x - 14, x + 14, -1, 0.05, -14, 13, hex('#7fa04c'));
    for (let q = -13; q < 14; q += 5.2) m.caja(x + q - 0.5, x + q + 0.5, 0, 2.6, 11.4, 12.4, ARENISCA);
    m.caja(x - 13, x + 13, 0, 1, 11.7, 12.1, ARENISCA);
    m.caja(x - 7, x + 7, -1, 16, -9, 4, c);
    cuatroAguas(m, x - 7, x + 7, 16, -9, 4, 5, PIZARRA);
    // Cuatro torres redondas en las esquinas y un pabellón picudo en cada cara.
    for (const [a, b, h] of [[-7.4, 4.4, 21], [7.4, 4.4, 21], [-7.4, -9.4, 19], [7.4, -9.4, 19]]) {
      torre(m, x + a, b, 2.5, 2.3, -1, h, c, 10);
      torre(m, x + a, b, 2.7, 2.7, h - 0.8, h, s, 10);
      torre(m, x + a, b, 2.4, 0, h, h + 9, PIZARRA, 10);
      for (const y of [4, 9, 14]) hueco(m, x + a - 0.4, x + a + 0.4, y, y + 2.6, b + 2.5, HUECO);
    }
    m.caja(x - 2.6, x + 2.6, -1, 18, 3, 6.4, c);
    m.tri([x - 3, 18, 6.45], [x + 3, 18, 6.45], [x, 23.6, 6.45], c);
    m.cuad([x + 3, 18, 6.4], [x + 3, 18, -2], [x, 23.6, -2], [x, 23.6, 6.4], PIZARRA);
    m.cuad([x - 3, 18, -2], [x - 3, 18, 6.4], [x, 23.6, 6.4], [x, 23.6, -2], PIZARRA);
    torre(m, x, 6.6, 3.6, 3.6, 5.6, 6.8, s, 10);
    for (const [a, q] of [[2.3, s], [1.6, HUECO]] as const) arcoEn(m, x, a, 0, 2.2, a > 2 ? 6.5 : 6.55, q);
    for (const k of [-1.3, 0, 1.3]) for (const y of [8, 13]) arcoEn(m, x + k, 0.4, y, y + 2.6, 6.46, HUECO);
    ventanasLado(m, l, Math.abs(x) - 7.05, -7, 2, 3, [3, 8, 12.4], 2.6, HUECO, 0.3);
    // La catedral.
    const r = hex('#cf9472');
    const y = l * 52;
    m.caja(y - 9, y + 9, -1, 15, -38, -20, r);
    nave(m, y - 9, y + 9, 15, -38, -20, 4, r);
    for (const [k, q] of [[-8, r], [8, hex('#c98a68')]] as const) {
      m.caja(y + k - 3, y + k + 3, -1, 27, -22, -16, q);
      for (const h of [15, 21]) for (const j of [-1.3, 1.3]) arcoEn(m, y + k + j, 0.6, h, h + 2.6, -15.95, HUECO);
      torre(m, y + k, -19, 2.4, 2.2, 27, 30, q, 8);
      torre(m, y + k, -19, 2.5, 0, 30, 37, PIZARRA, 8);
    }
  },
  /** Ponferrada: el castillo de los Templarios, con sus torres de cuento. */
  ponferrada(m, l) {
    const x = l * 34;
    const c = [hex('#b3a48c'), hex('#a3947c'), hex('#c2b398')];
    cerro(m, x, -6, 34, 25, 4.5, hex('#8fae55'), 11);
    const redonda = (tx: number, tz: number, r: number, h: number, t: Color) => {
      torre(m, tx, tz, r, r * 0.95, 2, h, t, 11);
      // El vuelo de los matacanes y las almenas en punta.
      torre(m, tx, tz, r * 0.95, r * 1.2, h, h + 1.4, mezcla(t, NEGRO, 0.18), 11);
      torre(m, tx, tz, r * 1.2, r * 1.2, h + 1.4, h + 2.6, t, 11);
      for (let k = 0; k < 7; k++) torre(m, tx + Math.cos(k * 0.9) * r * 1.02, tz + Math.sin(k * 0.9) * r * 1.02, 0.55, 0.1, h + 2.6, h + 4.4, t, 4);
    };
    almenado(m, x - 20, x + 20, 1, 11, -22, -2, c[1]);
    almenado(m, x + l * 6 - 6, x + l * 6 + 6, 4, 19, -20, -10, c[0]);
    m.caja(x - 3.4, x + 3.4, 3, 12.4, -2, 4.6, c[2]);
    for (let k = -3; k < 3.4; k += 1.5) torre(m, x + k, 4.2, 0.5, 0.1, 13.4, 15, c[2], 4);
    m.caja(x - 3.6, x + 3.6, 12.4, 13.4, -2, 5.1, c[0]);
    arcoEn(m, x, 1.6, 3.6, 7, 4.65, NEGRO);
    redonda(x - 5.8, 4, 2.9, 13, c[0]);
    redonda(x + 5.8, 4, 2.9, 13, c[2]);
    redonda(x - l * 10, -4, 2.6, 19, c[1]);
    redonda(x + l * 19, -1, 3, 12, c[0]);
    redonda(x - l * 19, 0, 3, 13, c[2]);
    // Las banderas.
    for (const k of [-5.8, 5.8]) {
      m.caja(x + k - 0.08, x + k + 0.08, 15, 21, 3.9, 4.1, POSTE);
      if (k < 0) for (const [y, h, t] of [[19, 0.4, FIESTA[0]], [19.4, 0.8, FIESTA[1]], [20.2, 0.4, FIESTA[0]]] as const) hueco(m, x + k + 0.1, x + k + 2.2, y, y + h, 4, t);
      else hueco(m, x + k + 0.1, x + k + 2.2, 19, 20.6, 4, hex('#a8324a'));
    }
  },
  /** O Cebreiro: pallozas de paja y casas de pizarra, con nieve alrededor. */
  cebreiro(m, l) {
    m.caja(Math.min(l * 9, l * 40), Math.max(l * 9, l * 40), -3, 0.1, -16, 16, hex('#cfc8bd'));
    palloza(m, l * 17, 0.2, 6, 1);
    palloza(m, l * 30, 0.4, -6, 0.85);
    const p = hex('#8f877c');
    m.caja(l * 17 - 4, l * 17 + 4, -1, 6, -17, -9, p);
    nave(m, l * 17 - 4, l * 17 + 4, 6, -17, -9, 2.6, p, PIZARRA);
    ventanas(m, l * 17 - 3.4, l * 17 + 3.4, 3, [1.2, 3.8], 1.2, -8.95, hex('#7a3f32'), 0.36);
    m.caja(l * 17 - 3, l * 17 - 1.8, 7, 10, -13.6, -12.4, p);
    m.caja(l * 17 - 3.3, l * 17 - 1.5, 10, 10.3, -13.9, -12.1, PIZARRA);
    peregrino(m, l * 8.6, 11, hex('#3f8fc4'));
    peregrino(m, l * 9.6, 13, hex('#e0a03c'));
  },
  /** Portomarín: la iglesia que parece un castillo, con su rosetón. */
  portomarin(m, l) {
    const x = l * 23;
    const c = hex('#c9beaa');
    const s = hex('#a99f8e');
    m.caja(x - 12, x + 12, -1, 0.4, -2, 11, hex('#cbc3b4'));
    m.caja(x - 7, x + 7, -1, 21, -26, 0, c);
    for (let q = -7; q < 6.6; q += 2.3) m.caja(x + q, x + q + 1.4, 21, 22.6, -1, 0, c);
    for (const a of [-7, 6]) for (let q = -25; q < -2; q += 2.6) m.caja(x + a, x + a + 1, 21, 22.6, q, q + 1.5, c);
    for (const k of [-5.6, 5.6]) m.caja(x + k - 1.4, x + k + 1.4, -1, 21, 0, 0.7, s);
    // Un arco enorme, el rosetón dentro y la puerta de tres vueltas.
    arcoEn(m, x, 4, 7, 14.4, 0.04, s);
    disco(m, x, 14, 0.1, 3, c);
    disco(m, x, 14, 0.16, 2.6, HUECO);
    for (let k = 0; k < 8; k++) disco(m, x + Math.cos(k * 0.785) * 1.75, 14 + Math.sin(k * 0.785) * 1.75, 0.22, 0.55, hex('#8fb0b8'), 6);
    disco(m, x, 14, 0.22, 0.7, c, 8);
    for (const [a, q] of [[2.7, c], [2.1, s], [1.4, hex('#3f7a5f')]] as const) arcoEn(m, x, a, 0.4, 4, 0.3 - a * 0.03, q);
    ventanasLado(m, l, Math.abs(x) - 7.05, -25, -1, 5, [2], 12, s, 0.5);
    ventanasLado(m, l, Math.abs(x) - 7.1, -25, -1, 5, [8], 3, HUECO, 0.16);
    // Cruceiro.
    torre(m, x - l * 10.5, 7, 1.4, 1.2, 0, 0.9, GRANITO, 8);
    m.caja(x - l * 10.5 - 0.2, x - l * 10.5 + 0.2, 0.9, 5.4, 6.8, 7.2, GRANITO);
    m.caja(x - l * 10.5 - 0.9, x - l * 10.5 + 0.9, 5.6, 6, 6.8, 7.2, GRANITO);
    m.caja(x - l * 10.5 - 0.2, x - l * 10.5 + 0.2, 5.4, 6.9, 6.8, 7.2, GRANITO);
  },
  /** El Camino en Galicia: peregrinos en fila, el mojón de la concha y un hórreo en el prado. */
  peregrinos(m, l) {
    horreo(m, l * 19, -4);
    for (const [k, c] of [['#3f8fc4', 0], ['#4fa15a', 1], ['#d8453b', 2], ['#8a5fb0', 3]] as const) peregrino(m, l * (7.9 + (c % 2) * 0.7), 9 - c * 3.4, hex(k));
    m.caja(l * 9.6 - 0.35, l * 9.6 + 0.35, -0.5, 1.5, 12.6, 13, GRANITO);
    hueco(m, l * 9.6 - 0.24, l * 9.6 + 0.24, 0.95, 1.4, 13.03, hex('#2f62ad'));
    m.tri([l * 9.6 - 0.18, 1.32, 13.05], [l * 9.6, 1.02, 13.05], [l * 9.6 + 0.18, 1.32, 13.05], FIESTA[1], 1);
    // La flecha amarilla.
    hueco(m, l * 9.6 - 0.05, l * 9.6 + 0.05, 0.3, 0.62, 13.05, FIESTA[1]);
    m.tri([l * 9.6 - 0.18, 0.6, 13.05], [l * 9.6 + 0.18, 0.6, 13.05], [l * 9.6, 0.84, 13.05], FIESTA[1], 1);
    for (const [d, z, h] of [[27, 8, 12], [31, -2, 14], [26, -14, 11], [34, 10, 13]]) {
      // Eucaliptos: tronco largo y pelado.
      m.caja(l * d - 0.18, l * d + 0.18, -0.5, h * 0.6, z - 0.18, z + 0.18, hex('#d3c4ac'));
      m.copa(l * d, h * 0.75, z, 1.9, h * 0.16, h * 0.32, hex('#6f9a78'), 6);
    }
  },
  /** Santiago: las dos torres del Obradoiro, la escalera, la cúpula y la torre del Reloj. */
  santiago(m, l) {
    const x = l * 42;
    const c = hex('#b8a98c');
    const s = hex('#9f927a');
    m.caja(x - 26, x + 26, -1, 0.05, 2, 26, hex('#cfc7b8'));
    m.caja(x - 9, x + 9, -1, 15, -40, 0, c);
    nave(m, x - 9, x + 9, 15, -40, -4, 4, c);
    for (const k of [-19, 19]) {
      m.caja(x + k - 10, x + k + 10, -1, 10, -14, -1, s);
      m.cuad([x + k - 10.3, 9.8, -0.7], [x + k + 10.3, 9.8, -0.7], [x + k + 10.3, 12, -8], [x + k - 10.3, 12, -8], TEJA);
      ventanas(m, x + k - 9, x + k + 9, 7, [6], 2.4, -0.95, HUECO, 0.34);
      ventanas(m, x + k - 9, x + k + 9, 4, [1], 2, -0.95, HUECO, 0.24);
    }
    // La escalera doble.
    m.caja(x - 7, x + 7, 0, 3.4, 0, 5, c);
    for (const k of [-1, 1]) {
      const q: V[] = [[x + k * 8.4, 0, 5.1], [x + k * 0.6, 3.6, 5.1], [x + k * 0.6, 4.4, 5.1], [x + k * 8.4, 0.9, 5.1]];
      if (k < 0) m.cuad(q[0], q[1], q[2], q[3], mezcla(c, CAL, 0.4), 1);
      else m.cuad(q[1], q[0], q[3], q[2], mezcla(c, CAL, 0.4), 1);
    }
    arcoEn(m, x, 1.2, 0, 1.6, 5.06, HUECO);
    // El centro: dos ventanales y el Apóstol arriba.
    m.caja(x - 4.6, x + 4.6, 3, 25, -2, 2.4, c);
    for (const [y, h] of [[4, 3.4], [10.5, 8]]) {
      arcoEn(m, x, 2, y, y + h, 2.45, hex('#6f8794'));
      for (const k of [-3.6, 3.6]) m.caja(x + k - 0.4, x + k + 0.4, y, y + h + 2, 2.4, 3, mezcla(c, CAL, 0.25));
    }
    m.caja(x - 3, x + 3, 25, 29, -1, 1.8, c);
    arcoEn(m, x, 1, 25.6, 27.4, 1.85, HUECO);
    torre(m, x, 0.4, 2.4, 0, 29, 33, c, 4);
    for (const k of [-4, 4]) torre(m, x + k, 1, 0.6, 0, 25, 30, s, 4);
    const campanario = (tx: number, tz: number, a: number, y0: number, h: number) => {
      m.caja(tx - a, tx + a, -1, y0, tz - a, tz + a, c);
      for (let y = 5; y < y0 - 3; y += 6) hueco(m, tx - 0.6, tx + 0.6, y, y + 2.6, tz + a + 0.05, HUECO);
      m.caja(tx - a - 0.5, tx + a + 0.5, y0, y0 + 0.7, tz - a - 0.5, tz + a + 0.5, mezcla(c, CAL, 0.25));
      m.caja(tx - a * 0.86, tx + a * 0.86, y0 + 0.7, y0 + h, tz - a * 0.86, tz + a * 0.86, c);
      for (const k of [-0.4, 0.4]) arcoEn(m, tx + k * a, a * 0.24, y0 + 2, y0 + h - 2.4, tz + a * 0.86 + 0.05, HUECO);
      ventanasLado(m, l, Math.abs(tx) - a * 0.86 - 0.05, tz - a * 0.7, tz + a * 0.7, 2, [y0 + 2], h - 3.6, HUECO, 0.5);
      for (const [j, i] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) torre(m, tx + j * a * 0.9, tz + i * a * 0.9, 0.5, 0, y0 + h, y0 + h + 3.6, s, 4);
      torre(m, tx, tz, a * 0.7, a * 0.62, y0 + h, y0 + h + 4.4, c, 8);
      arcoEn(m, tx, a * 0.2, y0 + h + 0.8, y0 + h + 2.6, tz + a * 0.68, HUECO);
      cupula(m, tx, y0 + h + 4.4, tz, a * 0.66, 2.6, a * 0.66, s, 8, 2);
      torre(m, tx, tz, 0.7, 0.4, y0 + h + 6.8, y0 + h + 9, c, 6);
      m.caja(tx - 0.12, tx + 0.12, y0 + h + 9, y0 + h + 11.4, tz - 0.12, tz + 0.12, POSTE);
    };
    campanario(x - 7.6, 0, 3.1, 26, 8);
    campanario(x + 7.6, 0, 3.1, 26, 8);
    // Detrás, el cimborrio; y a un lado, la torre del Reloj, sola.
    torre(m, x + l * 4, -34, 4.6, 4.4, 17, 24, c, 8);
    cupula(m, x + l * 4, 24, -34, 4.4, 4.6, 4.4, s, 8, 2);
    torre(m, x + l * 4, -34, 0.9, 0.5, 28.4, 32, c, 6);
    campanario(x - l * 22, -30, 3.4, 22, 9);
    cuatroAguas(m, x - l * 13 - 2.6, x - l * 13 + 2.6, 17, -30, -24.8, 7, s);
    m.caja(x - l * 13 - 2.6, x - l * 13 + 2.6, -1, 17, -30, -24.8, c);
    peregrino(m, x - l * 12, 14, hex('#3f8fc4'));
    peregrino(m, x - l * 10.6, 13, hex('#4fa15a'));
  },
} satisfies Record<string, Dibujo>;

/** Disco plano mirando a quien llega: rosetones y relojes. */
function disco(m: Malla, x: number, y: number, z: number, r: number, c: Color, n = 12): void {
  for (let k = 0; k < n; k++) {
    const [a, b] = [(k / n) * Math.PI * 2, ((k + 1) / n) * Math.PI * 2];
    m.tri([x, y, z], [x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], c, 1);
  }
}

/** Puntos de carretera a cada lado en los que no caben casas ni árboles. */
export const HUECO_ESCAPADAS: Record<keyof typeof ESCAPADAS, number> = {
  chinchon: 8, ucles: 9, colgadas: 14, catedralcuenca: 5,
  aranjuez: 11, organos: 8, andujar: 12, montoro: 10, calahorra: 6, mezquita: 14,
  astorga: 10, ponferrada: 10, cebreiro: 4, portomarin: 5, peregrinos: 4, santiago: 14,
};
