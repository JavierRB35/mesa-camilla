/**
 * El mundo hecho triángulos, por cuadros de 400 metros: terreno, lo que crece encima y los edificios, que van
 * con textura para que tengan ventanas sin gastar vértices.
 */
import { type Color, FACHADAS, hex, LUZ, Malla, mezcla, NIEVE, PINO, RAYA, TEJA, type V } from '../autobus/formas';
import { campanario, casita, palmera, torre } from '../autobus/piezas';
import { CIUDAD, LLANO, PISTA } from './ciudades';
import { type Mundo, SUELO_PISTA } from './mundo';
import { casual } from './ruido';

export const CUADRO = 400;
/** Columnas a cada lado; las de fuera van con menos detalle. */
export const COLUMNAS = 5;
const DE_CERCA = 2;

/** Hacia donde da el sol, como en el autobús. */
const SOL: V = [-0.5, 0.78, 0.38].map((v) => v / Math.hypot(0.5, 0.78, 0.38)) as unknown as V;
const luzDe = (nx: number, ny: number, nz: number): number => 0.6 + 0.5 * Math.max(0, nx * SOL[0] + ny * SOL[1] + nz * SOL[2]);

/** Listo para la gráfica: hasta `corte`, los índices de cerca; de ahí al final, los de lejos. */
export interface Hecho {
  v: Uint8Array;
  i: Uint16Array;
  corte: number;
}

/** Terreno del cuadro: `i` a lo ancho y `j` a lo largo. Coordenadas desde su esquina. Null si es todo agua. */
export function terreno(w: Mundo, i: number, j: number): Hecho | null {
  const lejos = i < -DE_CERCA || i >= DE_CERCA;
  const n = 10;
  const p = CUADRO / n;
  const [x0, s0] = [i * CUADRO, j * CUADRO];
  const h = new Float32Array((n + 1) * (n + 1));
  let max = -99;
  for (let b = 0; b <= n; b += lejos ? 2 : 1)
    for (let a = 0; a <= n; a += lejos ? 2 : 1) {
      const y = w.alto(x0 + a * p, s0 + b * p);
      h[b * (n + 1) + a] = Math.max(-9, y);
      max = Math.max(max, y);
    }
  if (max < -0.4) return null;
  const f = new Float32Array(3000);
  const u = new Uint8Array(f.buffer);
  const ind = new Uint16Array(1200);
  let [nv, ni] = [0, 0];
  const pon = (x: number, y: number, z: number, c: Color, l: number) => {
    f[nv * 4] = x;
    f[nv * 4 + 1] = y;
    f[nv * 4 + 2] = z;
    for (let k = 0; k < 3; k++) u[nv * 16 + 12 + k] = Math.min(255, c[k] * l);
    u[nv * 16 + 15] = 255;
    nv++;
  };
  const cara = () => {
    ind.set([nv, nv + 1, nv + 2, nv, nv + 2, nv + 3], ni);
    ni += 6;
  };
  /** Con cuadros de `e` muestras de lado. */
  const capa = (e: number) => {
    const g = p * e;
    const en = (a: number, b: number) => h[b * (n + 1) + a];
    for (let b = 0; b < n; b += e)
      for (let a = 0; a < n; a += e) {
        const [y00, y10, y11, y01] = [en(a, b), en(a + e, b), en(a + e, b + e), en(a, b + e)];
        if (Math.max(y00, y10, y11, y01) < -2) continue;
        const dx = (y10 + y11 - y00 - y01) / 2;
        const ds = (y01 + y11 - y00 - y10) / 2;
        const m = Math.hypot(dx, ds, g);
        const c = w.color(x0 + (a + 0.5 * e) * p, s0 + (b + 0.5 * e) * p, (y00 + y10 + y11 + y01) / 4, Math.hypot(dx, ds) / g);
        const l = luzDe(-dx / m, g / m, ds / m);
        cara();
        pon(a * p, y00, -b * p, c, l);
        pon((a + e) * p, y10, -b * p, c, l);
        pon((a + e) * p, y11, -(b + e) * p, c, l);
        pon(a * p, y01, -(b + e) * p, c, l);
      }
    // Las faldas tapan las rendijas entre cuadros finos y gruesos. La de atrás no se ve nunca.
    for (let a = 0; a < n; a += e)
      for (const [a0, b0, a1, b1] of e > 1 ? [[a, 0, a + e, 0]] : [[a, 0, a + e, 0], [0, a + e, 0, a], [n, a, n, a + e]]) {
        const [y0, y1] = [en(a0, b0), en(a1, b1)];
        if (y0 < 0 && y1 < 0) continue;
        const c = w.color(x0 + ((a0 + a1) / 2) * p, s0 + ((b0 + b1) / 2) * p, y0, 0);
        cara();
        pon(a0 * p, y0 - 22, -b0 * p, c, 0.8);
        pon(a1 * p, y1 - 22, -b1 * p, c, 0.8);
        pon(a1 * p, y1, -b1 * p, c, 0.8);
        pon(a0 * p, y0, -b0 * p, c, 0.8);
      }
  };
  if (!lejos) capa(1);
  const corte = ni;
  capa(2);
  return { v: u.slice(0, nv * 16), i: ind.slice(0, ni), corte };
}

