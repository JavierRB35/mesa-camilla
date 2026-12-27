/** Formas sencillas de colores planos para la carretera y el autobús. La luz va ya en el color. */
import { azar, PASO, type Carretera } from './carretera';
import { MEDIA } from './fisica';

export type Color = readonly [number, number, number];
type V = readonly [number, number, number];

const hex = (h: string): Color => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/** Sol alto, por la izquierda y desde detrás. */
const SOL = (() => {
  const v = [-0.5, 0.78, 0.38];
  const n = Math.hypot(...v);
  return v.map((x) => x / n);
})();

/** Bytes por vértice: tres flotantes de posición y cuatro bytes de color. */
export const BYTES = 16;

/** Triángulos sueltos, listos para la gráfica. */
export class Malla {
  n = 0;
  private f: Float32Array;
  private b: Uint8Array;

  constructor(cap = 4096) {
    this.f = new Float32Array(cap * 4);
    this.b = new Uint8Array(this.f.buffer);
  }

  datos(): Uint8Array {
    return this.b.subarray(0, this.n * BYTES);
  }

  private v(p: V, c: Color, luz: number): void {
    if ((this.n + 1) * 4 > this.f.length) {
      const g = new Float32Array(this.f.length * 2);
      g.set(this.f);
      this.f = g;
      this.b = new Uint8Array(g.buffer);
    }
    this.f.set(p, this.n * 4);
    for (let i = 0; i < 3; i++) this.b[this.n * BYTES + 12 + i] = Math.min(255, c[i] * luz);
    this.b[this.n * BYTES + 15] = 255;
    this.n++;
  }

  tri(p: V, q: V, r: V, c: Color, luz?: number): void {
    let l = luz;
    if (l === undefined) {
      const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const w = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const d = (n[0] * SOL[0] + n[1] * SOL[1] + n[2] * SOL[2]) / (Math.hypot(n[0], n[1], n[2]) || 1);
      l = 0.62 + 0.46 * Math.max(0, d);
    }
    this.v(p, c, l);
    this.v(q, c, l);
    this.v(r, c, l);
  }

  /** Cuatro esquinas en sentido contrario al reloj, vistas desde fuera. */
  cuad(p: V, q: V, r: V, s: V, c: Color, luz?: number): void {
    this.tri(p, q, r, c, luz);
    this.tri(p, r, s, c, luz);
  }

  /** Cuatro esquinas con un color abajo (las dos primeras) y otro arriba. */
  degradado(p: V, q: V, r: V, s: V, abajo: Color, arriba: Color): void {
    this.v(p, abajo, 1);
    this.v(q, abajo, 1);
    this.v(r, arriba, 1);
    this.v(p, abajo, 1);
    this.v(r, arriba, 1);
    this.v(s, arriba, 1);
  }

  /** Caja de lados `x0..x1`, `y0..y1`, `z0..z1` (sin la cara de abajo). */
  caja(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color): void {
    this.cuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c);
    this.cuad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c);
    this.cuad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c);
    this.cuad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c);
    this.cuad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], c);
  }

  /** Dos conos pegados por la base: copas de árbol. */
  copa(x: number, y: number, z: number, r: number, abajo: number, alto: number, c: Color, lados = 6): void {
    for (let i = 0; i < lados; i++) {
      const a = (i / lados) * Math.PI * 2;
      const b = ((i + 1) / lados) * Math.PI * 2;
      const p: V = [x + Math.cos(a) * r, y, z - Math.sin(a) * r];
      const q: V = [x + Math.cos(b) * r, y, z - Math.sin(b) * r];
      this.tri(p, q, [x, y + alto, z], c);
      if (abajo > 0) this.tri(q, p, [x, y - abajo, z], c);
    }
  }
}

