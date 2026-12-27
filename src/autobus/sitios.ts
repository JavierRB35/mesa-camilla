/**
 * Más sitios, dibujados mirando fotos de cada uno: los que van con la ciudad de la que se sale o a la que se
 * llega. Mismas medidas que en `hitos.ts`: x a la derecha, z hacia quien llega, y hacia arriba, en metros.
 */
import { AZUL, CAL, cara, type Color, FIESTA, hex, LUZ, type Malla, mezcla, NEGRO, NIEVE, PASTO, PIEDRA, POSTE, RAYA, TEJA, type V } from './formas';
import { AGUA, almenado, arcos, ARENISCA, campanario, casita, cerro, cipres, cuatroAguas, cupula, DORADO, estanque, GRANITO, hueco, LADRILLO, palmera, PIZARRA, torre, ventanas, ventanasLado } from './piezas';

type Dibujo = (m: Malla, lado: number, noche: boolean) => void;

const VIDRIO = hex('#4f6675');
const BLANCO = hex('#f6f7f5');
const ALBERO = hex('#e3b765');
const BOSQUE = [hex('#4f7a45'), hex('#5f8a4a'), hex('#476f42')];
/** Árboles de copa redonda subiendo por un cerro, por la parte que se ve. */
function arboleda(m: Malla, x: number, z: number, r0: number, r1: number, y0: number, y1: number, n: number, lado: number): void {
  for (let k = 0; k < n; k++) {
    const f = ((k * 7) % 11) / 11;
    // De frente y por el lado de la carretera.
    const a = -0.35 + (k / n) * Math.PI * 1.25;
    const r = r0 + (r1 - r0) * f;
    m.copa(x - lado * Math.sin(a) * r, y0 + (y1 - y0) * f + 1.6, z + Math.cos(a) * r, 3 + (k % 3) * 0.7, 2.6, 3, BOSQUE[k % 3], 6);
  }
}
/** Torre redonda con ventanas en las caras que se ven desde la carretera. */
function tambor(m: Malla, lado: number, x: number, z: number, r: number, y0: number, y1: number, c: Color, ys: readonly number[], alto: number, v: Color, n = 12): void {
  torre(m, x, z, r, r, y0, y1, c, n);
  for (let k = 0; k < 5; k++) {
    // De la cara que mira a la carretera a la que mira a quien llega, y un poco más.
    const a = lado > 0 ? Math.PI - k * 0.5236 : k * 0.5236;
    const [cs, sn] = [Math.cos(a), Math.sin(a)];
    const p = (w: number, y: number): V => [x + cs * (r + 0.02) - sn * w, y, z + sn * (r + 0.02) + cs * w];
    const w = r * 0.13;
    for (const y of ys) m.cuad(p(w, y), p(-w, y), p(-w, y + alto), p(w, y + alto), v, 1);
  }
}