/** Un pino, un árbol redondo o un cerezo en flor: pocos triángulos, que son muchos. */
function arbol(m: Malla, x: number, y: number, z: number, g: number, c: Color, copa: boolean): void {
  if (!copa) return torre(m, x, z, 5 * g, 0, y + 1.5 * g, y + 17 * g, c, 4, casual(x | 0, z | 0) * 1.5);
  torre(m, x, z, 3.6 * g, 6 * g, y + 1 * g, y + 6 * g, c, 5);
  torre(m, x, z, 6 * g, 0, y + 6 * g, y + 12.5 * g, c, 5);
}
const con = (m: Malla, x: number, y: number, z: number, g: number, pinta: () => void) => {
  m.marco = (p) => [x + p[0] * g, y + p[1] * g, z + p[2] * g];
  pinta();
  m.marco = null;
};

const VERDES = [hex('#5c8f49'), hex('#6b9c52'), hex('#4f8344')];
const CEREZOS = [hex('#f3b6c8'), hex('#f7c9d6'), hex('#ec9fb8')];

/** Lo que hay encima del terreno: árboles, pueblos, icebergs, palmeras. Null si nada. */
export function encima(w: Mundo, i: number, j: number, noche: boolean): Malla | null {
  if (i < -DE_CERCA || i >= DE_CERCA) return null;
  const m = new Malla(2000);
  const [x0, s0] = [i * CUADRO, j * CUADRO];
  for (let k = 0; k < 40; k++) {
    const [q, q2, q3] = [casual(k, i * 31 + j, 41), casual(k, i * 31 + j, 42), casual(k, i * 31 + j, 43)];
    const [dx, ds] = [q * CUADRO, q2 * CUADRO];
    const [x, s] = [x0 + dx, s0 + ds];
    const y = w.alto(x, s);
    const { k: kc, t } = w.cerca(s);
    const c = w.ciudades[kc];
    if (Math.abs(x) < LLANO.x + 14 && Math.abs(t) < LLANO.t + 30) continue;
    if (w.sitios.some((o) => Math.hypot(o.x - x, o.s - s) < Math.max(o.r, 40) * (o.g ?? 1) + 14)) continue;
    if (Math.abs(t) < CIUDAD - 160) {
      if (y < 2 || !(c.parque(x, t) || y > 22)) continue;
      if (c.arbol === 'palmera') con(m, dx, y, -ds, 2.6, () => palmera(m, 0, 0, 0, 5 + q3 * 2, k, 5));
      else arbol(m, dx, y, -ds, 0.85 + q3 * 0.5, c.arbol === 'cerezo' ? CEREZOS[k % 3] : c.arbol === 'pino' ? PINO : VERDES[k % 3], true);
      continue;
    }
    const [a, b, f] = w.paisaje(s);
    const p = q3 < f ? b : a;
    if (p === 'hielo') {
      // Icebergs: pocos y grandes.
      if (k > 5 || Math.abs(x - w.ruta(s).x) < 60 || Math.abs(t) < CIUDAD + 350) continue;
      const g = 14 + q3 * 34;
      torre(m, dx, -ds, g * 1.2, g * 0.7, -4, g * 0.6, hex('#dcebf5'), 6, q * 3);
      torre(m, dx + g * 0.2, -ds, g * 0.7, g * 0.12, g * 0.6, g * (1.1 + q), NIEVE, 5, q2 * 3);
      continue;
    }
    if (y < 3) continue;
    if (p === 'desierto') {
      if (k > 12 || y > 40) continue;
      con(m, dx, y - 0.5, -ds, 2.4, () => palmera(m, 0, 0, 0, 4.5 + q3 * 2, k, 5));
    } else if (p === 'islas' || p === 'mar') {
      if (y < 5 && p === 'islas') con(m, dx, y, -ds, 2.6, () => palmera(m, 0, 0, 0, 5 + q3 * 2, k, 5));
      else arbol(m, dx, y, -ds, 0.9 + q3 * 0.6, VERDES[k % 3], true);
    } else if (p === 'alpes') {
      if (y < 125) arbol(m, dx, y, -ds, 0.8 + q3 * 0.7, k % 3 ? PINO : hex('#4a7560'), false);
    } else if (p === 'selva') arbol(m, dx, y - 1, -ds, 1.2 + q3 * 0.9, [hex('#3f7f3e'), hex('#549a48'), hex('#356e38')][k % 3], true);
    else if (k < 20) arbol(m, dx, y, -ds, 0.7 + q3 * 0.4, VERDES[k % 3], k % 4 > 0);
  }
  pueblo(m, w, i, j, noche);
  return m.n ? m : null;
}

