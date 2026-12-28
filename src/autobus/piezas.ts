/**
 * Piezas con las que se montan los sitios: torres, tejados, arcos, castillos y molinos. x a la derecha, z
 * hacia quien llega y y hacia arriba, en metros.
 */
import { AZUL, CAL, cara, CIPRES, type Color, hex, Malla, mezcla, NEGRO, PALMA, PIEDRA, POSTE, PUERTAS, ROCA, TEJA, TRONCO, type V } from './formas';

export const ARENISCA = hex('#d3b078');
export const LADRILLO = hex('#b9694a');
export const DORADO = hex('#e3b04b');
export const GRANITO = hex('#b5aea4');
export const PIZARRA = hex('#5c6473');
export const AGUA = hex('#58b6d6');
export const LAVA = hex('#5b4a48');
export const MONTE_BAJO = hex('#a08a5e');

/** Torre de `n` lados, con radio abajo y arriba. */
export function torre(m: Malla, x: number, z: number, r0: number, r1: number, y0: number, y1: number, c: Color, n = 8, giro = Math.PI / n): void {
  const p = (j: number, r: number, y: number): V => [x + Math.cos((j / n) * Math.PI * 2 + giro) * r, y, z - Math.sin((j / n) * Math.PI * 2 + giro) * r];
  for (let j = 0; j < n; j++) {
    m.cuad(p(j, r0, y0), p(j + 1, r0, y0), p(j + 1, r1, y1), p(j, r1, y1), c);
    if (r1 > 0.1) m.tri(p(j, r1, y1), p(j + 1, r1, y1), [x, y1, z], c);
  }
}
/** Tejado a cuatro aguas. */
export function cuatroAguas(m: Malla, x0: number, x1: number, y: number, z0: number, z1: number, alto: number, c: Color): void {
  const [mx, mz, r] = [(x0 + x1) / 2, (z0 + z1) / 2, Math.min(x1 - x0, z1 - z0) / 2];
  const [a, b]: V[] = x1 - x0 > z1 - z0 ? [[x0 + r, y + alto, mz], [x1 - r, y + alto, mz]] : [[mx, y + alto, z1 - r], [mx, y + alto, z0 + r]];
  const [p, q, s, t]: V[] = [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]];
  if (x1 - x0 > z1 - z0) {
    m.cuad(p, q, b, a, c);
    m.cuad(s, t, a, b, c);
    m.tri(q, s, b, c);
    m.tri(t, p, a, c);
  } else {
    m.cuad(q, s, b, a, c);
    m.cuad(t, p, a, b, c);
    m.tri(p, q, a, c);
    m.tri(s, t, b, c);
  }
}
/** Cerro redondeado con la cima llana. */
export function cerro(m: Malla, x: number, z: number, r: number, cima: number, alto: number, c: Color, n = 9): void {
  torre(m, x, z, r, (r + cima) * 0.52, -5, alto * 0.55, c, n);
  torre(m, x, z, (r + cima) * 0.52, cima, alto * 0.55, alto, mezcla(c, ROCA[0], 0.35), n, Math.PI / n + 0.05);
}
/** Muro con almenas, de cara a quien llega y de lado. */
export function almenado(m: Malla, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color): void {
  m.caja(x0, x1, y0, y1, z0, z1, c);
  for (let x = x0; x < x1 - 0.5; x += 1.8) m.caja(x, x + 0.9, y1, y1 + 0.9, z1 - 0.7, z1, c);
  for (const x of [x0, x1 - 0.7]) for (let z = z0; z < z1 - 1; z += 1.8) m.caja(x, x + 0.7, y1, y1 + 0.9, z, z + 0.9, c);
}
export function castillo(m: Malla, x: number, y: number, z: number, g: number, c: Color): void {
  almenado(m, x - 9 * g, x + 9 * g, y - 3, y + 5 * g, z - 6 * g, z + 6 * g, c);
  for (const l of [-1, 1]) almenado(m, x + l * 9 * g - 2.2, x + l * 9 * g + 2.2, y - 3, y + 7.5 * g, z + 4 * g, z + 7.5 * g, mezcla(c, PIEDRA, 0.25));
  almenado(m, x - 3.4 * g, x + 3.4 * g, y, y + 12 * g, z - 4 * g, z + 2 * g, mezcla(c, CAL, 0.15));
}
/** Hueco oscuro mirando a quien llega. */
export const hueco = (m: Malla, x0: number, x1: number, y0: number, y1: number, z: number, c: Color = NEGRO, luz = 1) => m.cuad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], c, luz);
/** Fila de arcos a lo ancho (de `x0` a `x1`), de `y0` a `y1`. */
export function arcos(m: Malla, x0: number, n: number, paso: number, y0: number, y1: number, z: number, fondo: number, pilar: number, c: Color, suelo = -4): void {
  const [z0, z1] = [z - fondo / 2, z + fondo / 2];
  const cinta = y1 - Math.max(0.8, (y1 - y0) * 0.1);
  for (let j = 0; j <= n; j++) m.caja(x0 + j * paso - pilar / 2, x0 + j * paso + pilar / 2, j && j < n ? y0 : Math.min(y0, suelo), cinta, z0, z1, c);
  m.caja(x0 - pilar / 2, x0 + n * paso + pilar / 2, cinta, y1, z0, z1, mezcla(c, CAL, 0.12));
  // La vuelta del arco: tres dovelas a cada lado, por las dos caras y por debajo.
  const r = (paso - pilar) / 2;
  for (let j = 0; j < n; j++) {
    const cx = x0 + (j + 0.5) * paso;
    for (let k = 0; k < 6; k++) {
      const e = (q: number): readonly [number, number] => [cx - Math.cos((q / 6) * Math.PI) * r, cinta - r + Math.sin((q / 6) * Math.PI) * r];
      const [[ax, ay], [bx, by]] = [e(k), e(k + 1)];
      m.cuad([ax, ay, z1], [bx, by, z1], [bx, cinta, z1], [ax, cinta, z1], c);
      m.cuad([bx, by, z0], [ax, ay, z0], [ax, cinta, z0], [bx, cinta, z0], c);
      m.cuad([ax, ay, z0], [bx, by, z0], [bx, by, z1], [ax, ay, z1], c, 0.6);
    }
  }
}
/** Molino manchego: cal, caperuza negra y aspas de celosía, sin la lona. */
export function molino(m: Malla, x: number, y: number, z: number, g: number, zocalo = true): void {
  const NEGRA = hex('#3a3d42');
  torre(m, x, z, 2.9 * g, 2.5 * g, y - 3, y + 6.2 * g, CAL, 9);
  if (zocalo) torre(m, x, z, 2.95 * g, 2.92 * g, y - 3, y + 0.8, AZUL, 9);
  torre(m, x, z, 3 * g, 0, y + 6.2 * g, y + 9.2 * g, NEGRA, 9);
  hueco(m, x - 0.6 * g, x + 0.6 * g, y, y + 2.2 * g, z + 2.95 * g, PUERTAS[2]);
  for (const k of [-1.2, 1.2]) hueco(m, x + (k - 0.25) * g, x + (k + 0.25) * g, y + 4.6 * g, y + 5.2 * g, z + 2.55 * g);
  const [cy, cz] = [y + 6.4 * g, z + 3.3 * g];
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2 + 0.2;
    const [cs, sn] = [Math.cos(a), Math.sin(a)];
    const p = (l: number, w: number): V => [x + (cs * l - sn * w) * g, cy + (sn * l + cs * w) * g, cz];
    const liston = (l0: number, l1: number, w0: number, w1: number) => m.cuad(p(l0, w0), p(l1, w0), p(l1, w1), p(l0, w1), NEGRA, 1);
    liston(0.2, 7, -0.13, 0.13);
    for (const w of [-0.85, 0.85]) liston(1.6, 7, w - 0.08, w + 0.08);
    for (let l = 1.6; l < 7.1; l += 1.35) liston(l - 0.08, l + 0.08, -0.85, 0.85);
  }
}
/** Casita suelta con tejado a dos aguas. */
export function casita(m: Malla, x: number, y: number, z: number, a: number, f: number, h: number, c: Color, teja: Color = TEJA): void {
  m.caja(x - a, x + a, y - 2, y + h, z - f, z + f, c);
  cuatroAguas(m, x - a - 0.4, x + a + 0.4, y + h, z - f - 0.4, z + f + 0.4, h * 0.4, teja);
  for (const k of [-0.5, 0.5]) hueco(m, x + a * k - 0.45, x + a * k + 0.45, y + h * 0.4, y + h * 0.75, z + f + 0.05, PUERTAS[1], 0.8);
}
/** Campanario cuadrado con su cuerpo de campanas. */
export function campanario(m: Malla, x: number, z: number, a: number, alto: number, c: Color, tope: Color, punta: number): void {
  m.caja(x - a, x + a, -2, alto, z - a, z + a, c);
  m.caja(x - a - 0.3, x + a + 0.3, alto * 0.72, alto * 0.75, z - a - 0.3, z + a + 0.3, CAL);
  for (const k of [-0.42, 0.42]) hueco(m, x + a * k - a * 0.2, x + a * k + a * 0.2, alto * 0.79, alto * 0.94, z + a + 0.05);
  for (const l of [-1, 1]) cara(m, l, Math.abs(x) > 0.1 && Math.sign(x) === l ? Math.abs(x) - a - 0.05 : 1e3, alto * 0.79, alto * 0.94, z - a * 0.4, z + a * 0.4, NEGRO, 1);
  cuatroAguas(m, x - a - 0.3, x + a + 0.3, alto, z - a - 0.3, z + a + 0.3, punta, tope);
}

