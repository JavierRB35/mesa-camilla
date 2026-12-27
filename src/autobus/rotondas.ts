/**
 * Lo que hay en el centro de cada rotonda y a su alrededor. Se dibuja con el centro de la isla en (0, 0),
 * mirando a quien llega: x a la derecha, z hacia atrás. La isla tiene unos veinte metros de radio.
 */
import { CAL, type Color, hex, LUZ, type Malla, mezcla, NEGRO, PIEDRA, POSTE } from './formas';
import { AGUA, ARENISCA, cupula, hueco, LADRILLO, palmera, torre, ventanas } from './piezas';

const MARMOL = hex('#ded8cc');
const SETO = hex('#4f7f45');
const HIERBA = hex('#8fbf5a');
const ESPUMA = hex('#e8f4f8');

/** Pilón redondo con agua, un seto alrededor y chorros. */
function pilon(m: Malla, r: number, chorros: number, suelo: Color = hex('#d9cdb4')): void {
  torre(m, 0, 0, 17.4, 17.4, -0.4, 0.45, SETO, 20);
  torre(m, 0, 0, 16.4, 16.4, 0.4, 0.5, suelo, 20);
  torre(m, 0, 0, r, r, 0.3, 1.1, MARMOL, 20);
  torre(m, 0, 0, r - 0.6, r - 0.6, 1, 1.14, AGUA, 20);
  for (let k = 0; k < chorros; k++) {
    const a = ((k + 0.5) / chorros) * Math.PI * 2;
    m.copa(Math.cos(a) * (r - 2), 1.1, Math.sin(a) * (r - 2), 0.34, 0, 2.6, ESPUMA, 4);
  }
}
/** León andando hacia -z. */
function leon(m: Malla, x: number, y: number, z: number, c: Color): void {
  m.caja(x - 0.55, x + 0.55, y + 0.9, y + 2, z - 1.6, z + 1.3, c);
  m.caja(x - 0.8, x + 0.8, y + 1.1, y + 2.75, z - 2.4, z - 1.3, mezcla(c, PIEDRA, 0.35));
  m.caja(x - 0.45, x + 0.45, y + 1.4, y + 2.3, z - 2.9, z - 2.3, c);
  for (const [a, b] of [[-0.35, -1.9], [0.35, -1.2], [-0.35, 1], [0.35, 0.5]]) m.caja(x + a - 0.2, x + a + 0.2, y, y + 1, z + b - 0.2, z + b + 0.2, c);
}

/** A qué lados de la rotonda no hay casas, porque se ve otra cosa. */
export const ABIERTA: Partial<Record<string, { derecha?: boolean; izquierda?: boolean }>> = {
  cibeles: { izquierda: true },
  espanya: { derecha: true, izquierda: true },
  puertadelmar: {},
  luceros: {},
};