/** Un pueblo con su iglesia, en el campo y en los valles. */
function pueblo(m: Malla, w: Mundo, i: number, j: number, noche: boolean): void {
  if (casual(i, j, 61) > 0.34) return;
  const [cx, cs] = [130 + casual(i, j, 62) * 140, 130 + casual(i, j, 63) * 140];
  const [x0, s0] = [i * CUADRO, j * CUADRO];
  const { t } = w.cerca(s0 + cs);
  if (Math.abs(t) < CIUDAD + 60) return;
  const [a, b, f] = w.paisaje(s0 + cs);
  const p = f > 0.5 ? b : a;
  if (p === 'hielo') return;
  const pared = p === 'desierto' ? hex('#d9b987') : p === 'selva' ? hex('#b98a5a') : FACHADAS[0];
  const teja = p === 'desierto' ? hex('#cdb083') : p === 'selva' ? hex('#a8894f') : p === 'alpes' ? hex('#7a5a48') : TEJA;
  const y = w.alto(x0 + cx, s0 + cs);
  if (y < 4 || y > 100) return;
  if (p === 'campo' || p === 'alpes' || p === 'mar') con(m, cx, y - 1, -cs, 1.5, () => campanario(m, 0, 0, 2.6, 21, pared, teja, p === 'alpes' ? 12 : 5));
  for (let k = 0; k < 13; k++) {
    const g = k * 2.4;
    const r = 22 + k * 5.2;
    const [x, s] = [cx + Math.cos(g) * r, cs + Math.sin(g) * r];
    const h = w.alto(x0 + x, s0 + s);
    if (h < 3) continue;
    con(m, x, h - 0.5, -s, 1.6, () => casita(m, 0, 0, 0, 4 + (k % 3), 3.4 + (k % 2), 4.4, k % 4 ? pared : FACHADAS[2 + (k % 4)], teja));
    if (noche) m.cuad([x - 2, h + 3, -s + 7.6], [x + 2, h + 3, -s + 7.6], [x + 2, h + 6, -s + 7.6], [x - 2, h + 6, -s + 7.6], LUZ, 1.6);
  }
}

// ---------- Edificios con ventanas ----------
/** Posición, color y sitio en la textura: 24 bytes por vértice. */
export const BYTES_CASA = 24;
export class Casas {
  n = 0;
  ni = 0;
  private f = new Float32Array(6 * 512);
  private u = new Uint8Array(this.f.buffer);
  private i = new Uint16Array(1024);

