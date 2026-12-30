/**
 * Lo que se ve camino de Barcelona, de Toledo y de Teruel, además de lo de siempre. Dibujado mirando fotos de
 * cada sitio. Mismas medidas que en `hitos.ts`: x a la derecha, z hacia quien llega, y hacia arriba, en metros.
 */
import { AZUL, CAL, CIPRES, type Color, FIESTA, hex, LUZ, type Malla, mezcla, NEGRO, PIEDRA, POSTE, TEJA, type V } from './formas';
import { almenado, arcos, ARENISCA, casita, cerro, cipres, cuatroAguas, cupula, DORADO, estanque, GRANITO, hueco, LADRILLO, palmera, PIZARRA, torre, ventanas, ventanasLado } from './piezas';

type Dibujo = (m: Malla, lado: number, noche: boolean) => void;
const TOSTADA = hex('#c4a274');

/** Caja entre dos distancias a la carretera, sea cual sea el lado. */
const entre = (m: Malla, l: number, d0: number, d1: number, y0: number, y1: number, z0: number, z1: number, c: Color) => m.caja(Math.min(l * d0, l * d1), Math.max(l * d0, l * d1), y0, y1, z0, z1, c);
/** Pinos y matas de una ladera. */
function matas(m: Malla, l: number, d: number, r: number, y: number, n: number): void {
  for (let k = 0; k < n; k++) {
    const a = -0.5 + (k / n) * Math.PI * 1.25;
    const g = 1.3 + ((k * 7) % 4) * 0.4;
    m.copa(l * (d - Math.sin(a) * r), y - ((k * 5) % 3) * 1.6, Math.cos(a) * r - 8, g, 0.4, g * 1.4, k % 3 ? hex('#5f7a45') : CIPRES, 5);
  }
}