const ASFALTO = [hex('#6b6a6e'), hex('#646367')];
const RAYA = hex('#f4efe2');
const ARCEN = hex('#b9a27c');
const CUNETA = [hex('#a9a05a'), hex('#9c9a55')];
/** Campos: trigo, olivar, barbecho rojizo, viña y rastrojo. */
const CAMPOS = [hex('#dcb75c'), hex('#b3a35c'), hex('#c2794a'), hex('#93a352'), hex('#cda866')];
const OLIVO = [hex('#7f9063'), hex('#74875a'), hex('#8a9a6c')];
const CIPRES = hex('#3f6b45');
const TRONCO = hex('#7a5a40');
const POSTE = hex('#f5f1e6');
const NEGRO = hex('#2d2a2b');
const AZUL = hex('#2a5caa');
const CAL = hex('#f7f1e3');
const TEJA = hex('#bf6a45');

/** Puntos de carretera de cada trozo. */
export const TROZO = 24;
const LADOS = [130, 46, 16, 5.6, MEDIA + 0.15, MEDIA - 0.13, 0.1];

const ruido = (i: number, j: number) => azar((i * 73856093) ^ (j * 19349663))();

/** Un trozo de carretera con su campo, en coordenadas relativas a su primer punto. */
export function trozo(c: Carretera, n: number): { malla: Malla; origen: V } {
  const m = new Malla(9000);
  const i0 = n * TROZO;
  const o = c.punto(i0);
  const origen: V = [o.x, o.y, o.z];
  // Sitio a `d` metros del centro de la carretera en el punto `i`.
  const sitio = (i: number, d: number, alto = 0): V => {
    const p = c.punto(i);
    // Por dentro de la curva el campo no puede pasar del centro del giro: se doblaría.
    if (p.k * d > 0.8) d = 0.8 / p.k;
    return [p.x + Math.cos(p.rumbo) * d - o.x, p.y + alto - o.y, p.z + Math.sin(p.rumbo) * d - o.z];
  };
  const suelo = (i: number, j: number, lado: number): V => {
    // Donde el campo se encoge por la curva, los montes también: si no, salen picos.
    const cabe = Math.min(1, Math.max(0, 0.8 / Math.max(1e-9, c.punto(i).k * lado * LADOS[j])));
    const caida = [0, 0, -0.5, -0.12, 0, 0, 0][j];
    const monte = j === 0 ? ruido(i >> 2, lado * 7) * 16 - 3 : j === 1 ? ruido(i >> 1, lado * 5) * 3 - 0.8 : 0;
    return sitio(i, LADOS[j] * lado, caida + monte * cabe * cabe);
  };

  for (let i = i0; i < i0 + TROZO; i++) {
    for (const lado of [-1, 1]) {
      const campo = CAMPOS[Math.floor(ruido(Math.floor(i / 20), 11 * lado + 3) * CAMPOS.length)];
      const surco = 0.95 + 0.08 * (i % 2);
      const tono = [campo, campo, CUNETA[i % 2], ARCEN, RAYA, ASFALTO[(i >> 1) % 2]];
      for (let j = 0; j < LADOS.length - 1; j++) {
        const [a, b, d, e] = [suelo(i, j, lado), suelo(i, j + 1, lado), suelo(i + 1, j + 1, lado), suelo(i + 1, j, lado)];
        const luz = j === 0 ? undefined : j === 1 ? surco : 1;
        if (lado < 0) m.cuad(a, b, d, e, tono[j], luz);
        else m.cuad(b, a, e, d, tono[j], luz);
      }
    }
    // Raya del centro, a trazos.
    const w = LADOS[LADOS.length - 1];
    m.cuad(sitio(i, -w), sitio(i, w), sitio(i + 1, w), sitio(i + 1, -w), i % 4 < 2 ? RAYA : ASFALTO[(i >> 1) % 2], 1);

    const p = c.punto(i);
    // Hitos de la cuneta: son los que dan la sensación de velocidad.
    if (i % 4 === 0)
      for (const lado of [-1, 1]) {
        const [x, y, z] = sitio(i, 6.2 * lado, -0.2);
        m.caja(x - 0.09, x + 0.09, y, y + 0.8, z - 0.09, z + 0.09, POSTE);
        m.caja(x - 0.1, x + 0.1, y + 0.8, y + 1.05, z - 0.1, z + 0.1, NEGRO);
      }
    // Paneles de curva cerrada, por fuera.
    if (Math.abs(p.k) > 1 / 105 && i % 5 === 0) {
      const fuera = -Math.sign(p.k);
      const [x, y, z] = sitio(i, 8 * fuera, -0.3);
      const r = [Math.cos(p.rumbo), Math.sin(p.rumbo)];
      const e = (a: number, h: number, atras = 0): V => [x + r[0] * a - r[1] * atras, y + h, z + r[1] * a + r[0] * atras];
      m.cuad(e(-1.1, 0.7), e(1.1, 0.7), e(1.1, 2.3), e(-1.1, 2.3), AZUL, 1);
      const s = -fuera;
      const punta = e(0.55 * s, 1.5, 0.05);
      for (const h of [-1, 1]) {
        const q = [e(-0.5 * s, 1.5 + 0.62 * h, 0.05), e(-0.05 * s, 1.5 + 0.62 * h, 0.05), punta, e(0.1 * s, 1.5, 0.05)] as const;
        // Según el lado, la flecha sale del derecho o del revés: se pintan las dos caras.
        m.cuad(q[0], q[1], q[2], q[3], RAYA, 1);
        m.cuad(q[3], q[2], q[1], q[0], RAYA, 1);
      }
      m.caja(x - 0.08, x + 0.08, y - 0.2, y + 0.7, z - 0.08, z + 0.08, NEGRO);
    }
    // Triángulo de peligro unos 60 m antes de cada curva cerrada: se la ve venir.
    const luego = (j: number) => Math.abs(c.punto(i + j).k) > 1 / 130;
    if (luego(16) && !luego(15) && !luego(8)) {
      const [x, y, z] = sitio(i, 6.6, -0.2);
      const r = [Math.cos(p.rumbo), Math.sin(p.rumbo)];
      const e = (a: number, h: number, atras: number): V => [x + r[0] * a - r[1] * atras, y + h, z + r[1] * a + r[0] * atras];
      m.caja(x - 0.07, x + 0.07, y, y + 1.3, z - 0.07, z + 0.07, NEGRO);
      m.tri(e(-1.1, 1.2, 0), e(1.1, 1.2, 0), e(0, 3.1, 0), hex('#c8262d'), 1);
      m.tri(e(-0.72, 1.42, 0.05), e(0.72, 1.42, 0.05), e(0, 2.68, 0.05), RAYA, 1);
      // La flecha del triángulo dice hacia dónde es.
      const s = Math.sign(c.punto(i + 16).k);
      const f = [e(-0.3 * s, 1.55, 0.1), e(0.3 * s, 1.8, 0.1), e(-0.1 * s, 2.15, 0.1)] as const;
      m.tri(f[0], f[1], f[2], NEGRO, 1);
      m.tri(f[2], f[1], f[0], NEGRO, 1);
    }
    // Olivos en hilera, algún ciprés y alguna casa.
    for (const lado of [-1, 1]) {
      const cabe = p.k * lado > 0 ? 0.7 / Math.abs(p.k) : 1e9;
      const q = ruido(i, lado * 31);
      const zona = ruido(Math.floor(i / 40), lado * 17);
      if (zona < 0.55 && i % 2 === 0)
        for (const d of [14, 24, 36]) {
          if (d + 3 > cabe || ruido(i, d * lado) < 0.2) continue;
          const [x, y, z] = sitio(i, lado * (d + q * 1.5), -0.5);
          const g = 1.7 + q * 0.6;
          m.caja(x - 0.18, x + 0.18, y - 0.4, y + 1.1, z - 0.18, z + 0.18, TRONCO);
          m.copa(x, y + 1.9, z, g, 1, g * 0.9, OLIVO[(i + d) % 3]);
        }
      else if (zona > 0.8 && i % 3 === 0 && cabe > 14) {
        const [x, y, z] = sitio(i, lado * 11, -0.5);
        m.copa(x, y + 1.2, z, 0.95, 1.2, 6 + q * 2, CIPRES);
      } else if (q < 0.03 && cabe > 45) {
        const [x, y, z] = sitio(i, lado * 30, -1);
        m.caja(x - 5, x + 5, y, y + 4, z - 4, z + 4, CAL);
        m.cuad([x - 5.5, y + 3.9, z + 4.5], [x + 5.5, y + 3.9, z + 4.5], [x + 5.5, y + 6, z], [x - 5.5, y + 6, z], TEJA);
        m.cuad([x + 5.5, y + 3.9, z - 4.5], [x - 5.5, y + 3.9, z - 4.5], [x - 5.5, y + 6, z], [x + 5.5, y + 6, z], TEJA);
        for (const k of [-1, 1]) m.tri([x + 5 * k, y + 4, z + 4 * k], [x + 5 * k, y + 4, z - 4 * k], [x + 5 * k, y + 5.9, z], CAL);
      }
    }
  }
  return { malla: m, origen };
}