  private v(x: number, y: number, z: number, c: Color, l: number, tu: number, tv: number): void {
    if ((this.n + 1) * 6 > this.f.length) {
      const g = new Float32Array(this.f.length * 2);
      g.set(this.f);
      this.f = g;
      this.u = new Uint8Array(g.buffer);
    }
    this.f.set([x, y, z], this.n * 6);
    for (let k = 0; k < 3; k++) this.u[this.n * BYTES_CASA + 12 + k] = Math.min(255, c[k] * l);
    this.u[this.n * BYTES_CASA + 15] = 255;
    this.f[this.n * 6 + 4] = tu;
    this.f[this.n * 6 + 5] = tv;
    this.n++;
  }
  /** `t`: lo que mide en ventanas, a lo ancho y a lo alto; [0, 0], pared lisa. */
  cuad(p: V, q: V, r: V, s: V, c: Color, l: number, tu = 0, tv = 0, du = 0, dv = 0): void {
    if (this.ni + 6 > this.i.length) {
      const g = new Uint16Array(this.i.length * 2);
      g.set(this.i);
      this.i = g;
    }
    this.i.set([this.n, this.n + 1, this.n + 2, this.n, this.n + 2, this.n + 3], this.ni);
    this.ni += 6;
    this.v(...p, c, l, du, dv);
    this.v(...q, c, l, du + tu, dv);
    this.v(...r, c, l, du + tu, dv + tv);
    this.v(...s, c, l, du, dv + tv);
  }
  /** Edificio de `x0..x1`, `z0..z1`. `lados`: 1 o −1, solo la pared de ese lado; 0, las dos. */
  bloque(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color, techo: Color, agua: number, q: number, lados = 0): void {
    const [a, b, h] = [Math.max(1, Math.round((x1 - x0) / 6)) / 4, Math.max(1, Math.round((z1 - z0) / 6)) / 4, Math.max(1, Math.round((y1 - Math.max(0, y0)) / 5.4)) / 4];
    const [du, dv] = [Math.floor(q * 4) / 4, Math.floor(q * 16) / 4];
    this.cuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c, luzDe(0, 0, 1), a, h, du, dv);
    if (lados >= 0) this.cuad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c, luzDe(1, 0, 0), b, h, du, dv);
    if (lados <= 0) this.cuad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c, luzDe(-1, 0, 0), b, h, du, dv);
    if (!agua) return this.cuad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], techo, 1.02);
    // A cuatro aguas, con la cumbrera a lo largo.
    const [mx, y] = [(x0 + x1) / 2, y1 + agua];
    const e = Math.min((z1 - z0) / 2, agua * 1.1);
    const [w, o] = [(x1 - x0) * 0.13, 0.8];
    this.cuad([x0 - o, y1, z1 + o], [x1 + o, y1, z1 + o], [mx + w, y, z1 - e], [mx - w, y, z1 - e], techo, 0.92);
    this.cuad([x1 + o, y1, z1 + o], [x1 + o, y1, z0 - o], [mx + w, y, z0 + e], [mx + w, y, z1 - e], techo, 0.84);
    this.cuad([x0 - o, y1, z0 - o], [x0 - o, y1, z1 + o], [mx - w, y, z1 - e], [mx - w, y, z0 + e], techo, 1.1);
    this.cuad([mx - w, y, z1 - e], [mx + w, y, z1 - e], [mx + w, y, z0 + e], [mx - w, y, z0 + e], techo, 1.08);
  }
  datos(corte: number): Hecho {
    return { v: this.u.slice(0, this.n * BYTES_CASA), i: this.i.slice(0, this.ni), corte };
  }
}

