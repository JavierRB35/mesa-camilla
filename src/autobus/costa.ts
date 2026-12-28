/**
 * Lo que se ve bajando por la costa: de Valencia a Alicante y de Málaga a Cádiz. Dibujado mirando fotos de
 * cada sitio. Mismas medidas que en `hitos.ts`: x a la derecha, z hacia quien llega, y hacia arriba, en metros.
 */
import { AZUL, CAL, type Color, hex, LUZ, type Malla, mezcla, NEGRO, PIEDRA, POSTE, type V } from './formas';
import { almenado, ARENISCA, casita, cerro, cipres, cupula, DORADO, estanque, hueco, MONTE_BAJO, palmera, torre, ventanas, ventanasLado } from './piezas';

type Dibujo = (m: Malla, lado: number, noche: boolean) => void;
/** Vuelta de roca: centro, radios a lo ancho y a lo largo, y altura. */
type Anillo = readonly [x: number, z: number, rx: number, rz: number, y: number];

/** Peñasco a facetas: cada vuelta, un poco mellada, y siempre igual. */
export function penasco(m: Malla, vueltas: readonly Anillo[], c: readonly Color[], n = 11): void {
  const p = ([x, z, rx, rz, y]: Anillo, j: number, f: number): V => {
    const k = j % n;
    const a = (k / n) * Math.PI * 2;
    const g = 1 + 0.16 * Math.sin(k * 5.3 + f * 1.7);
    return [x + Math.cos(a) * rx * g, y + Math.sin(k * 3.1 + f) * Math.min(1.6, rx * 0.06), z - Math.sin(a) * rz * g];
  };
  for (let f = 0; f + 1 < vueltas.length; f++) for (let j = 0; j < n; j++) m.cuad(p(vueltas[f], j, f), p(vueltas[f], j + 1, f), p(vueltas[f + 1], j + 1, f + 1), p(vueltas[f + 1], j, f + 1), c[(f * 3 + j) % 2 ? Math.min(f, c.length - 1) : Math.max(0, Math.min(f, c.length - 1) - (j % 5 === 0 ? 1 : 0))]);
  const u = vueltas.length - 1;
  const [x, z, , , y] = vueltas[u];
  for (let j = 0; j < n; j++) m.tri(p(vueltas[u], j, u), p(vueltas[u], j + 1, u), [x, y + 1, z], c[c.length - 1]);
}
const CALIZA = [hex('#8b8f58'), hex('#a49a7c'), hex('#c4b7a2'), hex('#b5aa98')];
/** Bloque de pisos con sus filas de terrazas, visto desde la carretera y al llegar. */
function pisos(m: Malla, lado: number, x: number, z: number, a: number, f: number, alto: number, c: Color, v: Color, y = -2): void {
  m.caja(x - a, x + a, y, y + alto, z - f, z + f, c);
  const n = Math.max(3, Math.round(alto / 7));
  for (let k = 1; k <= n; k++) {
    const h = y + (k * alto) / (n + 0.6);
    hueco(m, x - a * 0.86, x + a * 0.86, h, h + 1.7, z + f + 0.1, v);
    ventanasLado(m, lado, Math.abs(x) - a - 0.1, z - f * 0.86, z + f * 0.86, 1, [h], 1.7, v, 1);
  }
}
/** Casas blancas subiendo por un cerro, por la parte que se ve. */
export function pueblo(m: Malla, lado: number, x: number, z: number, r0: number, r1: number, y0: number, y1: number, filas: number, n: number, c: Color, tejado: Color): void {
  for (let f = 0; f < filas; f++) {
    const t = f / Math.max(1, filas - 1);
    const r = r0 + (r1 - r0) * t;
    for (let k = 0; k < n; k++) {
      const a = -0.5 + ((k + (f % 2) * 0.5) / n) * Math.PI * 1.3;
      const g = 2.6 + ((k * 7 + f * 3) % 5) * 0.3;
      casita(m, x - lado * Math.sin(a) * r, y0 + (y1 - y0) * t, z + Math.cos(a) * r, g, g, 3.6 + ((k + f * 2) % 3), k % 4 === 2 ? mezcla(c, ARENISCA, 0.18) : c, tejado);
    }
  }
}