/** Media naranja de `n` gajos y `filas` hiladas: cúpulas, cascarones y copas. */
export function cupula(m: Malla, x: number, y: number, z: number, rx: number, alto: number, rz: number, c: Color | readonly Color[], n = 10, filas = 3): void {
  const p = (j: number, f: number): V => {
    const [a, b] = [(j / n) * Math.PI * 2 + Math.PI / n, (f / filas) * (Math.PI / 2)];
    return [x + Math.cos(a) * Math.cos(b) * rx, y + Math.sin(b) * alto, z - Math.sin(a) * Math.cos(b) * rz];
  };
  const tono = (j: number, f: number) => (typeof c[0] === 'number' ? (c as Color) : (c as readonly Color[])[(j + f) % c.length]);
  for (let f = 0; f < filas; f++)
    for (let j = 0; j < n; j++) {
      if (f === filas - 1) m.tri(p(j, f), p(j + 1, f), [x, y + alto, z], tono(j, f));
      else m.cuad(p(j, f), p(j + 1, f), p(j + 1, f + 1), p(j, f + 1), tono(j, f));
    }
}
/** Filas de ventanas en la cara que mira a quien llega. */
export function ventanas(m: Malla, x0: number, x1: number, n: number, ys: readonly number[], alto: number, z: number, c: Color, parte = 0.5): void {
  const paso = (x1 - x0) / n;
  for (const y of ys) for (let k = 0; k < n; k++) hueco(m, x0 + (k + 0.5 - parte / 2) * paso, x0 + (k + 0.5 + parte / 2) * paso, y, y + alto, z, c);
}
/** Lo mismo en la cara que mira a la carretera, a `d` metros. */
export function ventanasLado(m: Malla, lado: number, d: number, z0: number, z1: number, n: number, ys: readonly number[], alto: number, c: Color, parte = 0.5): void {
  const paso = (z1 - z0) / n;
  for (const y of ys) for (let k = 0; k < n; k++) cara(m, lado, d, y, y + alto, z0 + (k + 0.5 - parte / 2) * paso, z0 + (k + 0.5 + parte / 2) * paso, c, 1);
}
/** Lámina de agua quieta. */
export function estanque(m: Malla, x0: number, x1: number, y: number, z0: number, z1: number, c: Color = AGUA): void {
  m.cuad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c, 1);
}
/** Palmera corriente, con la copa a `alto` metros. */
export function palmera(m: Malla, x: number, y: number, z: number, alto: number, q = 0, hojas = 7): void {
  m.caja(x - 0.17, x + 0.17, y - 0.6, y + alto, z - 0.17, z + 0.17, TRONCO);
  for (let k = 0; k < hojas; k++) {
    const g = (k / hojas) * Math.PI * 2 + q;
    const [cx, cz] = [Math.cos(g), Math.sin(g)];
    const punta: V = [x + cx * 2.5, y + alto - 0.9, z + cz * 2.5];
    const [u, w]: V[] = [[x + cx - cz * 0.45, y + alto + 0.35, z + cz + cx * 0.45], [x + cx + cz * 0.45, y + alto + 0.35, z + cz - cx * 0.45]];
    m.cuad([x, y + alto, z], u, punta, w, PALMA[k % 2], 1);
    m.cuad([x, y + alto, z], w, punta, u, PALMA[k % 2], 0.8);
  }
}
/** Ciprés. */
export const cipres = (m: Malla, x: number, y: number, z: number, alto: number): void => m.copa(x, y + 1, z, alto * 0.13, 1, alto, CIPRES, 5);
/** Una bandera de España pequeña, colgada de una guirnalda por arriba. */
export function banderita(m: Malla, x: number, y: number, ancho: number): void {
  const alto = ancho * 0.72;
  const [ROJO, GUALDA] = [hex('#c8202f'), hex('#ffc400')];
  for (const [a, b, c] of [[0, 0.25, ROJO], [0.25, 0.75, GUALDA], [0.75, 1, ROJO]] as const) m.cuad([x, y - alto * b, 0], [x + ancho, y - alto * b, 0], [x + ancho, y - alto * a, 0], [x, y - alto * a, 0], c, 1);
}