/** Las manzanas de la ciudad que caen en el cuadro. Null si no hay. */
export function manzanas(w: Mundo, i: number, j: number): Hecho | null {
  const [x0, s0] = [i * CUADRO, j * CUADRO];
  const { k, t: tc } = w.cerca(s0 + CUADRO / 2);
  if (Math.abs(tc) > CIUDAD + CUADRO / 2) return null;
  const c = w.ciudades[k];
  const m = new Casas();
  const lejos = i < -DE_CERCA || i >= DE_CERCA;
  const L = 95;
  /** Lo que se verá de lejos. */
  const bultos: Parameters<Casas['bloque']>[] = [];
  const t0 = s0 - k * 5800;
  for (let bj = Math.floor(t0 / L); bj * L < t0 + CUADRO; bj++)
    for (let bi = Math.floor(x0 / L); bi * L < x0 + CUADRO; bi++) {
      const [x, t] = [(bi + 0.5) * L, (bj + 0.5) * L];
      // Cada manzana, de un solo cuadro: el que tiene su centro.
      if (x < x0 || x >= x0 + CUADRO || t < t0 || t >= t0 + CUADRO || Math.abs(t) > CIUDAD - 230) continue;
      if ((Math.abs(x) < LLANO.x + 55 && Math.abs(t) < LLANO.t + 60) || c.parque(x, t)) continue;
      const s = k * 5800 + t;
      let y = 1e3;
      let alta = -1e3;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) {
        const h = w.alto(x + a * 40, s + b * 40);
        y = Math.min(y, h);
        alta = Math.max(alta, h);
      }
      if (y < 2.4 || alta - y > 26 || y > 90) continue;
      if (w.sitios.some((o) => Math.abs(o.x - x) < hueco(o.r, o.g) && Math.abs(o.s - s) < hueco(o.r, o.g))) continue;
      const alto = w.edificio(k, bi, bj);
      if (!alto) continue;
      const q = casual(bi, bj, 23);
      const cx = x - x0;
      const cz = -(t - t0);
      const color = (n: number) => c.muros[Math.floor(casual(bi * 3 + n, bj, 29) * c.muros.length)];
      const techo = (n: number) => c.tejados[Math.floor(casual(bi, bj * 3 + n, 37) * c.tejados.length)];
      const a = 38;
      bultos.push(alto > c.torres ? [cx - 21, cx + 21, y - 6, y + alto * 0.9, cz - 21, cz + 21, color(2), techo(2), 0, q, Math.sign(-x)] : [cx - a, cx + a, y - 6, y + alto, cz - a, cz + a, color(1), techo(1), 0, q, Math.sign(-x)]);
      if (lejos) continue;
      if (alto > c.torres) {
        // Una torre en su plaza, a veces con otro cuerpo encima.
        const r = 17 + q * 9;
        m.bloque(cx - a, cx + a, y - 6, y + 12 + q * 10, cz - a, cz + a, color(1), techo(1), 0, q);
        m.bloque(cx - r, cx + r, y, y + alto * 0.72, cz - r, cz + r, color(2), techo(2), 0, casual(bi, bj, 71));
        m.bloque(cx - r * 0.7, cx + r * 0.7, y + alto * 0.7, y + alto, cz - r * 0.7, cz + r * 0.7, color(2), techo(2), 0, q);
        continue;
      }
      // Cuatro casas por manzana, cada una de su altura, con el patio en medio.
      const p = 6 + q * 9;
      let n = 0;
      for (const [ax, bx, az, bz] of [[-a, -p, -a, a * q * 0.5], [-a, -p, a * q * 0.5 + 1, a], [p, a, -a, -a * q * 0.4 - 1], [p, a, -a * q * 0.4, a]] as const) {
        const h = alto * (0.78 + casual(bi * 5 + ++n, bj, 47) * 0.42);
        m.bloque(cx + ax, cx + bx, y - 6, y + h, cz + az, cz + bz, color(n), techo(n), c.tejado === 'agua' ? 6 + q * 3 : 0, casual(bi, bj * 5 + n, 53));
      }
    }
  if (!bultos.length) return null;
  const corte = m.ni;
  for (const b of bultos) m.bloque(...b);
  return m.datos(corte);
}
const hueco = (r: number, g = 1) => Math.max(r, 34) * g + 40;