export const TIERRAS = {
  // ---------- De Valencia a Barcelona ----------
  /** Tarragona, saliendo: el castillo de Tamarit, en una roca metida en la playa. */
  tamarit(m, l) {
    const x = l * 46;
    const R = hex('#c98f55');
    torre(m, x, -4, 27, 24, -8, 3, R, 11);
    torre(m, x, -4, 22, 18, 3, 6.5, hex('#8f9a58'), 11);
    for (let k = 0; k < 11; k++) m.copa(x - l * Math.sin(k * 0.5 - 1) * 19, 5, -4 + Math.cos(k * 0.5 - 1) * 19, 2.6, 0.8, 2.4, k % 2 ? hex('#4f7a45') : hex('#5f8a4a'), 6);
    const c = hex('#d8b784');
    const v = hex('#6b5848');
    m.caja(x - 11, x + 5, 4, 17, -14, 0, c);
    m.caja(x - 11.5, x + 5.5, 17, 17.7, -14.5, 0.5, mezcla(c, CAL, 0.3));
    ventanas(m, x - 10, x + 4, 5, [7.5, 12.5], 2, 0.05, v, 0.32);
    ventanasLado(m, l, Math.abs(x) - (l > 0 ? 11 : 5) - 0.05, -13, -1, 4, [7.5, 12.5], 2, v, 0.32);
    // La torre, más alta y con tejadillo.
    m.caja(x + 5, x + 11, 4, 25, -8, -1, mezcla(c, ARENISCA, 0.4));
    ventanas(m, x + 5.6, x + 10.4, 2, [12, 18, 22], 1.5, -0.95, v, 0.36);
    cuatroAguas(m, x + 4.4, x + 11.6, 25, -8.6, -0.4, 2.4, TEJA);
    almenado(m, x - 17, x - 11, 4, 11, -10, 2, c);
  },
  /** Sitges: la iglesia rosada sobre el espigón, con la torre alta de ocho lados y la baja del reloj. */
  sitges(m, l) {
    const x = l * 44;
    entre(m, l, 22, 78, -6, 3, -26, 12, hex('#b98a5a'));
    const c = hex('#dba36e');
    m.caja(x - 5.5, x + 5.5, 2, 15, -20, 4, c);
    m.tri([x - 5.5, 15, 4], [x + 5.5, 15, 4], [x, 18, 4], c);
    m.cuad([x + 5.8, 14.9, 4], [x + 5.8, 14.9, -20], [x, 18.1, -20], [x, 18.1, 4], TEJA);
    m.cuad([x - 5.8, 14.9, -20], [x - 5.8, 14.9, 4], [x, 18.1, 4], [x, 18.1, -20], TEJA);
    hueco(m, x - 1.2, x + 1.2, 3, 7, 4.05);
    torre(m, x, 3.2, 1.4, 1.4, 10.4, 13.2, NEGRO, 8);
    // La torre buena.
    const t = x + l * 7.5;
    torre(m, t, 0, 3, 2.8, 2, 23, mezcla(c, ARENISCA, 0.4), 8);
    torre(m, t, 0, 3.3, 3.3, 23, 23.7, CAL, 8);
    for (let k = 0; k < 8; k++) torre(m, t + Math.cos(k * 0.785) * 2.3, Math.sin(k * 0.785) * 2.3, 0.4, 0.4, 23.7, 28, c, 4);
    torre(m, t, 0, 1.5, 1.5, 23.7, 28, NEGRO, 6);
    torre(m, t, 0, 3, 2.9, 28, 28.8, c, 8);
    cupula(m, t, 28.8, 0, 2.7, 3.4, 2.7, hex('#c98f5c'), 8, 2);
    m.caja(t - 0.1, t + 0.1, 32, 34.6, -0.1, 0.1, POSTE);
    // Y la del reloj, roja, con su campana al aire.
    const q = x - l * 7.5;
    m.caja(q - 2.6, q + 2.6, 2, 18, -2, 3.4, c);
    torre(m, q, 0.7, 2.7, 2.4, 18, 21, hex('#c4603f'), 6);
    torre(m, q, 0.7, 0.9, 0, 21, 24.5, hex('#4a4440'), 5);
    torre(m, q, 3.5, 0.9, 0.9, 13.6, 15.4, CAL, 8);
    for (let k = 0; k < 6; k++) casita(m, l * (62 + (k % 3) * 6), 2.4, 2 - Math.floor(k / 3) * 12, 3, 3.4, 6 + (k % 3), k % 2 ? CAL : hex('#efe0c4'));
    for (const d of [25, 31]) palmera(m, l * d, 3, 8, 6.5, d);
  },
  /** Barcelona: Colón en lo alto de su columna, señalando. */
  colom(m, l) {
    const x = l * 21;
    const h = hex('#4f5650');
    torre(m, x, 0, 9, 9, -1, 0.9, hex('#cfc5b2'), 14);
    torre(m, x, 0, 5.4, 5, 0.9, 4.6, hex('#b8a98f'), 8);
    torre(m, x, 0, 3.2, 2.6, 4.6, 9.6, hex('#a89a82'), 8);
    for (let k = 0; k < 4; k++) {
      const a = 0.8 + (k * Math.PI) / 2;
      m.copa(x + Math.cos(a) * 4, 5.8, Math.sin(a) * 4, 0.9, 1.4, 2.6, h, 5);
      m.caja(x + Math.cos(a) * 7 - 0.6, x + Math.cos(a) * 7 + 0.6, 0.9, 2.6, Math.sin(a) * 7 - 1.4, Math.sin(a) * 7 + 1.4, h);
    }
    torre(m, x, 0, 1.4, 1.2, 9.6, 30, h, 10);
    for (const y of [13, 21]) torre(m, x, 0, 1.6, 1.6, y, y + 0.7, DORADO, 10);
    torre(m, x, 0, 1.3, 2.3, 30, 32.4, h, 8);
    torre(m, x, 0, 1.2, 1.2, 32.4, 34.2, hex('#8a7a52'), 8);
    // El almirante, con el brazo hacia el mar.
    m.caja(x - 0.6, x + 0.6, 34.2, 38.2, -0.5, 0.5, h);
    m.copa(x, 38.8, 0, 0.55, 0.6, 0.6, h, 6);
    m.caja(Math.min(x, x + l * 2.8), Math.max(x, x + l * 2.8), 37, 37.5, -0.2, 0.2, h);
    for (const [d, z] of [[-9.5, 6], [10, 4], [9, -9]]) palmera(m, x + d, 0, z, 8, z);
  },
  /** La torre Glòries: un proyectil de lamas de cristal, rojo por abajo y azul por arriba. */
  glories(m, l, noche) {
    const x = l * 34;
    const n = 14;
    const C = [hex('#c4553f'), hex('#b5684f'), hex('#7f8f96'), hex('#6f9aa8'), hex('#5f8fae'), hex('#7fb0bc')];
    const alto = 50;
    const radio = (t: number) => 7.6 * (t < 0.55 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.55) / 0.45) ** 2)));
    const p = (j: number, f: number): V => {
      const [a, t] = [(j / n) * Math.PI * 2, f / 15];
      return [x + Math.cos(a) * radio(t), t * alto, -Math.sin(a) * radio(t)];
    };
    for (let f = 0; f < 15; f++) for (let j = 0; j < n; j++) {
      const q = (j * 7 + f * 11 + ((j * f) % 5)) % 6;
      const c = noche && q % 3 === 0 ? LUZ : C[Math.min(5, Math.max(0, Math.floor(f / 3.2) + (q === 0 ? -1 : q === 5 ? 1 : 0)))];
      m.cuad(p(j, f), p(j + 1, f), p(j + 1, f + 1), p(j, f + 1), c);
    }
    torre(m, x, 0, 13, 13, -1, 0.3, hex('#c9c2b6'), 14);
    m.cuad([x - 7, 3.4, 11], [x + 7, 3.4, 11], [x + 7, 4.6, 6], [x - 7, 4.6, 6], hex('#5f6a72'), 1);
    hueco(m, x - 3.4, x + 3.4, 0, 3.4, 7.75, noche ? LUZ : NEGRO);
    for (const [d, z] of [[-11, 6], [11, 7], [-11, -6]]) m.copa(x + d, 3.4, z, 2.4, 1.8, 2.4, hex('#4f8a45'), 7);
  },

  // ---------- De Valencia a Toledo ----------
  /** Chinchilla: el castillo de muralla redonda en lo alto de un cerro cortado. */
  chinchilla(m, l) {
    const x = l * 72;
    const R = hex('#b39a72');
    torre(m, x, -10, 46, 34, -6, 11, hex('#9f9a62'), 12);
    torre(m, x, -10, 33, 27, 11, 20, R, 12, 0.2);
    torre(m, x, -10, 27, 25, 20, 23, hex('#a5975f'), 12, 0.4);
    const c = hex('#cdb58c');
    // El recinto: torreones pegados y lienzos entre ellos.
    const p = (k: number): readonly [number, number] => [x - l * Math.sin(-0.7 + k * 0.52) * 19, -10 + Math.cos(-0.7 + k * 0.52) * 19];
    for (let k = 0; k < 7; k++) {
      const [[ax, az], [bx, bz]] = [p(k), p(k + 1)];
      const cara2 = (y0: number, y1: number, t: Color, g = 1) => (l > 0 ? m.cuad([bx, y0, bz], [ax, y0, az], [ax, y1, az], [bx, y1, bz], t, g) : m.cuad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], t, g));
      cara2(21, 31, c);
      torre(m, ax, az, 3, 2.9, 20, 33 + (k === 2 || k === 3 ? 3 : 0), mezcla(c, PIEDRA, (k % 3) * 0.14), 9);
      for (let j = 0; j < 6; j++) m.caja(ax + Math.cos(j * 1.05) * 2.5 - 0.4, ax + Math.cos(j * 1.05) * 2.5 + 0.4, 33, 34 + (k === 2 || k === 3 ? 3 : 0), az + Math.sin(j * 1.05) * 2.5 - 0.4, az + Math.sin(j * 1.05) * 2.5 + 0.4, c);
    }
    matas(m, l, 72, 38, 9, 14);
    for (let k = 0; k < 8; k++) casita(m, l * (32 + (k % 2) * 6.5), 0, -4 - k * 7, 3, 3, 4 + (k % 2), k % 3 ? CAL : hex('#ead9b8'));
  },
  /** Albacete: la entrada de la Feria, con su reloj, y la noria detrás. */
  feria(m, l, noche) {
    const x = l * 20;
    const c = hex('#f3ead6');
    const o = hex('#dba64e');
    m.caja(x - 13, x + 13, -1, 0.1, -4, 12, hex('#d8cdb8'));
    const [r, cy, nx, nz] = [11.5, 14.5, x + l * 9, -16];
    for (let k = 0; k < 16; k++) {
      const q = (a: number, g: number): V => [nx + Math.cos(a) * g, cy + Math.sin(a) * g, nz];
      const [a, b] = [(k / 16) * Math.PI * 2, ((k + 1) / 16) * Math.PI * 2];
      for (const g of [r, r * 0.55]) m.cuad(q(a, g), q(b, g), q(b, g + 0.45), q(a, g + 0.45), k % 2 ? hex('#4f8fd8') : CAL, 1);
      m.cuad(q(a - 0.015, 0.6), q(a + 0.015, 0.6), q(a + 0.012, r), q(a - 0.012, r), CAL, 1);
      const [gx, gy] = q(a, r + 0.7);
      m.caja(gx - 0.8, gx + 0.8, gy - 0.9, gy + 0.5, nz - 0.8, nz + 0.8, noche ? LUZ : FIESTA[k % FIESTA.length]);
    }
    for (const k of [-1, 1]) m.cuad([nx + k * 6 - 0.5, -1, nz + 0.6], [nx + k * 6 + 0.5, -1, nz + 0.6], [nx + 0.4, cy, nz + 0.6], [nx - 0.4, cy, nz + 0.6], hex('#c9ced2'), 1);
    // La puerta: un cuerpo alto con reloj y dos pabellones con su arco.
    const portada = (px: number, a: number, h: number, arco: number) => {
      m.caja(px - a, px + a, -1, h, -2, 2, c);
      m.caja(px - a - 0.4, px + a + 0.4, h, h + 0.6, -2.4, 2.4, o);
      m.tri([px - a - 0.4, h + 0.6, 2.2], [px + a + 0.4, h + 0.6, 2.2], [px, h + 0.6 + a * 0.42, 2.2], c);
      m.cuad([px + a + 0.4, h + 0.6, 2.2], [px + a + 0.4, h + 0.6, -2.2], [px, h + 0.6 + a * 0.42, -2.2], [px, h + 0.6 + a * 0.42, 2.2], TEJA);
      m.cuad([px - a - 0.4, h + 0.6, -2.2], [px - a - 0.4, h + 0.6, 2.2], [px, h + 0.6 + a * 0.42, 2.2], [px, h + 0.6 + a * 0.42, -2.2], TEJA);
      const f = (q: number, g: number): V => [px - Math.cos((q / 6) * Math.PI) * (arco + g), h * 0.42 + Math.sin((q / 6) * Math.PI) * (arco + g), 2.05 + (g ? 0 : 0.02)];
      hueco(m, px - arco - 0.5, px + arco + 0.5, 0, h * 0.42, 2.05, noche ? LUZ : hex('#5f9ad0'));
      hueco(m, px - arco, px + arco, 0, h * 0.42, 2.08);
      for (let q = 0; q < 6; q++) {
        m.tri([px, h * 0.42, 2.05], f(q + 1, 0.5), f(q, 0.5), noche ? LUZ : hex('#5f9ad0'), 1);
        m.tri([px, h * 0.42, 2.08], f(q + 1, 0), f(q, 0), NEGRO, 1);
      }
    };
    m.caja(x - 11, x + 11, -1, 3.6, -1, 1, c);
    portada(x, 3.6, 9, 1.9);
    for (const k of [-8.6, 8.6]) portada(x + k, 2.6, 5.4, 1.2);
    m.caja(x - 1.6, x + 1.6, 10, 15, -1.2, 1.2, c);
    cuatroAguas(m, x - 2.1, x + 2.1, 15, -1.7, 1.7, 1.5, TEJA);
    torre(m, x, 0.5, 1, 1, 11.8, 13.6, CAL, 10);
    hueco(m, x - 0.75, x + 0.75, 11.9, 13.4, 1.25, noche ? LUZ : hex('#dfe7ea'));
    hueco(m, x - 0.07, x + 0.07, 12.6, 13.2, 1.3);
  },
  /** Toledo, por donde se entra: el puente de Alcántara sobre el Tajo, con su torre. */
  alcantara(m, l) {
    const d0 = 19;
    entre(m, l, 13, 96, -11, -7, -40, 34, hex('#a8955f'));
    estanque(m, Math.min(l * 20, l * 62), Math.max(l * 20, l * 62), -6.8, -40, 34, hex('#7f9a68'));
    const c = hex('#b9a88a');
    // Un ojo grande y otro pequeño, con el tablero corrido.
    const ojo = (a: number, b: number, y: number) => {
      const [cx, r] = [(a + b) / 2, (b - a) / 2];
      const e = (q: number): readonly [number, number] => [cx - Math.cos((q / 8) * Math.PI) * r, y - r + Math.sin((q / 8) * Math.PI) * r];
      for (let k = 0; k < 8; k++) {
        const [[ax, ay], [bx, by]] = [e(k), e(k + 1)];
        for (const z of [2.6, -2.6]) {
          const q: V[] = [[l * ax, ay, z], [l * bx, by, z], [l * bx, 5, z], [l * ax, 5, z]];
          if (l * z > 0) m.cuad(q[0], q[1], q[2], q[3], c);
          else m.cuad(q[1], q[0], q[3], q[2], c);
        }
        const h: V[] = [[l * ax, ay, 2.6], [l * bx, by, 2.6], [l * bx, by, -2.6], [l * ax, ay, -2.6]];
        if (l > 0) m.cuad(h[3], h[2], h[1], h[0], c, 0.6);
        else m.cuad(h[0], h[1], h[2], h[3], c, 0.6);
      }
      for (const [p0, p1] of [[a - 3, a], [b, b + 3]]) entre(m, l, p0, p1, -9, 5, -3.2, 3.2, mezcla(c, PIEDRA, 0.3));
    };
    ojo(d0 + 8, d0 + 28, 3.4);
    ojo(d0 + 34, d0 + 42, 2.6);
    entre(m, l, d0 - 4, d0 + 48, 5, 5.8, -3.2, 3.2, GRANITO);
    for (const z of [-3, 3]) entre(m, l, d0 - 4, d0 + 48, 5.8, 6.9, z - 0.25, z + 0.25, c);
    entre(m, l, d0 - 6, d0 + 6, -9, 5, -3, 3, c);
    const t = l * (d0 + 50);
    almenado(m, t - 4, t + 4, -8, 21, -4.5, 4.5, mezcla(ARENISCA, PIEDRA, 0.35));
    hueco(m, t - 0.7, t + 0.7, 12, 14.6, 4.55);
    ventanasLado(m, l, Math.abs(t) - 4.05, -1.6, 1.6, 1, [5.8], 5.5, NEGRO, 1);
    for (let k = 0; k < 7; k++) m.copa(l * (62 + (k % 3) * 5), -6 + (k % 2), 24 - k * 9, 2.6, 1.6, 3, hex(k % 2 ? '#5f8a45' : '#4f7a45'), 6);
    almenado(m, l * 84 - 8, l * 84 + 8, -8, 13, -22, -18, ARENISCA);
  },
  /** La puerta de Bisagra: dos torreones redondos, el águila en medio y chapiteles verdes detrás. */
  bisagra(m, l) {
    const x = l * 22;
    const c = hex('#a8977c');
    const g = hex('#b8ad9a');
    m.caja(x - 13, x + 13, -1, 0.08, 2, 14, hex('#7fa04c'));
    m.caja(x - 3.6, x + 3.6, -1, 13, -4, 1.4, g);
    m.tri([x - 3.9, 13, 1.5], [x + 3.9, 13, 1.5], [x, 15.4, 1.5], g);
    m.caja(x - 0.4, x + 0.4, 15, 17.6, 0.4, 1.2, GRANITO);
    hueco(m, x - 1.6, x + 1.6, 0, 3.8, 1.45);
    for (let k = 0; k < 6; k++) m.tri([x, 3.8, 1.45], [x - Math.cos(((k + 1) / 6) * Math.PI) * 1.6, 3.8 + Math.sin(((k + 1) / 6) * Math.PI) * 1.6, 1.45], [x - Math.cos((k / 6) * Math.PI) * 1.6, 3.8 + Math.sin((k / 6) * Math.PI) * 1.6, 1.45], NEGRO, 1);
    // El escudo del emperador, con sus dos cabezas.
    torre(m, x, 1.3, 1.5, 1.5, 8, 10.8, mezcla(c, NEGRO, 0.2), 8);
    for (const k of [-1, 1]) {
      m.tri([x, 8.2, 2.9], [x + k * 3, 10.8, 1.55], [x + k * 0.6, 11.4, 2], mezcla(c, NEGRO, 0.25), 1);
      m.tri([x, 8.2, 2.9], [x + k * 0.6, 11.4, 2], [x + k * 3, 10.8, 1.55], mezcla(c, NEGRO, 0.25), 1);
      torre(m, x + k * 7.4, 0, 4.4, 4.2, -1, 11.5, c, 12);
      torre(m, x + k * 7.4, 0, 4.7, 4.7, 11.5, 12.3, g, 12);
      for (let j = 0; j < 10; j++) m.caja(x + k * 7.4 + Math.cos(j * 0.63) * 4.2 - 0.5, x + k * 7.4 + Math.cos(j * 0.63) * 4.2 + 0.5, 12.3, 13.3, Math.sin(j * 0.63) * 4.2 - 0.5, Math.sin(j * 0.63) * 4.2 + 0.5, c);
      m.caja(x + k * 4.4 - 1.9, x + k * 4.4 + 1.9, -1, 15.4, -18, -14.2, LADRILLO);
      hueco(m, x + k * 4.4 - 1, x + k * 4.4 + 1, 12.6, 14.8, -14.15);
      cuatroAguas(m, x + k * 4.4 - 2.3, x + k * 4.4 + 2.3, 15.4, -18.4, -13.8, 6, hex('#5f9a78'));
      m.caja(x + k * 15 - 3.8, x + k * 15 + 3.8, -1, 6, -2, -0.4, c);
    }
    for (const [k, b] of [[-3, 0], [0, 1], [3, 0]]) {
      m.caja(x + k - 0.08, x + k + 0.08, 0, 7.5, 7.9, 8.1, CAL);
      if (b) for (const [y, h, t] of [[5.6, 0.45, FIESTA[0]], [6.05, 0.9, FIESTA[1]], [6.95, 0.45, FIESTA[0]]] as const) hueco(m, x + k + 0.1, x + k + 2.2, y, y + h, 8, t);
      else hueco(m, x + k + 0.1, x + k + 2.2, 5.6, 7.4, 8, k < 0 ? hex('#7a3f6a') : AZUL);
    }
    for (const k of [-10, 10]) cipres(m, x + k, 0, 9, 7);
  },

  // ---------- De Valencia a Teruel ----------
  /** El viaducto de Teruel: hormigón blanco, un arco enorme y farolas de piedra. */
  viaducto(m, l) {
    const c = hex('#ddd6c6');
    const s = hex('#c4bba6');
    entre(m, l, 12, 104, -14, -10, -30, 26, hex('#b8794f'));
    const [y, cx, r] = [7, 48, 21];
    const e = (q: number, g: number): readonly [number, number] => [cx - Math.cos((q / 12) * Math.PI) * (r + g), y - 20 + Math.sin((q / 12) * Math.PI) * (18 + g)];
    const pared = (q: readonly (readonly [number, number])[], z: number, t: Color, luz?: number) => {
      const v = q.map(([d, h]): V => [l * d, h, z]);
      if (l > 0) m.cuad(v[0], v[1], v[2], v[3], t, luz);
      else m.cuad(v[1], v[0], v[3], v[2], t, luz);
    };
    for (let k = 0; k < 12; k++) {
      pared([e(k, 0), e(k + 1, 0), e(k + 1, 2.2), e(k, 2.2)], 2.6, c);
      const [[ax, ay], [bx, by]] = [e(k, 0), e(k + 1, 0)];
      const b: V[] = [[l * ax, ay, 2.6], [l * bx, by, 2.6], [l * bx, by, -2.6], [l * ax, ay, -2.6]];
      if (l > 0) m.cuad(b[3], b[2], b[1], b[0], s, 0.7);
      else m.cuad(b[0], b[1], b[2], b[3], s, 0.7);
      const [px, py] = e(k + 0.5, 2);
      if (py < y - 1) entre(m, l, px - 0.35, px + 0.35, py, y, -2.4, 2.4, c);
    }
    for (const d of [cx - r - 5, cx + r + 5]) {
      entre(m, l, d - 2.6, d + 2.6, -13, y + 0.6, -3.6, 3.6, hex('#b8a488'));
      entre(m, l, d - 1, d + 1, y, y + 5, 2.6, 4, c);
      torre(m, l * d, 3.3, 0.7, 0.7, y + 5, y + 6.2, CAL, 7);
    }
    for (const d of [18, 78]) arcos(m, l > 0 ? d - 4 : -d - 4, 1, 9, -10, y, 0, 5, 1.6, c, -12);
    entre(m, l, 12, 92, y, y + 1, -3.4, 3.4, c);
    for (let d = 12; d < 92; d += 2.4) entre(m, l, d, d + 0.35, y + 1, y + 2.2, 3, 3.3, CAL);
    entre(m, l, 12, 92, y + 2.2, y + 2.5, 2.9, 3.4, CAL);
    for (let k = 0; k < 6; k++) m.copa(l * (26 + k * 11), -10, 16 - (k % 3) * 5, 2.4, 1, 6, k % 2 ? CIPRES : hex('#4f7a4a'), 6);
  },
  /** La catedral de Teruel: la torre mudéjar sobre la calle y el cimborrio de ladrillo con su linterna verde. */
  catedralteruel(m, l) {
    const x = l * 26;
    const L = hex('#c4794f');
    const verde = hex('#3f8f6f');
    m.caja(x - 9, x + 9, -1, 9, -22, 4, L);
    m.cuad([x + 9.4, 8.9, 4], [x + 9.4, 8.9, -22], [x, 12, -22], [x, 12, 4], TEJA);
    m.cuad([x - 9.4, 8.9, -22], [x - 9.4, 8.9, 4], [x, 12, 4], [x, 12, -22], TEJA);
    m.tri([x - 9, 9, 4], [x + 9, 9, 4], [x, 11.8, 4], L);
    hueco(m, x - 1.4, x + 1.4, 0, 4.4, 4.05);
    ventanas(m, x - 8, x + 8, 4, [5.4], 2, 4.05, hex('#5f4a3c'), 0.3);
    torre(m, x, -10, 5.4, 5.2, 10, 17, L, 8);
    torre(m, x, -10, 5.7, 5.7, 13.2, 13.7, mezcla(L, CAL, 0.4), 8);
    for (let k = 0; k < 8; k++) {
      const a = k * 0.785 + 0.39;
      const [px, pz] = [x + Math.cos(a) * 5.2, -10 + Math.sin(a) * 5.2];
      torre(m, px, pz, 0.55, 0.5, 16, 18.6, L, 4);
      torre(m, px, pz, 0.6, 0, 18.6, 20, L, 4);
      torre(m, x + Math.cos(k * 0.785) * 4.9, -10 + Math.sin(k * 0.785) * 4.9, 0.9, 0.9, 14.2, 16.2, hex('#efe0b8'), 6);
    }
    torre(m, x, -10, 3.4, 3.2, 17, 20.5, mezcla(L, ARENISCA, 0.3), 8);
    torre(m, x, -10, 3.5, 0.7, 20.5, 24, verde, 8);
    torre(m, x, -10, 0.7, 0.3, 24, 27, hex('#4faa86'), 6);
    // La torre, con sus arcos cruzados, sus columnillas y sus tejas verdes.
    const t = x - l * 12;
    m.caja(t - 3, t + 3, -1, 22, -3, 3, L);
    hueco(m, t - 1.5, t + 1.5, 0, 4.6, 3.05);
    for (const y of [6.4, 11, 15.4]) {
      for (let k = 0; k < 6; k++) hueco(m, t - 2.7 + k * 0.93, t - 2.2 + k * 0.93, y, y + 2.4, 3.05, k % 2 ? hex('#8f523a') : hex('#efe0b8'));
      m.caja(t - 3.2, t + 3.2, y + 2.8, y + 3.2, -3.2, 3.2, y > 9 && y < 13 ? verde : mezcla(L, CAL, 0.4));
      ventanasLado(m, l, Math.abs(t) - 3.05, -2.4, 2.4, 3, [y], 2.4, hex('#8f523a'), 0.4);
    }
    for (const k of [-1.4, 1.4]) hueco(m, t + k - 0.7, t + k + 0.7, 18.9, 21.2, 3.05);
    torre(m, t, 0, 2.4, 2.3, 22, 26, L, 8);
    torre(m, t, 0, 2.5, 0, 26, 29, PIZARRA, 8);
  },
  /** Bombo de Tomelloso: la choza redonda de losas de piedra, sin una gota de cemento. */
  bombo(m, l) {
    bomboEn(m, l * 17, 0, 0, 1.15);
    for (const [d, z] of [[24, 7], [27, -6]]) m.copa(l * d, 1.2, z, 1.8, 1.2, 1.6, hex('#6f8f4a'), 7);
  },
} satisfies Record<string, Dibujo>;