export const COSTA = {
  // ---------- De Valencia a Alicante ----------
  /** Cullera: el castillo y el santuario en lo alto de la montaña, con el pueblo debajo. */
  cullera(m, l) {
    const x = l * 76;
    penasco(m, [[x, -14, 48, 62, -6], [x + l * 3, -14, 36, 48, 12], [x + l * 5, -16, 22, 32, 24], [x + l * 5, -10, 13, 20, 30]], [MONTE_BAJO, CALIZA[0], CALIZA[1]], 12);
    const [cx, cz] = [x + l * 3, 0];
    almenado(m, cx - 9, cx + 9, 24, 36, cz - 7, cz + 6, ARENISCA);
    almenado(m, cx - 11, cx - 5, 24, 39, cz + 1, cz + 8, mezcla(ARENISCA, PIEDRA, 0.3));
    // El santuario, color teja, con su torre rematada en cúpula.
    const s = hex('#d98f5c');
    m.caja(cx - 6, cx + 6, 26, 38, cz - 24, cz - 9, s);
    ventanasLado(m, l, Math.abs(cx) - 6.05, cz - 23, cz - 10, 5, [33], 2.6, NEGRO, 0.4);
    m.caja(cx - l * 6 - 2, cx - l * 6 + 2, 26, 46, cz - 11, cz - 7, s);
    hueco(m, cx - l * 6 - 0.9, cx - l * 6 + 0.9, 40, 44, cz - 6.95);
    cupula(m, cx - l * 6, 46, cz - 9, 2.2, 3, 2.2, hex('#b9694a'), 8, 2);
    pueblo(m, l, x, -8, 50, 43, 0, 5, 2, 9, hex('#f0e4cf'), hex('#c98a5a'));
  },
  /** Calpe: el Peñón de Ifach, cortado a pico sobre el mar, y los bloques de la playa. */
  ifach(m, l) {
    const x = l * 118;
    penasco(m, [[x, -30, 62, 56, -10], [x, -30, 44, 38, 9], [x + l * 2, -30, 30, 25, 20], [x + l * 1, -32, 27, 23, 44], [x - l * 1, -33, 22, 18, 60], [x - l * 4, -34, 12, 10, 68]], [MONTE_BAJO, CALIZA[0], CALIZA[2], CALIZA[3], CALIZA[2]], 13);
    const v = hex('#6f8794');
    for (const [a, z, h] of [[52, 26, 20], [62, 12, 27], [51, 4, 16], [66, 34, 23], [54, -12, 21]]) pisos(m, l, l * a, z, 4.5, 4, h, mezcla(CAL, ARENISCA, (h % 5) / 12), v, -6);
  },
  /** Altea: casas blancas cuesta arriba y la iglesia con sus dos cúpulas de teja azul. */
  altea(m, l) {
    const x = l * 54;
    cerro(m, x, -6, 42, 15, 15, hex('#b0a06a'), 11);
    pueblo(m, l, x, -6, 37, 19, 1, 12.5, 4, 8, CAL, hex('#d8a27a'));
    const c = hex('#d9b98c');
    m.caja(x - 7, x + 7, 13, 25, -20, 4, c);
    m.caja(x - 4, x + 4, 24, 28, -14, -4, CAL);
    const TEJAS = [hex('#2f5fa8'), hex('#2b5597'), hex('#e8eef4')];
    torre(m, x, -9, 6.2, 6.2, 25, 28.5, CAL, 8);
    cupula(m, x, 28.5, -9, 6.4, 6.4, 6.4, TEJAS, 12, 4);
    torre(m, x, -9, 0.9, 0.7, 34.6, 37, CAL, 6);
    const q = x - l * 5;
    torre(m, q, 5, 3.2, 3.2, 13, 25, CAL, 8);
    cupula(m, q, 25, 5, 3.4, 3.6, 3.4, TEJAS, 9, 3);
    torre(m, q, 5, 0.5, 0.4, 28.4, 30, CAL, 6);
    // El campanario, de piedra y cuadrado.
    m.caja(x + l * 9 - 2.4, x + l * 9 + 2.4, 12, 35, -4, 0.8, c);
    hueco(m, x + l * 9 - 1, x + l * 9 + 1, 29, 33, 0.85);
    m.caja(x + l * 9 - 2.8, x + l * 9 + 2.8, 35, 35.8, -4.4, 1.2, mezcla(c, CAL, 0.4));
    for (const [a, b] of [[-33, 14], [-30, -20]]) cipres(m, x + l * a, 2, b, 7);
  },
  /** Benidorm: un bosque de rascacielos junto a la playa, con el de las dos patas. */
  benidorm(m, l, noche) {
    const v = noche ? LUZ : hex('#6d8596');
    const C = [hex('#efe8da'), hex('#d9c9b2'), hex('#c9a98c'), hex('#dfe3e4'), hex('#e6cfa8')];
    for (let k = 0; k < 24; k++) {
      const a = 46 + ((k * 37) % 88);
      const z = 44 - ((k * 53) % 118);
      const h = 24 + ((k * 29) % 9) * 4.4 + (a > 90 ? 12 : 0);
      pisos(m, l, l * a, z, 3.6 + (k % 3) * 0.7, 3.4 + ((k * 5) % 3) * 0.7, h, C[k % 5], v);
    }
    // El más alto, con su remate en punta.
    pisos(m, l, l * 74, -20, 6, 5, 74, hex('#e9dfcd'), v);
    torre(m, l * 74, -20, 5, 3.4, 72, 78, hex('#d9c9b2'), 4, 0);
    m.caja(l * 74 - 0.3, l * 74 + 0.3, 78, 88, -20.3, -19.7, POSTE);
    // Dos torres doradas unidas por arriba.
    const o = hex('#c9a24a');
    for (const d of [-7, 7]) pisos(m, l, l * 104 + d, 6, 3.4, 4, 72, o, noche ? LUZ : hex('#5f7f95'));
    m.caja(l * 104 - 4, l * 104 + 4, 58, 70, 2.6, 9.4, hex('#7a8f9c'));
    m.tri([l * 104 - 3.6, 58, 9.45], [l * 104, 44, 9.45], [l * 104 + 3.6, 58, 9.45], hex('#7a8f9c'), 1);
    m.caja(Math.min(l * 38, l * 142), Math.max(l * 38, l * 142), -4, -0.4, -84, 54, hex('#cfc3a4'));
  },
  /** Alicante: el castillo de Santa Bárbara encima del Benacantil, pelado y ocre. */
  santabarbara(m, l) {
    const x = l * 82;
    const R = [hex('#b59a66'), hex('#c9a873'), hex('#d8b884'), hex('#cfae7a')];
    penasco(m, [[x, -10, 56, 66, -6], [x, -10, 45, 53, 10], [x - l * 2, -10, 30, 38, 24], [x - l * 2, -12, 23, 30, 38], [x - l * 2, -12, 18, 25, 43]], R, 13);
    const c = hex('#dcc08e');
    const f = x - l * 14;
    m.caja(Math.min(f, f + l * 26), Math.max(f, f + l * 26), 36, 47, -32, 6, c);
    for (let z = -32; z < 5; z += 3) m.caja(f - 0.6, f + 0.6, 47, 48.1, z, z + 1.7, c);
    almenado(m, f + l * 4 - 5, f + l * 4 + 5, 44, 54, -24, -12, mezcla(c, CAL, 0.2));
    almenado(m, f + l * 12 - 5, f + l * 12 + 5, 44, 58, -10, 0, mezcla(c, PIEDRA, 0.2));
    // Murallas que bajan por la ladera.
    for (let k = 0; k < 4; k++) m.caja(f - l * (k * 4 + 2) - 2.4, f - l * (k * 4 + 2) + 2.4, 20 - k * 5, 34 - k * 6, 8 + k * 7, 10 + k * 7, c);
    m.caja(x + 2, x + 2.3, 56, 66, -6, -5.7, POSTE);
    for (let k = 0; k < 9; k++) m.copa(x - l * (44 + (k % 3) * 5), 2 + (k % 3), 40 - k * 11, 2.4, 1.6, 3, hex('#5f7f4a'), 6);
  },
  /** La Explanada: olas de mosaico rojas, negras y crema entre cuatro filas de palmeras, y los barcos detrás. */
  explanada(m, l) {
    const C = [hex('#3c4656'), hex('#efe6d2'), hex('#b1493c')];
    const [x0, ancho, N] = [11.6, 19, 8];
    const ola = (k: number, j: number): V => {
      const d = x0 + (j / N) * ancho;
      return [l * d, 0.22, 34 - k * 1.5 + Math.sin(d * 0.85) * 1.3];
    };
    for (let k = 0; k < 56; k++)
      for (let j = 0; j < N; j++) {
        const [a, b, c, d] = [ola(k, j), ola(k, j + 1), ola(k + 1, j + 1), ola(k + 1, j)];
        if (l > 0) m.cuad(a, b, c, d, C[k % 3], 1);
        else m.cuad(b, a, d, c, C[k % 3], 1);
      }
    for (let k = 0; k < 7; k++) for (const [j, d] of [13.2, 18.6, 24, 29.4].entries()) palmera(m, l * d, 0.2, 30 - k * 12.5 - (j % 2) * 5, 7 + ((k + j) % 3) * 0.8, k + j, 6);
    // El puerto deportivo.
    const [a, b] = l > 0 ? [32, 92] : [-92, -32];
    m.caja(Math.min(l * 31, l * 33), Math.max(l * 31, l * 33), -1, 0.9, -52, 36, hex('#d9cbb0'));
    estanque(m, a, b, 0.3, -52, 36, hex('#4fa6c4'));
    for (let k = 0; k < 9; k++) {
      const [bx, bz] = [l * (39 + (k % 3) * 11), 28 - k * 8.5];
      m.caja(bx - 1.3, bx + 1.3, 0.2, 1.7, bz - 3.6, bz + 3.6, CAL);
      m.caja(bx - 0.1, bx + 0.1, 1.7, 11 + (k % 3) * 2, bz - 0.1, bz + 0.1, POSTE);
      m.caja(bx - 1, bx + 1, 1.7, 2.5, bz - 1.4, bz + 1.4, k % 2 ? AZUL : hex('#7a5b4c'));
    }
  },

  // ---------- De Málaga a Cádiz ----------
  /** La Farola de Málaga: faro blanco sobre una casa de dos plantas. Es la única que se llama en femenino. */
  farola(m, l, noche) {
    const x = l * 27;
    m.caja(x - 12, x + 12, -1, 0.3, -14, 14, hex('#d5cbb8'));
    m.caja(x - 7, x + 7, 0, 8, -6, 6, CAL);
    m.caja(x - 7.4, x + 7.4, 8, 8.8, -6.4, 6.4, hex('#e9dfc8'));
    ventanas(m, x - 6.6, x + 6.6, 5, [1.4, 5], 2, 6.05, noche ? LUZ : hex('#7d8b95'), 0.4);
    ventanasLado(m, l, Math.abs(x) - 7.05, -5.6, 5.6, 4, [1.4, 5], 2, noche ? LUZ : hex('#7d8b95'), 0.4);
    torre(m, x, 0, 3.7, 2.9, 8.8, 26, CAL, 14);
    torre(m, x, 0, 3.9, 3.9, 26, 26.8, hex('#e9dfc8'), 14);
    torre(m, x, 0, 2.2, 2.1, 26.8, 28.4, CAL, 10);
    torre(m, x, 0, 1.6, 1.6, 28.4, 31, noche ? LUZ : hex('#a9d0de'), 8);
    torre(m, x, 0, 1.9, 0, 31, 33, hex('#8f979c'), 8);
    for (const [d, z] of [[17, 10], [17, -10], [38, 12]]) palmera(m, l * d, 0.2, z, 8, z);
    const [a, b] = l > 0 ? [44, 110] : [-110, -44];
    estanque(m, a, b, 0.25, -60, 34, hex('#4fa6c4'));
  },
  /** La Alcazaba: murallas de piedra tostada en escalera por el cerro de Gibralfaro. */
  alcazaba(m, l) {
    const x = l * 66;
    cerro(m, x, -8, 48, 20, 22, hex('#9a9058'), 11);
    const c = [hex('#b98f68'), hex('#c79c73'), hex('#a98160')];
    // Tres recintos, cada uno más arriba y más adentro.
    for (const [k, d, y, z0, z1] of [[0, 27, 10, -44, 30], [1, 36, 17, -36, 20], [2, 45, 25, -28, 10]] as const) {
      const f = l * d;
      m.caja(Math.min(f, f + l * 2.4), Math.max(f, f + l * 2.4), y - 11, y, z0, z1, c[k]);
      m.caja(Math.min(f, f + l * 26), Math.max(f, f + l * 26), y - 11, y, z1 - 2.4, z1, c[k]);
      for (let z = z0; z < z1 - 1; z += 2.4) m.caja(Math.min(f, f + l * 0.8), Math.max(f, f + l * 0.8), y, y + 1, z, z + 1.3, c[k]);
      for (let z = z0 + 2; z <= z1 + 1; z += (z1 - z0) / 4) almenado(m, f - 2.8, f + 2.8, y - 11, y + 4 + (k === 2 ? 3 : 0), z - 3, z + 3, c[(k + 1) % 3]);
    }
    almenado(m, l * 58 - 5, l * 58 + 5, 18, 39, -18, -8, c[1]);
    for (let k = 0; k < 10; k++) cipres(m, l * (31 + (k % 3) * 9), 2 + (k % 3) * 7, 24 - k * 7, 6 + (k % 3));
  },
  /** La catedral de Málaga, la Manquita: una torre entera y la otra, a medias. */
  manquita(m, l) {
    const x = l * 33;
    const c = hex('#d9b377');
    const s = hex('#c49d66');
    m.caja(x - 14, x + 14, -1, 0.2, 6, 16, hex('#cdbfa6'));
    m.caja(x - 9, x + 9, -1, 21, -34, 4, c);
    m.caja(x - 11.5, x + 11.5, 21, 22, -34, 5, s);
    for (const [k, y] of [[0, 3], [1, 12]]) ventanasLado(m, l, Math.abs(x) - 9.05, -32, 0, 6, [y], 5.5 - k, hex('#6f5a44'), 0.36);
    // La portada: tres arcos hondos y sus columnas.
    for (const d of [-5.6, 0, 5.6]) {
      hueco(m, x + d - 1.7, x + d + 1.7, 0, 9, 4.05, hex('#6f5a44'));
      hueco(m, x + d - 1.3, x + d + 1.3, 12, 18, 4.05, hex('#8a6f52'));
      for (const g of [-2.3, 2.3]) m.caja(x + d + g - 0.35, x + d + g + 0.35, 0, 20, 4, 4.7, mezcla(c, CAL, 0.3));
    }
    const cuerpo = (tx: number, y0: number, y1: number, a: number) => {
      m.caja(tx - a, tx + a, y0, y1, 0 - a, 0 + a, c);
      m.caja(tx - a - 0.4, tx + a + 0.4, y1 - 0.8, y1, -a - 0.4, a + 0.4, mezcla(c, CAL, 0.3));
      hueco(m, tx - a * 0.4, tx + a * 0.4, y0 + 2, y1 - 2.2, a + 0.05, hex('#6f5a44'));
      ventanasLado(m, l, Math.abs(tx) - a - 0.05, -a * 0.4, a * 0.4, 1, [y0 + 2], y1 - y0 - 4.2, hex('#6f5a44'), 1);
    };
    // La que se acabó, y la manca.
    const [ta, tb] = [x - 11.5, x + 11.5];
    for (const t of [ta, tb]) for (const [y0, y1] of [[-1, 11], [11, 22]]) cuerpo(t, y0, y1, 3.8);
    cuerpo(ta, 22, 33, 3.5);
    torre(m, ta, 0, 3.2, 3, 33, 42, c, 8);
    for (let k = 0; k < 4; k++) m.caja(ta + (k % 2 ? 3 : -3) - 0.4, ta + (k % 2 ? 3 : -3) + 0.4, 33, 36, (k < 2 ? 3 : -3) - 0.4, (k < 2 ? 3 : -3) + 0.4, s);
    cupula(m, ta, 42, 0, 3.1, 3.2, 3.1, s, 8, 2);
    torre(m, ta, 0, 0.9, 0.7, 45, 48.5, c, 6);
    for (const d of [-3, -1.2, 1.2, 3]) m.caja(tb + d - 0.3, tb + d + 0.3, 22, 24 + Math.abs(d) * 0.4, 1.4, 2, s);
    for (const [d, z] of [[-17, 12], [17, 12]]) palmera(m, x + d, 0, z, 8, z + d);
  },
  /** El Peñón de Gibraltar visto desde San Roque: a pico por el norte y cuesta abajo hacia el sur. */
  gibraltar(m, l) {
    const c = [hex('#6f8a58'), hex('#87966a'), hex('#b3aa98'), hex('#c4bcab')];
    penasco(m, [[l * 178, -40, 78, 40, -10], [l * 170, -40, 64, 30, 12], [l * 160, -40, 50, 19, 34], [l * 148, -40, 32, 11, 54], [l * 132, -40, 11, 5, 66]], c, 14);
    m.caja(Math.min(l * 96, l * 112), Math.max(l * 96, l * 112), -6, 1, -70, -6, hex('#cfc3a4'));
    for (let k = 0; k < 7; k++) pisos(m, l, l * (100 + (k % 3) * 4), -12 - k * 8, 2.6, 2.6, 9 + (k % 4) * 2.5, k % 2 ? CAL : hex('#e6cfa8'), hex('#6f8794'), 0);
    m.caja(l * 134 - 0.3, l * 134 + 0.3, 64, 75, -40.3, -39.7, POSTE);
  },
  /** Tarifa: aerogeneradores en fila por la sierra. */
  aeros(m, l) {
    for (const [k, d, z] of [[0, 30, 26], [1, 48, 4], [2, 34, -22], [3, 60, -40]] as const) {
      const x = l * d;
      const y = 30 + (k % 2) * 4;
      torre(m, x, z, 1.1, 0.6, -5, y, hex('#f1f3f2'), 8);
      m.caja(x - 0.8, x + 0.8, y - 0.6, y + 1, z - 2.4, z + 1.6, hex('#e3e7e7'));
      for (let j = 0; j < 3; j++) {
        const a = k * 0.7 + (j / 3) * Math.PI * 2;
        const [cs, sn] = [Math.cos(a), Math.sin(a)];
        const p = (r: number, w: number): V => [x + cs * r - sn * w, y + 0.2 + sn * r + cs * w, z + 1.8];
        const q: V[] = [p(0.4, -0.5), p(4, -0.9), p(15, 0), p(4, 0.5)];
        m.cuad(q[0], q[1], q[2], q[3], hex('#f6f7f5'), 1);
        m.cuad(q[3], q[2], q[1], q[0], hex('#dfe4e4'), 1);
      }
      m.copa(x, y + 0.2, z + 1.9, 0.7, 0.5, 0.7, hex('#dfe4e4'), 6);
    }
  },
  /** El castillo de Guzmán el Bueno, gris y almenado, detrás de las casas blancas. */
  guzman(m, l) {
    const x = l * 38;
    const c = hex('#b3a78f');
    m.caja(x - 20, x + 20, -3, 0, -26, 18, hex('#c9b98f'));
    almenado(m, x - 14, x + 14, -1, 11, -22, 8, c);
    for (const [a, z] of [[-14, 8], [0, 9], [14, 8], [-14, -7], [-14, -22]]) almenado(m, x + a * -l - 3, x + a * -l + 3, -1, 15, z - 3, z + 3, mezcla(c, PIEDRA, 0.3));
    almenado(m, x - 5, x + 6, 6, 21, -16, -5, mezcla(c, ARENISCA, 0.3));
    hueco(m, x + 5.5 * l - 1.3, x + 5.5 * l + 1.3, 0, 4.4, 8.1);
    for (let k = 0; k < 5; k++) casita(m, l * 18.5, 0, 14 - k * 8.5, 3, 3.6, 4.4 + (k % 2), CAL, hex('#d8a27a'));
    palmera(m, l * 23, 0, 18, 8, 1);
  },
  /** Vejer: el pueblo más blanco, amontonado encima de su cerro. */
  vejer(m, l) {
    const x = l * 76;
    cerro(m, x, -10, 58, 25, 27, hex('#8f9a58'), 12);
    pueblo(m, l, x, -10, 44, 22, 13, 25, 4, 10, CAL, hex('#efe6d6'));
    const c = hex('#c9a87c');
    almenado(m, x - 8, x + 6, 26, 34, -20, -6, c);
    m.caja(x - l * 9 - 2.2, x - l * 9 + 2.2, 25, 42, -4, 0.4, c);
    hueco(m, x - l * 9 - 0.9, x - l * 9 + 0.9, 36, 40, 0.45);
    torre(m, x - l * 9, -1.8, 2.9, 0, 42, 46, hex('#b9694a'), 4);
    for (let k = 0; k < 4; k++) palmera(m, x - l * (24 + k * 3), 20, 16 - k * 5, 7, k);
    for (let k = 0; k < 8; k++) m.copa(x - l * (50 - (k % 3) * 3), 5 + (k % 3), 34 - k * 10, 2.6, 1.8, 2.6, hex('#66794b'), 6);
  },
  /** El puente de la Constitución de 1812, sobre la bahía: dos torres en rombo y un abanico de cables. */
  puentecadiz(m, l) {
    const X = (d: number) => l * d;
    const g = hex('#e4e8ea');
    const [a, b] = l > 0 ? [30, 240] : [-240, -30];
    m.caja(Math.min(X(28), X(31)), Math.max(X(28), X(31)), -1, 1, -84, 46, hex('#d9cbb0'));
    estanque(m, a, b, 0.25, -84, 46, hex('#4fa6c4'));
    const Z = -26;
    m.caja(a + 8, b - 4, 17, 18.6, Z - 3, Z + 3, g);
    for (let d = 44; d < 236; d += 21) m.caja(X(d) - 0.9, X(d) + 0.9, -1, 17, Z - 1.6, Z + 1.6, hex('#c3c9cc'));
    for (const d of [96, 158]) {
      const palo = (p: V, q: V, w: number) => {
        m.cuad([p[0] - w, p[1], p[2] + w], [p[0] + w, p[1], p[2] + w], [q[0] + w, q[1], q[2] + w], [q[0] - w, q[1], q[2] + w], g);
        m.cuad([p[0] + l * -w, p[1], p[2] - w * l], [p[0] + l * -w, p[1], p[2] + w * l], [q[0] + l * -w, q[1], q[2] + w * l], [q[0] + l * -w, q[1], q[2] - w * l], g);
      };
      for (const s of [-1, 1]) {
        palo([X(d), 0, Z + s * 3], [X(d), 20, Z + s * 7], 1);
        palo([X(d), 20, Z + s * 7], [X(d), 52, Z + s * 0.8], 1);
      }
      m.caja(X(d) - 1.2, X(d) + 1.2, 50, 72, Z - 1.4, Z + 1.4, g);
      for (const s of [-1, 1]) for (let k = 1; k < 8; k++) {
        const [p, q, r]: V[] = [[X(d), 70 - (8 - k) * 1.6, Z + 1], [X(d) + s * k * 3.8, 18.6, Z + 3], [X(d) + s * k * 3.8 + 0.5, 18.6, Z + 3]];
        m.tri(p, q, r, CAL, 1);
        m.tri(p, r, q, CAL, 1);
      }
    }
  },
  /** La catedral de Cádiz: piedra oscura abajo, blanca arriba, y la cúpula dorada mirando al mar. */
  catedralcadiz(m, l) {
    const x = l * 32;
    const [c, b] = [hex('#cdb692'), hex('#efe9dc')];
    m.caja(x - 17, x + 17, -1, 0.3, 4, 18, hex('#d5cbb8'));
    m.caja(x - 9, x + 9, -1, 13, -36, 4, c);
    m.caja(x - 9, x + 9, 13, 22, -36, 3.4, b);
    ventanasLado(m, l, Math.abs(x) - 9.05, -34, 0, 6, [4, 15], 4.4, hex('#7f7466'), 0.34);
    // La portada, curva y alta.
    torre(m, x, 1, 6.6, 6.6, -1, 25, b, 12);
    hueco(m, x - 2.3, x + 2.3, 0, 10, 7.5, hex('#6f5f4c'));
    hueco(m, x - 1.5, x + 1.5, 14, 20, 7.5, hex('#8a8072'));
    m.tri([x - 5, 25, 7], [x + 5, 25, 7], [x, 28.5, 7], b);
    for (const s of [-1, 1]) {
      const t = x + s * 11.5;
      m.caja(t - 3.8, t + 3.8, -1, 14, -3.8, 3.8, c);
      m.caja(t - 3.6, t + 3.6, 14, 25, -3.6, 3.6, b);
      m.caja(t - 4.1, t + 4.1, 24.4, 25.2, -4.1, 4.1, mezcla(b, PIEDRA, 0.2));
      hueco(m, t - 1, t + 1, 16.5, 22, 3.65, hex('#8a8072'));
      torre(m, t, 0, 3.3, 3.1, 25.2, 35, b, 8);
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 4 + (l > 0 ? Math.PI / 2 : 0);
        const [cs, sn] = [Math.cos(a), Math.sin(a)];
        const p = (w: number, y: number): V => [t + cs * 3.15 - sn * w, y, sn * 3.15 + cs * w];
        m.cuad(p(0.8, 27), p(-0.8, 27), p(-0.8, 33), p(0.8, 33), hex('#6f665a'), 1);
      }
      torre(m, t, 0, 3.6, 3.6, 35, 35.7, mezcla(b, PIEDRA, 0.2), 8);
      cupula(m, t, 35.7, 0, 2.9, 3.4, 2.9, hex('#ded6c4'), 8, 2);
      torre(m, t, 0, 0.6, 0.4, 39, 41.4, b, 6);
    }
    torre(m, x, -22, 8, 8, 22, 28, b, 12);
    cupula(m, x, 28, -22, 8.3, 8.6, 8.3, [DORADO, hex('#d59f38'), hex('#eabd60')], 14, 4);
    torre(m, x, -22, 1.4, 1.1, 36, 40, b, 8);
    for (const [d, z] of [[-14, 14], [-5, 16], [6, 16], [15, 13]]) palmera(m, x + d, 0.2, z, 7.5, d);
  },
} satisfies Record<string, Dibujo>;

/** Puntos sin casas ni campo delante y detrás. */
export const HUECO_COSTA: Record<keyof typeof COSTA, number> = {
  cullera: 9, ifach: 8, altea: 9, benidorm: 9, santabarbara: 10, explanada: 9, farola: 4, alcazaba: 9, manquita: 6, gibraltar: 7, aeros: 5, guzman: 6, vejer: 9, puentecadiz: 9, catedralcadiz: 6,
};