/** La pista, con su torre y su terminal, y aparte sus luces, que brillan a cualquier hora. Origen en su centro. */
export function aeropuerto(noche: boolean): { pista: Malla; luces: Malla } {
  const m = new Malla(4000);
  const luces = new Malla(2000);
  const y = SUELO_PISTA;
  const [L, A] = [PISTA.largo, PISTA.ancho];
  const pinta = (x0: number, x1: number, z0: number, z1: number, c: Color, dy = 0) => m.cuad([x0, y + dy, z1], [x1, y + dy, z1], [x1, y + dy, z0], [x0, y + dy, z0], c, 1);
  const PISO = noche ? hex('#77767c') : hex('#636268');
  for (let k = 0; k < 18; k++) pinta(-A, A, -L + k * 50, -L + (k + 1) * 50, k % 2 ? PISO : mezcla(PISO, hex('#77767c'), 0.35));
  pinta(-A - 3, -A, -L, L, hex('#8d8c90'));
  pinta(A, A + 3, -L, L, hex('#8d8c90'));
  // Calle de rodaje y plataforma, a la izquierda.
  pinta(-110, -96, -L, L, hex('#7d7c82'));
  for (const z of [-L + 20, 0, L - 20]) pinta(-97, -A - 2, z - 9, z + 9, hex('#7d7c82'));
  pinta(-160, -110, -130, 130, hex('#a5a29c'));
  // Rayas: cebra de cada umbral, eje, puntos de toque y bordes.
  for (const l of [-1, 1]) {
    for (let k = 0; k < 6; k++) for (const s of [-1, 1]) pinta(s * (4 + k * 3) - 0.9, s * (4 + k * 3) + 0.9, Math.min(l * (L - 8), l * (L - 46)), Math.max(l * (L - 8), l * (L - 46)), RAYA, 0.12);
    for (const s of [-1, 1]) pinta(s * 11 - 3, s * 11 + 3, Math.min(l * (L - 130), l * (L - 176)), Math.max(l * (L - 130), l * (L - 176)), RAYA, 0.12);
    pinta(l * (A - 1.6) - 0.5, l * (A - 1.6) + 0.5, -L, L, RAYA, 0.12);
  }
  for (let z = -L + 70; z < L - 70; z += 32) pinta(-0.7, 0.7, z, z + 18, RAYA, 0.12);
  const luz = (x: number, z: number, c: Color, g = 1) => {
    luces.caja(x - 0.7 * g, x + 0.7 * g, y, y + 1.3 * g, z - 0.7 * g, z + 0.7 * g, c);
  };
  for (let z = -L; z <= L; z += 50) for (const l of [-1, 1]) luz(l * (A + 4.5), z, noche ? [255, 255, 190] : hex('#fff6c8'));
  // Umbral verde, y las luces que llevan hasta él.
  for (let x = -A; x <= A; x += 6) luz(x, L + 3, [90, 255, 140], 1.1);
  for (let x = -A; x <= A; x += 6) luz(x, -L - 3, [255, 80, 70], 1.1);
  for (let k = 1; k <= 4; k++) for (let x = -k * 1.5; x <= k * 1.5; x += 3) luz(x, L + 8 + k * 26, [255, 255, 235], 1.1);
  // Terminal con su torre de control.
  m.caja(-215, -165, y - 2, y + 13, -110, 110, hex('#e9e4d8'));
  m.caja(-218, -162, y + 13, y + 15.5, -114, 114, hex('#c22f35'));
  for (let z = -104; z < 104; z += 13) m.cuad([-164.8, y + 3, z + 10], [-164.8, y + 3, z], [-164.8, y + 11, z], [-164.8, y + 11, z + 10], noche ? LUZ : hex('#5d7f95'), noche ? 1.5 : 1);
  for (let x = -212; x < -168; x += 11) m.cuad([x, y + 3, 110.2], [x + 8, y + 3, 110.2], [x + 8, y + 11, 110.2], [x, y + 11, 110.2], noche ? LUZ : hex('#5d7f95'), noche ? 1.5 : 1);
  torre(m, -190, -140, 6, 4.6, y, y + 44, hex('#f1ece0'), 8);
  torre(m, -190, -140, 6, 10, y + 44, y + 48, hex('#c22f35'), 8);
  torre(m, -190, -140, 9.4, 10.6, y + 48, y + 55, noche ? LUZ : hex('#6f9ab0'), 8);
  torre(m, -190, -140, 11.4, 3, y + 55, y + 59, hex('#f1ece0'), 8);
  // Aviones aparcados.
  for (const [z, c] of [[-80, '#3f8fc4'], [-20, '#e0b13d'], [52, '#4fa15a']] as const) {
    torre(m, -138, z, 0.1, 0.1, 0, 0.1, RAYA, 3);
    m.caja(-154, -122, y + 2, y + 6, z - 2.2, z + 2.2, hex('#f4f1e8'));
    m.caja(-144, -137, y + 3, y + 3.8, z - 15, z + 15, hex('#dcd8cc'));
    m.caja(-156, -150, y + 5, y + 12, z - 0.5, z + 0.5, hex(c));
  }
  return { pista: m, luces };
}

/** Fachada de cuatro por cuatro ventanas. El color es el de la pared; con transparencia 0, luz encendida. */
export function fachada(cristal: boolean): Uint8Array {
  const N = 64;
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const [cx, cy] = [x >> 4, y >> 4];
      const [u, v] = [x & 15, y & 15];
      const q = casual(cx, cy, 3);
      const dentro = cristal ? u > 1 && v > 2 : u > 4 && u < 12 && v > 3 && v < 13;
      const marco = !cristal && u > 2 && u < 14 && v > 1 && v < 15;
      const tono = dentro ? (cristal ? 118 + q * 50 + v * 3 : 92 + q * 34) : marco ? 238 : 255;
      const azul = dentro ? 26 : 0;
      d.set([Math.min(255, tono - azul * 0.6), Math.min(255, tono), Math.min(255, tono + azul), dentro && q > 0.42 ? 0 : 255], (y * N + x) * 4);
    }
  return d;
}
