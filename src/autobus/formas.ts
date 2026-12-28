/** Triángulos de colores planos con la luz ya puesta, y los colores de todo. */
export type Color = readonly [number, number, number];
export type V = readonly [number, number, number];

export const hex = (h: string): Color => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/** Sol alto, por la izquierda y desde detrás. */
const SOL = (() => {
  const v = [-0.5, 0.78, 0.38];
  const n = Math.hypot(...v);
  return v.map((x) => x / n);
})();

/** Bytes por vértice: tres flotantes de posición y cuatro bytes de color. */
export const BYTES = 16;

/** Menos de esto, en metros cuadrados, de lejos no llega a verse. */
const DETALLE = 0.34;

export interface Compacta {
  v: Uint32Array;
  i: Uint16Array;
  lejos: number;
}
/** Desde dónde se mira: el sitio y hacia dónde va la carretera. */
export interface Ojo {
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
}

/** Triángulos sueltos, listos para la gráfica. */
export class Malla {
  n = 0;
  /** Si lo hay, lo que se pinta va en su sitio: x a la derecha, y arriba, z hacia atrás. */
  marco: ((p: V) => V) | null = null;
  private f: Float32Array;
  private b: Uint8Array;

  constructor(cap = 4096) {
    this.f = new Float32Array(cap * 4);
    this.b = new Uint8Array(this.f.buffer);
  }

  datos(): Uint8Array {
    return this.b.subarray(0, this.n * BYTES);
  }

  /**
   * Lo mismo, sin repetir vértices: las esquinas que comparten los dos triángulos de un cuadro van una
   * sola vez. Primero lo grande y al final los detalles; `lejos`, los índices que bastan de lejos.
   */
  compacta(): Compacta {
    const u = new Uint32Array(this.f.buffer, 0, this.n * 4);
    const igual = (a: number, b: number) => u[a * 4] === u[b * 4] && u[a * 4 + 1] === u[b * 4 + 1] && u[a * 4 + 2] === u[b * 4 + 2] && u[a * 4 + 3] === u[b * 4 + 3];
    const v = new Uint32Array(this.n * 4);
    const i = new Uint16Array(this.n);
    let [nv, ni, lejos] = [0, 0, 0];
    for (const grandes of [true, false]) {
      for (let k = 0; k < this.n; k += 3) {
        const cuadro = k + 3 < this.n && igual(k, k + 3) && igual(k + 2, k + 4);
        const lado = (a: number, b: number) => Math.hypot(this.f[b * 4] - this.f[a * 4], this.f[b * 4 + 1] - this.f[a * 4 + 1], this.f[b * 4 + 2] - this.f[a * 4 + 2]);
        const [p, q, r] = [lado(k, k + 1), lado(k + 1, k + 2), lado(k, k + 2)];
        const m = (p + q + r) / 2;
        const area = Math.sqrt(Math.max(0, m * (m - p) * (m - q) * (m - r))) * (cuadro ? 2 : 1);
        if (area >= DETALLE === grandes) {
          v.set(u.subarray(k * 4, k * 4 + 12), nv * 4);
          if (cuadro) v.set(u.subarray(k * 4 + 20, k * 4 + 24), nv * 4 + 12);
          i.set(cuadro ? [nv, nv + 1, nv + 2, nv, nv + 2, nv + 3] : [nv, nv + 1, nv + 2], ni);
          nv += cuadro ? 4 : 3;
          ni += cuadro ? 6 : 3;
        }
        if (cuadro) k += 3;
      }
      if (grandes) lejos = ni;
    }
    return { v: v.subarray(0, nv * 4), i: i.subarray(0, ni), lejos };
  }