export const SITIOS = {
  // ---------- Valencia ----------
  /** La Ciudad de las Artes: el ojo, el casco, el Ágora y el puente con su mástil, en sus estanques. */
  artes(m, l) {
    const c = (d: number) => l * d;
    const [a, b] = l > 0 ? [13, 74] : [-74, -13];
    m.caja(a - 1, b + 1, -1.5, 0.25, -92, 22, hex('#e9e6dc'));
    estanque(m, a, b, 0.3, -90, 20, hex('#6fc3d8'));
    // El ojo: párpado blanco arriba y cristal debajo.
    const ojo = (x: number, z: number, rx: number, alto: number, rz: number) => {
      const N = 10;
      const p = (j: number, f: number, g = 1): V => {
        const t = -1 + (2 * j) / N;
        const r = Math.sqrt(Math.max(0, 1 - t * t)) * g;
        return [x + Math.cos(f) * r * rx, 0.3 + Math.sin(f) * r * alto, z - t * rz];
      };
      for (let j = 0; j < N; j++)
        for (let k = 0; k < 6; k++) {
          const [f0, f1] = [(k / 6) * Math.PI, ((k + 1) / 6) * Math.PI];
          const cristal = l > 0 ? k > 3 : k < 2;
          m.cuad(p(j, f0), p(j + 1, f0), p(j + 1, f1), p(j, f1), cristal ? (j % 2 ? hex('#5f8fa8') : hex('#7fabc0')) : k === (l > 0 ? 3 : 2) ? mezcla(BLANCO, PIEDRA, 0.15) : BLANCO);
        }
      m.cuad([x + rx * 0.3, 0.35, z + rz * 1.12], [x + rx * 0.3, 0.35, z - rz * 1.12], [x - rx * 0.3, 0.35, z - rz * 1.12], [x - rx * 0.3, 0.35, z + rz * 1.12], hex('#dfe6e6'), 1);
    };
    ojo(c(28), -4, 11, 12, 21);
    // El casco del Palau, con su pluma por encima.
    const [px, pz] = [c(52), -42];
    cupula(m, px, 0.3, pz, 12, 21, 19, [BLANCO, mezcla(BLANCO, PIEDRA, 0.12)], 12, 4);
    for (const y of [5, 9.5]) m.caja(px - 12.2, px + 12.2, y, y + 1.6, pz - 5, pz + 13, hex('#54707f'));
    for (let k = 0; k < 7; k++) {
      const q = (t: number): readonly [number, number] => [pz + 24 - t * 50, 13 + Math.sin(t * Math.PI * 0.86) * 13];
      const [[z0, y0], [z1, y1]] = [q(k / 7), q((k + 1) / 7)];
      m.cuad([px - 2.2, y0, z0], [px + 2.2, y0, z0], [px + 2.2, y1, z1], [px - 2.2, y1, z1], BLANCO, 1);
      m.cuad([px - l * 2.2, y0 - 1, z0], [px - l * 2.2, y1 - 1, z1], [px - l * 2.2, y1, z1], [px - l * 2.2, y0, z0], PIEDRA, l > 0 ? 1.1 : 1.1);
      m.cuad([px - l * 2.2, y0, z0], [px - l * 2.2, y1, z1], [px - l * 2.2, y1 - 1, z1], [px - l * 2.2, y0 - 1, z0], PIEDRA, 1.1);
    }
    // El Ágora, azul, con la cresta blanca.
    const [gx, gz] = [c(26), -62];
    torre(m, gx, gz, 9, 6.6, 0, 10, hex('#3a4a9a'), 10);
    torre(m, gx, gz, 6.6, 1.2, 10, 21, hex('#46589f'), 10);
    for (const s of [-1, 1]) m.cuad([gx + s * 1.4 - 0.9, 5, gz + 8.6], [gx + s * 1.4 + 0.9, 5, gz + 8.6], [gx + s * 1.6 + 0.6, 24, gz + 1], [gx + s * 1.6 - 0.6, 24, gz + 1], hex('#cfe4e2'), 1);
    // El puente: tablero, mástil inclinado y tirantes.
    m.caja(a, b, 3.4, 4.6, -84, -78, BLANCO);
    const [bx, bz] = [c(46), -81];
    for (const s of [-1, 1]) m.cuad([bx + s * 1.3 - 0.8, 4, bz + 0.5], [bx + s * 1.3 + 0.8, 4, bz + 0.5], [bx + l * 8 + 0.5, 42, bz + 0.5], [bx + l * 8 - 0.5, 42, bz + 0.5], BLANCO, 1);
    for (let k = 0; k < 9; k++) {
      const [x0, y1] = [bx - l * (6 + k * 3), 41 - k * 2.6];
      const x1 = bx + l * (8 - k * 0.55);
      m.cuad([x0 - 0.09, 4.6, bz + 0.4], [x0 + 0.09, 4.6, bz + 0.4], [x1 + 0.09, y1, bz + 0.4], [x1 - 0.09, y1, bz + 0.4], BLANCO, 0.95);
    }
    for (const [d, z] of [[15, 14], [15, -26], [15, -48], [40, 14]]) palmera(m, c(d), 0.3, z, 6.5, d);
  },
  /** El Miguelete, por encima de los tejados. */
  micalet(m, l) {
    const x = l * 34;
    torre(m, x, 0, 5.4, 5.2, -1, 24, ARENISCA, 8);
    for (const y of [8.5, 17, 24]) torre(m, x, 0, 5.7, 5.7, y, y + 0.7, mezcla(ARENISCA, CAL, 0.35), 8);
    torre(m, x, 0, 5.1, 5, 24.7, 34, ARENISCA, 8);
    // Ventanales apuntados del cuerpo de campanas.
    for (const [dx, dz] of [[0, 4.75], [-l * 4.75, 0]]) {
      if (dz) {
        hueco(m, x - 1, x + 1, 26, 31, dz);
        m.tri([x - 1, 31, dz], [x + 1, 31, dz], [x, 33, dz], NEGRO, 1);
      } else cara(m, l, Math.abs(x) - 4.75, 26, 32, -1, 1, NEGRO, 1);
    }
    torre(m, x, 0, 5.4, 5.4, 34, 35.2, mezcla(ARENISCA, CAL, 0.3), 8);
    torre(m, x, 0, 1.6, 1.4, 35.2, 40, ARENISCA, 6);
    hueco(m, x - 0.6, x + 0.6, 36, 39, 1.45);
    torre(m, x, 0, 1.6, 0, 40, 43.5, ARENISCA, 6);
    // La catedral, con su cimborrio, y una cúpula azul.
    m.caja(x + l * 5, x + l * 27, -1, 15, -22, -2, mezcla(ARENISCA, PIEDRA, 0.25));
    torre(m, x + l * 17, -12, 6, 5.6, 15, 25, ARENISCA, 8);
    for (const k of [-2.6, 0, 2.6]) hueco(m, x + l * 17 + k - 0.7, x + l * 17 + k + 0.7, 17, 23, -5.9);
    cupula(m, x + l * 7, 15, -6, 3.6, 4.4, 3.6, [hex('#2f5f9a'), hex('#3a6fae')], 8, 3);
  },

  // ---------- Madrid ----------
  /** La Puerta de Alcalá: tres arcos y dos puertas, de granito. */
  alcala(m, l) {
    const x = l * 27;
    const c = hex('#d9d5cc');
    // La rotonda, con sus flores.
    torre(m, x, 0, 19, 19, -1, 0.12, PASTO[0], 14);
    torre(m, x, 0, 17.6, 17.2, 0.12, 0.45, FIESTA[0], 14);
    torre(m, x, 0, 16.4, 16.2, 0.12, 0.6, PASTO[1], 14);
    arcos(m, x - 7.8, 3, 5.2, 0, 10.4, 0, 4, 1.5, c, 0);
    for (const s of [-1, 1]) {
      const p = x + s * 12.6;
      m.caja(p - 0.8, p + 0.8, 0, 10.4, -2, 2, c);
      m.caja(Math.min(p, x + s * 8.4), Math.max(p, x + s * 8.4), 6, 10.4, -2, 2, c);
      m.caja(x + s * 10.6 - 1, x + s * 10.6 + 1, 7, 8.8, 2, 2.15, CAL);
    }
    m.caja(x - 13.8, x + 13.8, 10.4, 11.3, -2.5, 2.5, CAL);
    m.caja(x - 13.2, x + 13.2, 11.3, 12, -2.1, 2.1, c);
    // Columnas, y el cuerpo del centro con su frontón y su letrero.
    for (const k of [-13.1, -8.4, -7.2, -3.2, -2, 2, 3.2, 7.2, 8.4, 13.1]) torre(m, x + k, 2.3, 0.45, 0.4, 0, 10.4, CAL, 6);
    m.caja(x - 4.6, x + 4.6, 12, 16, -2, 2, c);
    hueco(m, x - 3.2, x + 3.2, 12.8, 15.2, 2.05, CAL, 1);
    for (const y of [13.3, 14, 14.7]) hueco(m, x - 2.6, x + 2.6, y - 0.12, y + 0.12, 2.1, PIEDRA, 0.8);
    m.caja(x - 5, x + 5, 16, 16.5, -2.3, 2.3, CAL);
    m.tri([x - 5, 16.5, 2.3], [x + 5, 16.5, 2.3], [x, 18.6, 2.3], c);
    m.cuad([x - 5, 16.5, 2.3], [x, 18.6, 2.3], [x, 18.6, -2.3], [x - 5, 16.5, -2.3], CAL);
    m.cuad([x, 18.6, 2.3], [x + 5, 16.5, 2.3], [x + 5, 16.5, -2.3], [x, 18.6, -2.3], CAL);
    m.copa(x, 19.6, 0.6, 1.2, 1.2, 1.6, CAL, 6);
    for (const k of [-12.6, -8, 8, 12.6]) m.copa(x + k, 13, 0.6, 0.8, 1, 1.5, CAL, 5);
  },
  /** El Metrópolis, en la esquina donde empieza la Gran Vía: cúpula de pizarra y oro, y la Victoria arriba. */
  metropolis(m, l, noche) {
    const c = hex('#efe9da');
    const [x, z] = [l * 17, 5];
    const v = noche ? LUZ : VIDRIO;
    const ys = [6, 10.4, 14.8, 19];
    // Las dos alas: una da a la carretera y la otra se aleja.
    const [x0, x1] = l > 0 ? [11.5, 30] : [-30, -11.5];
    m.caja(x0, x1, -1, 22, -20, 3, c);
    ventanasLado(m, l, 11.45, -20, 1, 6, ys, 2.8, v);
    ventanas(m, l > 0 ? 22.5 : -30, l > 0 ? 30 : -22.5, 3, ys, 2.8, 3.05, v);
    for (const y of [5, 22]) m.caja(x0 - 0.5, x1 + 0.5, y, y + 0.7, -20.5, 3.5, CAL);
    m.cuad([x0, 22.7, 3], [x1, 22.7, 3], [x1 - 1.5, 26, 0.5], [x0 + 1.5, 26, 0.5], PIZARRA);
    if (l > 0) m.cuad([x0, 22.7, -20], [x0, 22.7, 3], [x0 + 1.5, 26, 0.5], [x0 + 1.5, 26, -20], PIZARRA);
    else m.cuad([x1, 22.7, 3], [x1, 22.7, -20], [x1 - 1.5, 26, -20], [x1 - 1.5, 26, 0.5], PIZARRA);
    // La torre redonda, columnas por pares y la cúpula.
    tambor(m, l, x, z, 6, -1, 24, c, ys, 3, v);
    tambor(m, l, x, z, 6.02, 0, 4.6, hex('#c9bfa8'), [0.6], 3.2, noche ? LUZ : hex('#7a3a2a'));
    for (const y of [5, 13.6, 23.6]) torre(m, x, z, 6.5, 6.5, y, y + 0.7, CAL, 12);
    for (let k = 0; k < 9; k++) {
      const a = 0.26 + k * 0.5236;
      const cx = x - l * Math.cos(a) * 6.3;
      const cz = z + Math.sin(a) * 6.3;
      if (k < 7) torre(m, cx, cz, 0.42, 0.38, 14.3, 23.6, BLANCO, 5);
    }
    torre(m, x, z, 5.4, 5.2, 24.3, 28, c, 12);
    hueco(m, x - 2, x + 2, 25.4, 26.8, z + 5.5, PIZARRA);
    hueco(m, x - 1.7, x + 1.7, 25.9, 26.3, z + 5.55, RAYA);
    cupula(m, x, 28, z, 5.4, 6.6, 5.4, hex('#3b4350'), 12, 4);
    for (const [y, r] of [[28, 5.55], [30.7, 4.95], [33, 3.3]]) torre(m, x, z, r, r, y, y + 0.45, DORADO, 12);
    torre(m, x, z, 1.3, 1, 34.4, 36.4, DORADO, 8);
    // La Victoria, con las alas abiertas.
    torre(m, x, z, 0.75, 0.3, 36.4, 39.6, NEGRO, 5);
    m.copa(x, 40, z, 0.4, 0.4, 0.5, NEGRO, 5);
    for (const s of [-1, 1]) {
      const w: [V, V, V] = [[x, 38.4, z], [x + s * 3.4, 41, z], [x + s * 1.6, 37.6, z]];
      if (s > 0) m.tri(w[0], w[2], w[1], NEGRO, 1);
      else m.tri(w[0], w[1], w[2], NEGRO, 1);
    }
  },
  /** El Faro de Moncloa. */
  faro(m, l, noche) {
    // A escala menor: entero, no cabría en la pantalla.
    const antes = m.marco;
    const e = ([a, b, c]: V): V => [l * 24 + (a - l * 24) * 0.62, b * 0.62, c * 0.62];
    m.marco = (q) => (antes ? antes(e(q)) : e(q));
    const x = l * 24;
    const c = hex('#c3c8cc');
    torre(m, x, 0, 1.9, 1.8, -1, 34, c, 10);
    hueco(m, x - 0.4, x + 0.4, 0, 28, 1.95, hex('#3f4a52'));
    m.caja(x + l * 2.6 - 0.45, x + l * 2.6 + 0.45, 0, 29, -0.5, 0.5, NEGRO);
    for (let y = 4; y < 28; y += 6) m.caja(x + Math.min(0, l * 2.6), x + Math.max(0, l * 2.6), y, y + 0.35, -0.2, 0.2, c);
    // El platillo: panza clara, ventanas alrededor y cubierta.
    torre(m, x, 0, 2, 7.4, 28, 30.6, hex('#d8d5cc'), 16);
    torre(m, x, 0, 7.4, 8.4, 30.6, 31.2, NEGRO, 16);
    torre(m, x, 0, 8.4, 8.4, 31.2, 33.4, noche ? LUZ : hex('#7f9cab'), 16);
    torre(m, x, 0, 8.7, 8.5, 33.4, 34, c, 16);
    torre(m, x, 0, 8.4, 2, 34, 34.8, c, 16);
    m.caja(x - 0.5, x + 0.5, 34, 40, -0.5, 0.5, c);
    m.caja(x - 0.2, x + 0.2, 40, 46, -0.2, 0.2, FIESTA[0]);
    m.marco = antes;
  },
  /** Las Cuatro Torres, a lo lejos. */
  torres(m, l, noche) {
    const z = -150;
    const v = [hex('#6f8596'), hex('#4d5f6d'), hex('#7d8f9b'), hex('#5b6f86')];
    const base = l * 105;
    // Cada una con lo suyo: la que se estrecha arriba, la del marco, la de tres gajos y la de cristal.
    torre(m, base - 42, z, 8.5, 6.4, -5, 84, v[0], 12);
    m.caja(base - 17, base - 3, -5, 92, z - 8, z + 8, v[1]);
    for (const y of [18, 46, 74]) hueco(m, base - 15.5, base - 4.5, y, y + 19, z + 8.1, noche ? hex('#c9b87a') : hex('#8fa6b5'));
    hueco(m, base - 15.5, base - 4.5, 86, 90, z + 8.1, hex('#c7dbe6'));
    for (const [dx, dz] of [[-4, 3], [4, 3], [0, -4]]) torre(m, base + 18 + dx, z + dz, 5.6, 5.6, -5, 82, v[2], 8);
    torre(m, base + 45, z, 8, 9.4, -5, 60, v[3], 6);
    torre(m, base + 45, z, 9.4, 6.4, 60, 90, mezcla(v[3], NIEVE, 0.25), 6);
  },

  // ---------- Segovia ----------
  /** La ciudad vieja en su cerro: la catedral dorada y, al fondo, el Alcázar en la proa. */
  alcazar(m, l) {
    const oro = hex('#d9bd87');
    const x = l * 58;
    cerro(m, x, -70, 48, 32, 11, hex('#a59a66'), 12);
    for (let k = 0; k < 16; k++) {
      const a = -0.3 + k * 0.27;
      casita(m, x - l * Math.sin(a) * 37, 6 + (k % 3) * 1.5, -70 + Math.cos(a) * 37, 3.2, 2.8, 4.6, mezcla(oro, CAL, (k % 4) / 8));
    }
    // La catedral: torre con su cúpula y un bosque de pináculos.
    const [cx, cz] = [x - l * 6, -58];
    m.caja(cx - 9, cx + 9, 10, 25, cz - 24, cz + 6, oro);
    ventanas(m, cx - 9, cx + 9, 4, [17], 5, cz + 6.05, hex('#7a6a58'), 0.4);
    ventanasLado(m, l, Math.abs(cx) - 9.05, cz - 24, cz + 6, 6, [17], 5, hex('#7a6a58'), 0.35);
    for (let k = 0; k < 7; k++) torre(m, cx - l * 9, cz + 5 - k * 4.8, 0.7, 0, 25, 31, mezcla(oro, CAL, 0.3), 4);
    for (const k of [-3.5, 1, 5.5]) torre(m, cx + l * k, cz + 6, 0.7, 0, 25, 31, mezcla(oro, CAL, 0.3), 4);
    torre(m, cx, cz - 14, 4.4, 4.2, 25, 30, oro, 8);
    cupula(m, cx, 30, cz - 14, 4.4, 5, 4.4, mezcla(oro, PIEDRA, 0.25), 8, 3);
    const t = cx + l * 11;
    m.caja(t - 3.4, t + 3.4, 10, 40, cz - 1, cz + 5.8, oro);
    for (const y of [22, 32]) for (const k of [-1.5, 1.5]) hueco(m, t + k - 0.8, t + k + 0.8, y, y + 5.5, cz + 5.85);
    torre(m, t, cz + 2.4, 3.2, 3, 40, 44, oro, 8);
    cupula(m, t, 44, cz + 2.4, 3.2, 4, 3.2, mezcla(oro, PIEDRA, 0.25), 8, 3);
    torre(m, t, cz + 2.4, 0.6, 0, 47.6, 52, oro, 4);
    // El Alcázar: la proa de roca, la torre de Juan II y los chapiteles de pizarra.
    const [ax, az] = [x + l * 4, -128];
    torre(m, ax, az, 26, 17, -5, 14, hex('#b59a72'), 9);
    m.caja(ax - 15, ax + 15, 12, 27, az - 8, az + 8, oro);
    cuatroAguas(m, ax - 15.5, ax + 15.5, 27, az - 8.5, az + 8.5, 8, PIZARRA);
    almenado(m, ax + l * 12 - 5, ax + l * 12 + 5, 12, 44, az - 4, az + 5, mezcla(oro, CAL, 0.12));
    for (const k of [-5, 0, 5]) torre(m, ax + l * 12 + k, az + 5, 1.3, 1.3, 37, 46, oro, 6);
    torre(m, ax - l * 16, az + 3, 4.6, 4.6, 8, 32, oro, 10);
    torre(m, ax - l * 16, az + 3, 5, 0, 32, 47, PIZARRA, 10);
    for (const [dx, dz] of [[-l * 11, 8], [-l * 20.5, 6], [-l * 4, 8.5]]) {
      torre(m, ax + dx, az + dz, 1.5, 1.5, 14, 32, oro, 6);
      torre(m, ax + dx, az + dz, 1.8, 0, 32, 40, PIZARRA, 6);
    }
    ventanas(m, ax - 12, ax + 7, 6, [19], 3, az + 8.05, NEGRO, 0.3);
    arboleda(m, x, -70, 50, 40, -1, 6, 14, l);
  },

  // ---------- Granada ----------
  /** La Alhambra sobre su bosque, yendo hacia poniente: palacios, Comares, Carlos V y la Alcazaba con la Vela. */
  alhambra(m, l) {
    const R = [hex('#c98f63'), hex('#bd7f55'), hex('#d6a577')];
    const x = l * 66;
    // La colina, alargada como la de verdad.
    for (const [z, r] of [[34, 40], [-6, 44], [-46, 42]]) cerro(m, x, z, r, 24, 17, hex('#8a8a52'), 10);
    for (const z of [38, 0, -38]) arboleda(m, x, z, 40, 25, -1, 14, 15, l);
    const f = x - l * 22;
    const muro = (z0: number, z1: number, y: number, c: Color, d = 0) => {
      const [a, b] = [f + l * d, f + l * (d + 3)];
      m.caja(Math.min(a, b), Math.max(a, b), 12, y, z0, z1, c);
      for (let z = z0; z < z1 - 1; z += 2.6) m.caja(Math.min(a, a + l), Math.max(a, a + l), y, y + 1.1, z, z + 1.4, c);
    };
    const torreon = (z: number, w: number, y: number, c: Color, d = 0, huecos = true) => {
      const cx = f + l * (d + w / 2 - 1);
      almenado(m, cx - w / 2, cx + w / 2, 11, y, z - w / 2, z + w / 2, c);
      if (huecos) {
        ventanasLado(m, l, Math.abs(cx) - w / 2 - 0.05, z - w / 2, z + w / 2, 3, [y - 7.5], 2.6, NEGRO, 0.4);
        ventanas(m, cx - w / 2, cx + w / 2, 3, [y - 7.5], 2.6, z + w / 2 + 0.05, NEGRO, 0.4);
      }
    };
    muro(-60, 58, 20, R[0]);
    // El Partal y las torres pequeñas.
    for (const z of [54, 36]) torreon(z, 5.4, 24.5, R[1]);
    // Los palacios, con sus tejados, y Comares, la grande.
    for (const [z, d, h] of [[24, 4, 23], [12, 9, 24.5], [-12, 6, 23]]) {
      const cx = f + l * (d + 5);
      m.caja(cx - 5, cx + 5, 15, h, z - 5, z + 5, R[2]);
      cuatroAguas(m, cx - 5.5, cx + 5.5, h, z - 5.5, z + 5.5, 2.6, hex('#b0765a'));
    }
    torreon(0, 11, 37, R[0], -1);
    // La iglesia de Santa María y el palacio de Carlos V, cuadrado y de piedra clara.
    campanario(m, f + l * 24, 16, 1.7, 37, R[1], hex('#8a6a55'), 7);
    const cv = f + l * 23;
    m.caja(cv - 11, cv + 11, 15, 29, -22, -2, hex('#d8bf95'));
    ventanas(m, cv - 11, cv + 11, 6, [17.5, 23.5], 3, -1.95, hex('#8a745a'), 0.35);
    ventanasLado(m, l, Math.abs(cv) - 11.05, -22, -2, 6, [23.5], 3, hex('#8a745a'), 0.35);
    // La Alcazaba y la torre de la Vela, con su espadaña y su bandera.
    muro(-66, -34, 25, R[1], 5);
    torreon(-37, 7, 30, R[1], 5, false);
    torreon(-48, 6, 28.5, R[2], 3, false);
    torreon(-62, 10, 36, R[2], 3);
    const vx = f + l * 7;
    m.caja(vx - 1.3, vx + 1.3, 36, 40, -62.6, -61.6, LADRILLO);
    hueco(m, vx - 0.6, vx + 0.6, 37, 39, -61.55);
    m.caja(vx + l * 3 - 0.08, vx + l * 3 + 0.08, 36, 43, -62.1, -61.9, POSTE);
    m.cuad([vx + l * 3, 41, -62], [vx + l * 3 + 2.8, 41, -62], [vx + l * 3 + 2.8, 42.8, -62], [vx + l * 3, 42.8, -62], FIESTA[0], 1);
    for (const [z, d, h] of [[46, 6, 9], [30, 2, 8], [18, 17, 10], [7, 13, 9], [-26, 7, 9], [-30, 11, 8], [62, 4, 10], [66, 8, 9]]) cipres(m, f + l * d, 17, z, h);
  },
  /** El Albaicín: casas blancas, cipreses y la torre de San Nicolás. */
  albaicin(m, l) {
    const x = l * 47;
    cerro(m, x, -6, 38, 14, 15, hex('#a99a62'), 11);
    for (let k = 0; k < 30; k++) {
      const f = Math.floor(k / 10) / 3;
      const a = -0.45 + (k % 10) * 0.34 + f * 0.4;
      const r = 33 - f * 24;
      const [cx, cz, y] = [x - l * Math.sin(a) * r, -6 + Math.cos(a) * r, 3.2 + f * 11.5];
      casita(m, cx, y, cz, 2.9 + (k % 3) * 0.3, 2.8, 4 + (k % 2), k % 6 === 4 ? hex('#e8cda0') : CAL);
      if (k % 4 === 1) cipres(m, cx + 3.6, y, cz + 1.5, 7 + (k % 3));
    }
    campanario(m, x, -8, 2, 27, LADRILLO, TEJA, 3);
    m.caja(x + l * 2, x + l * 12, 13, 20, -14, -4, CAL);
  },

  // ---------- Sevilla ----------
  /** La Plaza de España: media luna de ladrillo con una torre en cada punta, el canal y la fuente. */
  plazaespana(m, l, noche) {
    const c = hex('#c98a58');
    const [x, z] = [l * 24, 0];
    const [R0, R1] = [31, 38];
    m.caja(l > 0 ? 13 : -64, l > 0 ? 64 : -13, -1.5, 0.05, -40, 40, ALBERO);
    // Desde el centro: `a` = 0 es el fondo, y las puntas dan a la carretera.
    const p = (a: number, r: number, y: number): V => [x + l * Math.cos(a) * r, y, z + Math.sin(a) * r];
    const N = 16;
    const muro = (a0: number, a1: number, r: number, y0: number, y1: number, col: Color, luz?: number) => {
      if (l > 0) m.cuad(p(a0, r, y0), p(a1, r, y0), p(a1, r, y1), p(a0, r, y1), col, luz);
      else m.cuad(p(a1, r, y0), p(a0, r, y0), p(a0, r, y1), p(a1, r, y1), col, luz);
    };
    const tapa = (a0: number, a1: number, r0: number, y0: number, r1: number, y1: number, col: Color) => {
      if (l > 0) m.cuad(p(a0, r0, y0), p(a1, r0, y0), p(a1, r1, y1), p(a0, r1, y1), col);
      else m.cuad(p(a1, r0, y0), p(a0, r0, y0), p(a0, r1, y1), p(a1, r1, y1), col);
    };
    for (let k = 0; k < N; k++) {
      const [a0, a1] = [-1.5 + (k / N) * 3, -1.5 + ((k + 1) / N) * 3];
      const g = (a1 - a0) / 3;
      muro(a0, a1, R0, 0, 10, c);
      // Dos arcos por tramo, y encima la galería.
      for (const j of [0.35, 1.75]) {
        muro(a0 + g * j, a0 + g * (j + 0.9), R0 - 0.06, 0.9, 5, noche ? LUZ : hex('#5a3a2c'), 1);
        muro(a0 + g * (j + 0.2), a0 + g * (j + 0.7), R0 - 0.06, 6.8, 9, noche ? LUZ : VIDRIO, 1);
      }
      muro(a0, a1, R0 - 0.1, 5.5, 6.1, CAL, 1);
      muro(a0, a1, R0 - 0.1, 0, 0.9, AZUL, 1);
      tapa(a0, a1, R0 - 0.5, 10, (R0 + R1) / 2, 12.4, TEJA);
      // El canal.
      tapa(a0, a1, 23.5, 0.12, 27, 0.12, AGUA);
    }
    // La puerta del medio.
    m.caja(Math.min(x + l * 29.5, x + l * 38), Math.max(x + l * 29.5, x + l * 38), 0, 15.5, -6, 6, c);
    ventanasLado(m, l, Math.abs(x) + 29.45, -6, 6, 3, [0.8], 6, noche ? LUZ : hex('#5a3a2c'), 0.55);
    ventanasLado(m, l, Math.abs(x) + 29.45, -6, 6, 3, [9], 4, VIDRIO, 0.4);
    m.caja(Math.min(x + l * 30, x + l * 34), Math.max(x + l * 30, x + l * 34), 15.5, 19, -3, 3, c);
    // Las torres.
    for (const s of [-1, 1]) {
      const [tx, tz] = [x + l * 3, s * 34.5];
      m.caja(tx - 3.4, tx + 3.4, -1, 18, tz - 3.4, tz + 3.4, c);
      for (const y of [6, 12]) {
        ventanas(m, tx - 3.4, tx + 3.4, 1, [y], 3.6, tz + 3.45, hex('#5a3a2c'), 0.35);
        ventanasLado(m, l, Math.abs(tx) - 3.45, tz - 3.4, tz + 3.4, 1, [y], 3.6, hex('#5a3a2c'), 0.35);
      }
      m.caja(tx - 3.8, tx + 3.8, 18, 18.8, tz - 3.8, tz + 3.8, CAL);
      torre(m, tx, tz, 3, 2.8, 18.8, 26, c, 8);
      hueco(m, tx - 0.8, tx + 0.8, 20.5, 24.5, tz + 2.8);
      torre(m, tx, tz, 3.3, 3.3, 26, 26.7, CAL, 8);
      torre(m, tx, tz, 1.9, 1.7, 26.7, 30.5, c, 8);
      cupula(m, tx, 30.5, tz, 1.9, 3, 1.9, hex('#4a7a8a'), 8, 2);
      torre(m, tx, tz, 0.35, 0, 33.2, 37, DORADO, 4);
    }
    // La fuente y los puentes de azulejo.
    torre(m, x + l * 6, 0, 5.4, 5.4, 0, 0.8, GRANITO, 12);
    torre(m, x + l * 6, 0, 4.8, 4.8, 0.8, 0.85, AGUA, 12);
    torre(m, x + l * 6, 0, 0.6, 0.2, 0.8, 8, NIEVE, 5);
    for (const a of [-0.85, 0.85]) {
      const [bx, , bz] = p(a, 25.2, 0);
      m.caja(bx - 2.6, bx + 2.6, 0.1, 1.5, bz - 1, bz + 1, CAL);
      m.caja(bx - 2.7, bx + 2.7, 1.5, 2.1, bz + 0.7, bz + 1.05, AZUL);
    }
    for (const [d, zz] of [[15, 22], [15, -20], [16, 38]]) palmera(m, l * d, 0, zz, 7.5, zz);
  },
  /** La Torre del Oro, el Guadalquivir, Triana enfrente y su puente. */
  torreoro(m, l, noche) {
    const c = hex('#e2cc98');
    const [a, b] = l > 0 ? [24, 74] : [-74, -24];
    // El río, con su muelle.
    m.caja(Math.min(l * 11, l * 24), Math.max(l * 11, l * 24), -1.5, 0.05, -96, 30, hex('#d8cdb8'));
    estanque(m, a, b, -0.3, -110, 44, hex('#4f8f9a'));
    m.caja(Math.min(l * 23.4, l * 24), Math.max(l * 23.4, l * 24), -1.5, 0.9, -96, 30, ARENISCA);
    const x = l * 17;
    torre(m, x, 0, 5.2, 5, -1, 14, c, 12);
    torre(m, x, 0, 5.3, 5.3, 9.6, 10, CAL, 12);
    for (let k = 0; k < 12; k++) {
      const g = (k / 12) * Math.PI * 2;
      const [px, pz] = [x + Math.cos(g) * 4.6, Math.sin(g) * 4.6];
      m.caja(px - 0.55, px + 0.55, 14, 15.3, pz - 0.55, pz + 0.55, c);
    }
    tambor(m, l, x, 0, 5.05, 4, 9, c, [5.2, 10.6], 1.7, NEGRO);
    torre(m, x, 0, 2.6, 2.5, 14, 20, c, 12);
    for (let k = 0; k < 8; k++) {
      const g = (k / 8) * Math.PI * 2;
      m.caja(x + Math.cos(g) * 2.2 - 0.35, x + Math.cos(g) * 2.2 + 0.35, 20, 20.9, Math.sin(g) * 2.2 - 0.35, Math.sin(g) * 2.2 + 0.35, c);
    }
    torre(m, x, 0, 1.5, 1.4, 20, 23, c, 8);
    hueco(m, x - 0.4, x + 0.4, 20.8, 22.4, 1.45);
    cupula(m, x, 23, 0, 1.5, 1.6, 1.5, DORADO, 8, 2);
    // Triana: fachadas de colores, muy juntas, sobre el muro del río.
    const t = l * 74;
    for (let k = 0; k < 13; k++) {
      const [z1, h] = [40 - k * 9.6, 7 + ((k * 5) % 4) * 1.5];
      const col = [CAL, ALBERO, hex('#d9785a'), CAL, hex('#f0dfb0'), hex('#8fb0c4')][k % 6];
      const [q0, q1] = l > 0 ? [t, t + 9] : [t - 9, t];
      m.caja(q0, q1, 0, h, z1 - 9.2, z1, col);
      cara(m, l, 73.9, h - 0.6, h, z1 - 9.2, z1, k % 2 ? ALBERO : CAL, 1);
      ventanasLado(m, l, 73.9, z1 - 9.2, z1, 3, h > 9 ? [2.4, 5.8] : [2.4], 1.8, noche && k % 3 ? LUZ : VIDRIO, 0.4);
    }
    m.caja(Math.min(t, t - l * 1.2), Math.max(t, t - l * 1.2), -1, 1.4, -84, 40, ARENISCA);
    // El puente, de hierro, con sus aros sobre los arcos.
    const hierro = hex('#4a5a5f');
    for (let k = 0; k < 4; k++) m.caja(a + (k * 50) / 3 - 1.5, a + (k * 50) / 3 + 1.5, -2, 3.4, -74, -64, ARENISCA);
    m.caja(a - 4, b + 4, 6.4, 7.6, -73, -65, hierro);
    for (let k = 0; k < 3; k++) {
      const [cx, r] = [a + ((k + 0.5) * 50) / 3, 7];
      for (let j = 0; j < 8; j++) {
        const e = (q: number, g: number): V => [cx - Math.cos((q / 8) * Math.PI) * (r + g), 2.6 + (Math.sin((q / 8) * Math.PI) * (r + g)) / 2, -64.9];
        m.cuad(e(j, 0), e(j + 1, 0), e(j + 1, 0.7), e(j, 0.7), hierro, 1);
      }
      for (const [dx, rr] of [[-5.6, 1.4], [5.6, 1.4], [-3.4, 0.8], [3.4, 0.8]]) {
        for (let j = 0; j < 6; j++) {
          const e = (q: number, g: number): V => [cx + dx + Math.cos((q / 6) * Math.PI * 2) * g, 6.3 - rr + Math.sin((q / 6) * Math.PI * 2) * g, -64.9];
          m.cuad(e(j, rr - 0.3), e(j, rr), e(j + 1, rr), e(j + 1, rr - 0.3), hierro, 1);
        }
      }
    }
    // Un barco de paseo.
    const bx = l * 38;
    m.caja(bx - 2, bx + 2, -0.3, 1.4, -34, -20, BLANCO);
    m.caja(bx - 1.6, bx + 1.6, 1.4, 3.2, -32, -22, VIDRIO);
    m.caja(bx - 1.9, bx + 1.9, 3.2, 3.5, -32.5, -21, BLANCO);
    for (const z of [22, 10, -14, -28, -44]) palmera(m, l * 12.4, 0, z, 7, z);
  },

  // ---------- La Pobla, Llíria y Chelva ----------
  /** La Pobla de Vallbona: campanario crema con vivos granates, cúpula de teja verde y la casa del balcón. */
  pobla(m, l) {
    const [crema, vivo, verde] = [hex('#f3e9d2'), hex('#8f3f38'), [hex('#3f8a63'), hex('#4f9a72')]];
    const x = l * 19;
    m.caja(x - 7, x + 7, -1, 10, -16, 6, crema);
    m.cuad([x - 7.5, 9.9, -16], [x - 7.5, 9.9, 6], [x, 13, 6], [x, 13, -16], TEJA);
    m.cuad([x + 7.5, 9.9, 6], [x + 7.5, 9.9, -16], [x, 13, -16], [x, 13, 6], TEJA);
    m.tri([x - 7, 10, 6], [x + 7, 10, 6], [x, 12.9, 6], crema);
    hueco(m, x - 1.2, x + 1.2, 0, 4, 6.05, hex('#5c4632'));
    torre(m, x, -12, 4.2, 4.2, 9, 14, crema, 8);
    cupula(m, x, 14, -12, 4.5, 5, 4.5, verde, 8, 3);
    torre(m, x, -12, 0.6, 0.6, 19, 20.5, crema, 6);
    // El campanario, ochavado arriba.
    const t = l * 12.4;
    m.caja(t - 2.2, t + 2.2, -1, 14, 6, 10.4, crema);
    for (const y of [6, 14]) m.caja(t - 2.5, t + 2.5, y, y + 0.5, 5.7, 10.7, vivo);
    torre(m, t, 8.2, 2.3, 2.3, 14.5, 20, crema, 8);
    for (const s of [-1, 1]) torre(m, t, 8.2, 2.55, 2.55, s > 0 ? 20 : 18.6, s > 0 ? 20.5 : 18.9, vivo, 8);
    hueco(m, t - 0.7, t + 0.7, 15.4, 18.2, 10.4);
    cara(m, l, 12.4 - 2.2, 15.4, 18.2, 7.5, 8.9, NEGRO, 1);
    torre(m, t, 8.2, 1.7, 1.6, 20.5, 22.6, crema, 8);
    m.caja(t - 0.06, t + 0.06, 22.6, 25.4, 8.14, 8.26, NEGRO);
    for (const [d, z] of [[25, 9], [28, 3]]) palmera(m, l * d, 0, z, 7, d);
  },
  /** Llíria: la iglesia de la Asunción, de piedra dorada, con la cúpula azul. */
  lliria(m, l) {
    const x = l * 21;
    const c = hex('#d8c096');
    m.caja(x - 8, x + 8, -1, 13, -24, 0, c);
    cuatroAguas(m, x - 8.5, x + 8.5, 13, -24.5, 0.5, 3, TEJA);
    // La fachada, como un retablo, con volutas arriba.
    m.caja(x - 8.6, x + 8.6, -1, 11, 0, 2, mezcla(c, CAL, 0.2));
    m.caja(x - 5, x + 5, 11, 16, 0, 1.8, mezcla(c, CAL, 0.2));
    m.tri([x - 5, 16, 1.8], [x + 5, 16, 1.8], [x, 19, 1.8], c);
    for (const s of [-1, 1]) {
      const v: V[] = [[x + s * 5, 15, 1.8], [x + s * 5, 11, 1.8], [x + s * 8.6, 11, 1.8]];
      if (s > 0) m.tri(v[1], v[2], v[0], c);
      else m.tri(v[2], v[1], v[0], c);
      torre(m, x + s * 8, 1, 0.6, 0, 11, 15, c, 5);
      for (const k of [2, 4.2]) torre(m, x + s * k, 2.2, 0.35, 0.3, 0, 10.4, CAL, 5);
    }
    hueco(m, x - 1.4, x + 1.4, 0, 5, 2.05, hex('#5c4632'));
    hueco(m, x - 0.9, x + 0.9, 7, 9.6, 2.05);
    m.caja(x - 8.9, x + 8.9, 10.6, 11.2, -0.2, 2.4, CAL);
    torre(m, x + l * 2, -15, 5, 4.8, 13, 18.5, c, 8);
    ventanas(m, x + l * 2 - 1.7, x + l * 2 + 1.7, 1, [14.6], 2.6, -10.4, NEGRO, 0.5);
    cupula(m, x + l * 2, 18.5, -15, 5.2, 5.6, 5.2, [hex('#2f5a96'), hex('#3f6fae')], 10, 4);
    torre(m, x + l * 2, -15, 0.9, 0.9, 23.8, 26, c, 6);
    torre(m, x + l * 2, -15, 1, 0, 26, 28, hex('#2f5a96'), 6);
    for (const [d, z] of [[12, 5], [30.5, 6]]) palmera(m, l * d, 0, z, 8, d);
  },
  /** Chelva: la iglesia, con su torre de ocre y el reloj. */
  chelva(m, l) {
    const x = l * 21;
    const [c, ocre] = [hex('#a8825c'), hex('#d99a4a')];
    m.caja(x - 8, x + 8, -1, 15, -20, 2, c);
    cuatroAguas(m, x - 8.5, x + 8.5, 15, -20.5, 2.5, 3, TEJA);
    for (const y of [5, 9.6, 14.4]) m.caja(x - 6, x + 6, y, y + 0.5, 2, 2.6, mezcla(c, CAL, 0.35));
    for (const y of [0.4, 5.6, 10.2]) for (const k of [-5.4, -2.6, 2.6, 5.4]) torre(m, x + k, 2.2, 0.35, 0.35, y, y + 4, mezcla(c, CAL, 0.25), 5);
    hueco(m, x - 1.3, x + 1.3, 0, 4.4, 2.05, hex('#4c3626'));
    for (const y of [6.3, 10.8]) hueco(m, x - 0.8, x + 0.8, y, y + 2.6, 2.05, hex('#6a4c34'));
    const t = x - l * 6;
    m.caja(t - 2.7, t + 2.7, 14, 20, -7, -1.6, ocre);
    torre(m, t, -1.55, 1.9, 1.9, 17, 17.01, CAL, 12);
    for (let k = 0; k < 12; k++) {
      const p = (j: number): V => [t + Math.cos((j / 12) * Math.PI * 2) * 1.9, 17.2 + Math.sin((j / 12) * Math.PI * 2) * 1.9, -1.5];
      m.tri(p(k), p(k + 1), [t, 17.2, -1.5], CAL, 1);
    }
    hueco(m, t - 0.1, t + 0.1, 17.2, 18.6, -1.45);
    hueco(m, t, t + 1, 17.1, 17.3, -1.45);
    m.caja(t - 3, t + 3, 20, 20.6, -7.3, -1.3, CAL);
    m.caja(t - 2.4, t + 2.4, 20.6, 26, -6.7, -1.9, ocre);
    hueco(m, t - 0.9, t + 0.9, 21.4, 24.8, -1.85);
    cara(m, l, Math.abs(t) - 2.45, 21.4, 24.8, -5.2, -3.4, NEGRO, 1);
    m.caja(t - 2.7, t + 2.7, 26, 26.5, -7, -1.6, CAL);
    torre(m, t, -4.3, 1.6, 1.5, 26.5, 29.5, ocre, 8);
    cupula(m, t, 29.5, -4.3, 1.6, 1.8, 1.6, TEJA, 8, 2);
    // La fuente de la plaza.
    torre(m, l * 11.5, 9, 2.2, 2.2, -0.5, 0.8, GRANITO, 8);
    torre(m, l * 11.5, 9, 1.9, 1.9, 0.8, 0.85, AGUA, 8);
    torre(m, l * 11.5, 9, 0.4, 0.3, 0.8, 2.6, GRANITO, 6);
  },
  /** Teruel: el Torico en lo alto de su columna, y los balcones de la plaza. */
  torico(m, l) {
    const x = l * 13;
    torre(m, x, 0, 3.6, 3.4, -1, 0.9, GRANITO, 10);
    torre(m, x, 0, 3, 3, 0.9, 0.95, AGUA, 10);
    torre(m, x, 0, 1.2, 1, 0.9, 2.4, CAL, 8);
    torre(m, x, 0, 0.75, 0.62, 2.4, 9, CAL, 8);
    m.caja(x - 1, x + 1, 9, 9.6, -1, 1, CAL);
    // Pequeño, pero toro.
    m.caja(x - 0.75, x + 0.75, 10.1, 10.85, -0.28, 0.28, NEGRO);
    for (const a of [-0.6, 0.5]) m.caja(x + a, x + a + 0.2, 9.6, 10.2, -0.22, 0.22, NEGRO);
    m.caja(x + 0.65, x + 1.15, 10.4, 10.95, -0.2, 0.2, NEGRO);
    for (const s of [-1, 1]) m.tri([x + 0.9, 10.9, s * 0.15], [x + 1.1, 10.9, s * 0.15], [x + 1.15, 11.4, s * 0.45], POSTE, 1);
    // Casas de la plaza, una de ellas azul y modernista.
    [hex('#8fb0c9'), hex('#b5533c'), hex('#ead9b5')].forEach((c, k) => {
      const [cx, z] = [l * 25, 5 - k * 10.5];
      m.caja(cx - 4.5, cx + 4.5, -1, 13 + (k % 2), z - 10, z, c);
      m.caja(cx - 5, cx + 5, 13 + (k % 2), 13.7 + (k % 2), z - 10.2, z + 0.4, mezcla(c, CAL, 0.5));
      ventanas(m, cx - 4.5, cx + 4.5, 3, [4, 7.4, 10.4], 1.9, z + 0.05, VIDRIO, 0.4);
      ventanasLado(m, l, 20.45, z - 10, z, 3, [4, 7.4, 10.4], 1.9, VIDRIO, 0.4);
      for (const y of [3.6, 7]) cara(m, l, 20.2, y, y + 0.7, z - 9, z - 1, hex('#5a5552'), 1);
      ventanasLado(m, l, 20.45, z - 10, z, 3, [0], 3, hex('#4c4038'), 0.7);
    });
  },
} satisfies Record<string, Dibujo>;

/** Puntos de carretera a cada lado en los que no caben casas ni árboles. */
export const HUECO_SITIO: Record<keyof typeof SITIOS, number> = {
  artes: 7, micalet: 4, alcala: 5, metropolis: 5, faro: 2, torres: 0, alcazar: 4, alhambra: 14, albaicin: 7, plazaespana: 10, torreoro: 9, pobla: 4, lliria: 4, chelva: 4, torico: 4,
};