/** El autobús de línea, mirando hacia −z, con el suelo en y = 0. Los pilotos van aparte: se encienden. */
export function autobus(): { chasis: Malla; caja: Malla; pilotos: Malla; sombra: Malla } {
  const ROJO = hex('#c22f35');
  const CREMA = hex('#f6e8c9');
  const CRISTAL = hex('#33485a');
  const GOMA = hex('#2b2929');
  const CROMO = hex('#d5d3cc');
  const [w, atras, delante] = [1.25, 5, -5];

  const chasis = new Malla(1200);
  for (const z of [-3.1, 3])
    for (const l of [-1, 1]) {
      const [x0, x1] = [l * (w - 0.36), l * (w + 0.03)];
      for (let i = 0; i < 12; i++) {
        const [a, b] = [(i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2];
        const p = (x: number, t: number): V => [x, 0.5 + Math.sin(t) * 0.5, z + Math.cos(t) * 0.5];
        if (l > 0) chasis.cuad(p(x0, a), p(x1, a), p(x1, b), p(x0, b), GOMA);
        else chasis.cuad(p(x1, a), p(x0, a), p(x0, b), p(x1, b), GOMA);
        chasis.tri([x1, 0.5, z], p(x1, l > 0 ? b : a), p(x1, l > 0 ? a : b), i % 2 ? CROMO : GOMA, 0.9);
      }
    }

  const caja = new Malla(1500);
  // Perfil por capas: alto y medio ancho de cada una, con el techo redondeado.
  const perfil: [number, number, Color][] = [[0.42, w - 0.04, ROJO], [1.35, w, CREMA], [1.5, w, CRISTAL], [2.35, w - 0.05, CREMA], [2.7, w - 0.16, CREMA], [2.95, w - 0.5, CREMA], [3.02, 0, CREMA]];
  for (let i = 0; i < perfil.length - 1; i++) {
    const [y0, a, c] = perfil[i];
    const [y1, b] = perfil[i + 1];
    caja.cuad([a, y0, atras], [a, y0, delante], [b, y1, delante], [b, y1, atras], c);
    caja.cuad([-a, y0, delante], [-a, y0, atras], [-b, y1, atras], [-b, y1, delante], c);
    caja.cuad([-a, y0, atras], [a, y0, atras], [b, y1, atras], [-b, y1, atras], c === CRISTAL ? CREMA : c);
    caja.cuad([a, y0, delante], [-a, y0, delante], [-b, y1, delante], [b, y1, delante], c);
  }
  // Montantes de las ventanillas.
  for (let z = -4.4; z <= 4.6; z += 1.5)
    for (const l of [-1, 1]) caja.caja(l * w - 0.02, l * w + 0.02, 1.5, 2.36, z - 0.07, z + 0.07, CREMA);
  // Por detrás, que es lo que se ve siempre: luneta partida, matrícula, parachoques y escalerilla.
  const z = atras + 0.02;
  for (const [x0, x1] of [[-0.95, -0.05], [0.05, 0.95]]) caja.cuad([x0, 1.6, z], [x1, 1.6, z], [x1 - 0.03, 2.3, z], [x0 + 0.03, 2.3, z], CRISTAL, 1.1);
  caja.cuad([-0.36, 0.72, z], [0.36, 0.72, z], [0.36, 0.95, z], [-0.36, 0.95, z], POSTE, 1);
  caja.cuad([-0.28, 0.79, z + 0.01], [0.28, 0.79, z + 0.01], [0.28, 0.88, z + 0.01], [-0.28, 0.88, z + 0.01], NEGRO, 1);
  caja.caja(-w, w, 0.4, 0.56, atras, atras + 0.14, CROMO);
  for (const x of [0.72, 1.02]) caja.caja(x - 0.03, x + 0.03, 1, 3.1, atras + 0.04, atras + 0.1, CROMO);
  for (let y = 1.15; y < 3; y += 0.3) caja.caja(0.72, 1.02, y, y + 0.05, atras + 0.05, atras + 0.09, CROMO);
  // Baca con las maletas.
  caja.caja(-0.95, 0.95, 3, 3.08, -2.6, 4.4, CROMO);
  const maletas: [number, number, number, number, number, string][] = [[-0.85, -0.05, 3.2, 4.2, 0.62, '#8a5a34'], [0.05, 0.85, 3, 4.1, 0.45, '#2f6f73'], [-0.8, 0.1, 1.7, 2.9, 0.42, '#d99a3a'], [0.2, 0.85, 1.6, 2.6, 0.7, '#7c3b4b'], [-0.7, 0.6, 0, 1.3, 0.5, '#a9764a'], [-0.6, 0.7, -2, -0.6, 0.55, '#4b6a8a']];
  for (const [x0, x1, z0, z1, alto, c] of maletas) caja.caja(x0, x1, 3.08, 3.08 + alto, z0, z1, hex(c));

  const pilotos = new Malla(60);
  for (const l of [-1, 1]) {
    const [x0, x1] = l > 0 ? [0.72, 1.12] : [-1.12, -0.72];
    pilotos.cuad([x0, 0.72, z], [x1, 0.72, z], [x1, 1.02, z], [x0, 1.02, z], [255, 255, 255], 1);
  }

  const sombra = new Malla(6);
  sombra.cuad([-1.75, 0.03, 5.3], [1.35, 0.03, 5.3], [1.35, 0.03, -5.2], [-1.75, 0.03, -5.2], [30, 26, 34], 1);
  return { chasis, caja, pilotos, sombra };
}

/** Cielo y sierra, alrededor de la cámara (radio 1: siempre queda detrás de todo). */
export function cielo(alto: Color, bajo: Color): Malla {
  const m = new Malla(1500);
  const N = 48;
  const p = (i: number, y: number, r = 1): V => [Math.sin((i / N) * Math.PI * 2) * r, y * r, -Math.cos((i / N) * Math.PI * 2) * r];
  const medio = bajo.map((x, j) => (x + alto[j]) / 2) as unknown as Color;
  const banda = (y0: number, y1: number, c0: Color, c1: Color) => {
    for (let i = 0; i < N; i++) m.degradado(p(i, y0), p(i + 1, y0), p(i + 1, y1), p(i, y1), c0, c1);
  };
  banda(-0.7, 0, CUNETA[0], bajo);
  banda(0, 0.2, bajo, medio);
  banda(0.2, 0.8, medio, alto);
  // Dos sierras, cada una un poco más cerca para que no se peleen por el mismo sitio.
  for (const [k, base, amp, c] of [[1, 0.05, 0.05, hex('#b9c0d2')], [2, 0.022, 0.035, hex('#a3a9b4')]] as [number, number, number, Color][]) {
    const r = 1 - k * 0.06;
    const y = (i: number) => base + amp * ruido(i % N, k * 13);
    for (let i = 0; i < N; i++) m.cuad(p(i, -0.03, r), p(i + 1, -0.03, r), p(i + 1, y(i + 1), r), p(i, y(i), r), c, 1);
  }
  return m;
}