  /** Quita, desde el vértice `n0`, los triángulos que dan la espalda a todos los ojos que los tienen delante. */
  poda(n0: number, ojos: readonly Ojo[]): void {
    const { f } = this;
    let sale = n0;
    for (let k = n0; k < this.n; k += 3) {
      const a = k * 4;
      const [x, y, z] = [f[a], f[a + 1], f[a + 2]];
      const [ux, uy, uz, wx, wy, wz] = [f[a + 4] - x, f[a + 5] - y, f[a + 6] - z, f[a + 8] - x, f[a + 9] - y, f[a + 10] - z];
      const [nx, ny, nz] = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
      const [mx, mz] = [x + (ux + wx) / 3, z + (uz + wz) / 3];
      let seVe = false;
      for (let j = 0; j < ojos.length && !seVe; j++) {
        const o = ojos[j];
        seVe = nx * (o.x - x) + ny * (o.y - y) + nz * (o.z - z) > 0 && (mx - o.x) * o.dx + (mz - o.z) * o.dz > -2;
      }
      if (!seVe) continue;
      if (sale !== k) f.copyWithin(sale * 4, a, a + 12);
      sale += 3;
    }
    this.n = sale;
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
    if (this.marco) [p, q, r] = [this.marco(p), this.marco(q), this.marco(r)];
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

  /** Añade otra malla, con su origen en `en`. */
  junta(o: Malla, en: V): void {
    const f = new Float32Array((this.n + o.n) * 4);
    f.set(this.f.subarray(0, this.n * 4));
    f.set(o.f.subarray(0, o.n * 4), this.n * 4);
    for (let i = this.n; i < this.n + o.n; i++) for (let j = 0; j < 3; j++) f[i * 4 + j] += en[j];
    this.n += o.n;
    this.f = f;
    this.b = new Uint8Array(f.buffer);
  }

  /** Mueve y tiñe lo ya pintado, vértice a vértice. */
  cambia(mueve: (p: V) => V, tine: (p: V, c: Color) => Color): void {
    for (let i = 0; i < this.n; i++) {
      const p: V = [this.f[i * 4], this.f[i * 4 + 1], this.f[i * 4 + 2]];
      const j = i * BYTES + 12;
      this.b.set(tine(p, [this.b[j], this.b[j + 1], this.b[j + 2]]), j);
      this.f.set(mueve(p), i * 4);
    }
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

export const ASFALTO = [hex('#6b6a6e'), hex('#646367')];
export const RAYA = hex('#f4efe2');
export const ARCEN = hex('#b9a27c');
export const CUNETA = [hex('#a9a05a'), hex('#9c9a55')];
/** Campos: trigo, olivar, barbecho rojizo, viña y rastrojo. */
export const CAMPOS = [hex('#dcb75c'), hex('#b3a35c'), hex('#c2794a'), hex('#93a352'), hex('#cda866')];
export const OLIVO = [hex('#7f9063'), hex('#74875a'), hex('#8a9a6c')];
export const CIPRES = hex('#3f6b45');
export const TRONCO = hex('#7a5a40');
export const POSTE = hex('#f5f1e6');
export const NEGRO = hex('#2d2a2b');
export const AZUL = hex('#2a5caa');
export const CAL = hex('#f7f1e3');
export const TEJA = hex('#bf6a45');

export const NIEVE = hex('#e2e8f1');
export const ROCA = [hex('#8b8791'), hex('#7d7a86')];
/** Ventanas encendidas: pasado por la luz de la noche, un amarillo cálido. */
export const LUZ: Color = [255, 226, 96];
export const MAR = [hex('#3f93b8'), hex('#4a9dc0')];
export const ARENA = [hex('#ecd6a0'), hex('#e6ce95')];
export const PALMA = [hex('#4f8f4a'), hex('#5f9f50')];
export const PASTO = [hex('#8fae55'), hex('#86a650')];
export const ACERA = [hex('#cfc7b8'), hex('#c6bdad')];
export const PINO = hex('#3d5f52');
export const PIEDRA = hex('#a79f94');
export const FACHADAS = [CAL, CAL, hex('#f1dcae'), hex('#efc9a8'), hex('#e9e3d4'), hex('#d9b48a')];
export const PUERTAS = [hex('#5c4632'), hex('#3c6a55'), hex('#3a5f8a'), hex('#7b2f35')];
export const FIESTA = [hex('#e2483d'), hex('#f3c33c'), hex('#3f8fc4'), hex('#4fa15a')];

export const mezcla = (a: Color, b: Color, t: number): Color => (t <= 0 ? a : t >= 1 ? b : [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);

/** Coloca lo que se pinte en `o`, mirando hacia `rumbo`. */
export const marcoEn = (o: V, rumbo: number) => {
  const [sn, cs] = [Math.sin(rumbo), Math.cos(rumbo)];
  return (p: V): V => [o[0] + cs * p[0] - sn * p[2], o[1] + p[1], o[2] + sn * p[0] + cs * p[2]];
};

/** Cara que mira a la carretera desde el lado `lado` (la de la derecha mira a la izquierda). */
export function cara(m: Malla, lado: number, d: number, y0: number, y1: number, z0: number, z1: number, c: Color, luz?: number): void {
  const x = lado * d;
  if (lado > 0) m.cuad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], c, luz);
  else m.cuad([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1], c, luz);
}