/** La choza, para que también salga suelta entre las viñas. */
export function bomboEn(m: Malla, x: number, y: number, z: number, g: number): void {
  const c = [hex('#c9b48a'), hex('#b8a27a'), hex('#a8946f')];
  torre(m, x, z, 5.2 * g, 4.8 * g, y - 1, y + 2.6 * g, c[0], 11);
  torre(m, x, z, 4.8 * g, 3.2 * g, y + 2.6 * g, y + 4.4 * g, c[1], 11);
  torre(m, x, z, 3.2 * g, 1, y + 4.4 * g, y + 5.7 * g, c[2], 11);
  hueco(m, x - 0.6 * g, x + 0.6 * g, y - 0.2, y + 1.7 * g, z + 5.15 * g);
  m.tri([x - 0.6 * g, y + 1.7 * g, z + 5.15 * g], [x + 0.6 * g, y + 1.7 * g, z + 5.15 * g], [x, y + 2.3 * g, z + 5.1 * g], NEGRO, 1);
  torre(m, x + 3.2 * g, z - 1.5 * g, 0.6 * g, 0.6 * g, y + 3 * g, y + 5.3 * g, c[0], 6);
}

/** Puntos de carretera a cada lado en los que no caben casas ni árboles. */
export const HUECO_TIERRAS: Record<keyof typeof TIERRAS, number> = {
  tamarit: 5, sitges: 5, colom: 2, glories: 3,
  chinchilla: 7, feria: 3, alcantara: 5, bisagra: 4, viaducto: 5, catedralteruel: 4, bombo: 2,
};