export const ROTONDAS = {
  /** Madrid: la diosa en su carro, tirado por dos leones. Mira hacia la Puerta del Sol, como quien llega. */
  cibeles(m: Malla, _l: number, noche: boolean): void {
    pilon(m, 11.5, 12);
    const c = MARMOL;
    m.caja(-3.2, 3.2, 0.8, 2, -6, 5, mezcla(c, PIEDRA, 0.4));
    m.caja(-2.2, 2.2, 2, 2.7, -5.6, 4.6, mezcla(c, PIEDRA, 0.2));
    for (const x of [-1.05, 1.05]) leon(m, x, 2.7, -3, c);
    // El carro: caja, trono y dos ruedas grandes.
    m.caja(-1.5, 1.5, 3.4, 4.2, 0.4, 4.2, c);
    m.caja(-1.3, 1.3, 4.2, 6.2, 3.5, 4.2, c);
    for (const l of [-1, 1])
      for (let k = 0; k < 10; k++) {
        const p = (j: number, r: number): [number, number, number] => [l * 1.75, 4 + Math.sin((j / 10) * Math.PI * 2) * r, 2.6 + Math.cos((j / 10) * Math.PI * 2) * r];
        for (const [a, b] of [[k, k + 1], [k + 1, k]]) m.cuad(p(a, 1.05), p(a, 1.5), p(b, 1.5), p(b, 1.05), c);
        if (k % 2 === 0) for (const h of [0.1, -0.1]) m.tri(p(k - h, 1.1), p(k + h, 1.1), [l * 1.75, 4, 2.6], c);
      }
    // Ella, sentada, con su corona de torres.
    m.caja(-0.85, 0.85, 4.2, 5.2, 0.9, 3, c);
    m.caja(-0.65, 0.65, 5.2, 7, 2, 3, c);
    m.caja(0.6, 1.1, 5.6, 6.1, 0.9, 2.6, c);
    torre(m, 0, 2.5, 0.42, 0.42, 7, 7.9, c, 6);
    torre(m, 0, 2.5, 0.5, 0.58, 7.9, 8.5, mezcla(c, PIEDRA, 0.25), 6);
    // El Palacio de Cibeles, blanco y con más picos que una tarta.
    const b = hex('#efe9dc');
    const [x, z] = [-66, 16];
    m.caja(x - 20, x + 14, -1, 17, z - 24, z + 8, b);
    ventanas(m, x - 18, x + 12, 9, [2, 7, 12], 3, z + 8.05, noche ? LUZ : hex('#7d8b95'), 0.45);
    m.caja(x + 8, x + 16, -1, 22, z + 2, z + 10, b);
    ventanas(m, x + 8.6, x + 15.4, 3, [3, 9, 15], 3.6, z + 10.05, noche ? LUZ : hex('#7d8b95'), 0.45);
    for (const [a, d] of [[x + 9, z + 9], [x + 15, z + 9], [x + 15, z + 3], [x - 19, z + 7]]) {
      torre(m, a, d, 1.2, 1, 17, 26, b, 6);
      torre(m, a, d, 1.1, 0, 26, 30, b, 6);
    }
    torre(m, x - 3, z - 8, 7, 6.4, 17, 29, b, 8);
    for (const k of [-3, 0, 3]) hueco(m, x - 3 + k - 0.7, x - 3 + k + 0.7, 20, 27, z - 1.6, noche ? LUZ : hex('#7d8b95'));
    torre(m, x - 3, z - 8, 4.6, 3.8, 29, 36, b, 8);
    torre(m, x - 3, z - 8, 2.4, 0, 36, 42, b, 8);
  },
  /** Barcelona: la fuente de Jujol; a la derecha, las torres venecianas y el Palau; a la izquierda, las Arenas. */
  espanya(m: Malla): void {
    pilon(m, 10.5, 9, HIERBA);
    const c = hex('#c3b8a2');
    // Tres grupos de columnas alrededor del pilar, y arriba el pebetero.
    torre(m, 0, 0, 5.6, 5, 0.8, 5.4, c, 9);
    torre(m, 0, 0, 2.6, 2.1, 5.4, 19, c, 6);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.5;
      for (const d of [-0.32, 0.32]) torre(m, Math.cos(a + d) * 4, Math.sin(a + d) * 4, 0.55, 0.5, 5.4, 15, mezcla(c, CAL, 0.35), 7);
      torre(m, Math.cos(a) * 4, Math.sin(a) * 4, 1.9, 1.9, 15, 16.2, c, 6);
      // Figuras de bronce entre columna y columna.
      const e = a + Math.PI / 3;
      m.copa(Math.cos(e) * 5, 6.6, Math.sin(e) * 5, 1.1, 1.2, 2.4, hex('#5f7f74'), 5);
    }
    torre(m, 0, 0, 3.1, 3.3, 19, 20.2, c, 9);
    torre(m, 0, 0, 1.4, 1, 20.2, 25, mezcla(c, CAL, 0.3), 6);
    torre(m, 0, 0, 1, 2.1, 25, 26.4, hex('#7f7a6c'), 8);
    m.copa(0, 26.4, 0, 1.1, 0, 2, hex('#e8a13a'), 6);
    // Las torres venecianas, a los lados de la avenida que sube al Palau.
    for (const z of [-11, 11]) {
      const x = 58;
      m.caja(x - 3, x + 3, -1, 5, z - 3, z + 3, MARMOL);
      m.caja(x - 2.4, x + 2.4, 5, 30, z - 2.4, z + 2.4, LADRILLO);
      for (const k of [-1.2, 0, 1.2]) hueco(m, x + k - 0.15, x + k + 0.15, 6, 28, z + 2.45, mezcla(LADRILLO, NEGRO, 0.25));
      m.caja(x - 2.9, x + 2.9, 30, 31, z - 2.9, z + 2.9, MARMOL);
      m.caja(x - 2.2, x + 2.2, 31, 36, z - 2.2, z + 2.2, MARMOL);
      for (const k of [-1.1, 1.1]) {
        hueco(m, x + k - 0.6, x + k + 0.6, 31.6, 35, z + 2.25);
        m.cuad([x - 2.25, 31.6, z + k - 0.6], [x - 2.25, 31.6, z + k + 0.6], [x - 2.25, 35, z + k + 0.6], [x - 2.25, 35, z + k - 0.6], NEGRO, 1);
      }
      torre(m, x, z, 3, 0, 36, 44, hex('#6f9a86'), 4);
    }
    // El Palau Nacional, en la montaña.
    const p = hex('#e3d2ae');
    torre(m, 175, 0, 75, 40, -6, 22, hex('#6f8f58'), 9);
    m.caja(142, 170, 18, 34, -34, 34, p);
    cupula(m, 158, 34, 0, 11, 12, 4, [hex('#8fa39a'), hex('#9caea6')], 10, 3);
    for (const z of [-24, 24]) {
      torre(m, 148, z, 4, 3.6, 34, 44, p, 8);
      torre(m, 148, z, 3.6, 0, 44, 50, hex('#8fa39a'), 8);
    }
    // Las Arenas: plaza de toros de ladrillo con su cubierta nueva.
    const [ax, az] = [-66, -16];
    torre(m, ax, az, 22, 22, -1, 13, LADRILLO, 18);
    torre(m, ax, az, 22.4, 22.4, 6, 7, CAL, 18);
    torre(m, ax, az, 22.4, 22.4, 13, 14, CAL, 18);
    // La cubierta nueva, como un plato puesto encima, y el ascensor de la esquina.
    torre(m, ax, az, 19, 19, 14, 16.4, hex('#7a5b4c'), 18);
    torre(m, ax, az, 23.4, 21, 16.4, 17.4, hex('#8d8f92'), 18);
    torre(m, ax, az, 21, 0, 17.4, 20, hex('#cfd6da'), 18);
    m.caja(ax + 23, ax + 26, -1, 25, az + 6, az + 9, hex('#6f7a84'));
    torre(m, ax + 24.5, az + 7.5, 3, 3, 18, 21.5, hex('#aab2ba'), 8);
    m.caja(ax + 24.2, ax + 24.8, 25, 33, az + 7.2, az + 7.8, hex('#c8382f'));
    for (let k = 0; k < 9; k++) {
      const a = -0.75 + k * 0.28;
      const r = 22.2;
      const v = (d: number, y: number): [number, number, number] => [ax + Math.cos(a + d) * r, y, az + Math.sin(a + d) * r];
      for (const [y0, y1] of [[1, 5], [8, 12]]) m.cuad(v(0.07, y0), v(-0.07, y0), v(-0.07, y1), v(0.07, y1), mezcla(LADRILLO, NEGRO, 0.55), 1);
    }
  },
  /** Valencia: la Puerta del Mar, tres huecos y un remate con pináculos. */
  puertadelmar(m: Malla): void {
    torre(m, 0, 0, 17.4, 17.4, -0.4, 0.4, SETO, 20);
    torre(m, 0, 0, 16.5, 16.5, 0.35, 0.45, HIERBA, 20);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      m.copa(Math.cos(a) * 13.5, 0.5, Math.sin(a) * 13.5, 1.3, 0, 0.6, k % 2 ? hex('#e2483d') : hex('#f0c33c'), 6);
    }
    const c = mezcla(ARENISCA, CAL, 0.4);
    const claro = mezcla(c, CAL, 0.4);
    for (const [a, b] of [[-9, -6.6], [-4.4, -2.5], [2.5, 4.4], [6.6, 9]]) m.caja(a, b, 0.2, 9, -1.5, 1.5, c);
    // Huecos de los lados, con dintel; el del centro, con arco.
    for (const l of [-1, 1]) m.caja(Math.min(l * 4.4, l * 6.6), Math.max(l * 4.4, l * 6.6), 5.4, 9, -1.4, 1.4, c);
    for (let k = 0; k < 8; k++) {
      const e = (q: number): readonly [number, number] => [-Math.cos((q / 8) * Math.PI) * 2.5, 6 + Math.sin((q / 8) * Math.PI) * 2.5];
      const [[ax, ay], [bx, by]] = [e(k), e(k + 1)];
      m.cuad([ax, ay, 1.5], [bx, by, 1.5], [bx, 9, 1.5], [ax, 9, 1.5], c);
      m.cuad([bx, by, -1.5], [ax, ay, -1.5], [ax, 9, -1.5], [bx, 9, -1.5], c);
      m.cuad([ax, ay, -1.5], [bx, by, -1.5], [bx, by, 1.5], [ax, ay, 1.5], c, 0.6);
    }
    for (const x of [-7.8, -3.4, 3.4, 7.8]) for (const z of [1.7, -1.7]) m.caja(x - 0.5, x + 0.5, 0.2, 9, z - 0.25, z + 0.25, claro);
    m.caja(-9.6, 9.6, 9, 10.2, -2.1, 2.1, claro);
    m.caja(-4.6, 4.6, 10.2, 12.6, -1.4, 1.4, c);
    m.caja(-5, 5, 12.6, 13.2, -1.7, 1.7, claro);
    hueco(m, -1.5, 1.5, 10.5, 12.4, 1.45, POSTE);
    // Relieves sobre las puertas pequeñas, trofeos en las esquinas y el escudo con el murciélago arriba.
    for (const l of [-1, 1]) {
      hueco(m, l * 5.5 - 1.1, l * 5.5 + 1.1, 6.6, 8.1, 1.45, mezcla(c, PIEDRA, 0.45));
      m.caja(l * 8.2 - 0.8, l * 8.2 + 0.8, 10.2, 10.9, -0.8, 0.8, claro);
      m.copa(l * 8.2, 11.7, 0, 0.85, 0.8, 1.2, c, 6);
      torre(m, l * 4.1, 0, 0.35, 0.5, 13.2, 14.4, claro, 6);
      m.copa(l * 4.1, 14.6, 0, 0.45, 0.2, 0.7, claro, 6);
      m.tri([l * 0.3, 17, 0.1], [l * 1.7, 17.7, 0.1], [l * 0.5, 16.2, 0.1], POSTE, 1);
    }
    m.caja(-1.6, 1.6, 13.2, 13.8, -0.8, 0.8, claro);
    m.copa(0, 14.9, 0, 1.25, 1.2, 1.5, c, 6);
    m.copa(0, 16.8, 0, 0.45, 0.4, 0.7, POSTE, 5);
    for (const [x, z] of [[-13, 7], [13, 7], [-13, -8], [13, -8]]) palmera(m, x, 0.3, z, 6, x + z);
  },
  /** Alicante: la columna de los Luceros, con su estrella, los caballos en el agua y palmeras alrededor. */
  luceros(m: Malla): void {
    pilon(m, 10, 8, HIERBA);
    const c = hex('#dcc999');
    torre(m, 0, 0, 6, 5.4, 0.8, 3, mezcla(c, PIEDRA, 0.2), 8);
    torre(m, 0, 0, 4, 3.4, 3, 5.6, c, 8);
    m.caja(-1.9, 1.9, 5.6, 17.5, -1.9, 1.9, c);
    for (const g of [-1, 1]) for (const [x, z] of [[g * 1.95, 0], [0, g * 1.95]]) m.caja(x - 0.55, x + 0.55, 6.6, 13, z - 0.55, z + 0.55, mezcla(c, CAL, 0.35));
    for (const g of [-1, 1]) {
      const [x, y, z] = [0, 15.4, g * 1.97];
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 4;
        const [u, v] = [Math.cos(a) * 1.1, Math.sin(a) * 1.1];
        const [p, q] = [-Math.sin(a) * 0.22, Math.cos(a) * 0.22];
        for (const s of [1, -1]) {
          const t: [[number, number, number], [number, number, number], [number, number, number]] = [[x + p * s, y + q * s, z], [x - u * s * g, y - v * s, z], [x - p * s, y - q * s, z]];
          m.tri(t[0], t[1], t[2], hex('#c2553c'), 1);
          m.tri(t[2], t[1], t[0], hex('#c2553c'), 1);
        }
      }
    }
    torre(m, 0, 0, 2.5, 2.5, 17.5, 18.3, mezcla(c, CAL, 0.4), 8);
    torre(m, 0, 0, 1.8, 1.5, 18.3, 21, c, 8);
    torre(m, 0, 0, 1.6, 0, 21, 23.6, mezcla(c, PIEDRA, 0.2), 8);
    // Cuatro caballos que salen del agua.
    for (const [x, z] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
      const [a, b] = [x * 5.2, z * 5.2];
      m.caja(a - 0.7, a + 0.7, 1, 4.6, b - 0.7, b + 0.7, c);
      m.caja(a + x * 0.5 - 0.5, a + x * 0.5 + 0.5, 4, 6.2, b + z * 0.5 - 0.5, b + z * 0.5 + 0.5, c);
      m.caja(a + x * 1.2 - 0.45, a + x * 1.2 + 0.45, 5.4, 6.2, b + z * 1.2 - 0.45, b + z * 1.2 + 0.45, c);
    }
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) / 8) * Math.PI * 2;
      palmera(m, Math.cos(a) * 14, 0.3, Math.sin(a) * 14, 6.5, k);
    }
  },
};
