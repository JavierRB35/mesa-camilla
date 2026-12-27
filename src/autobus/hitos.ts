/**
 * Lo que hace reconocible a cada sitio: torres, castillos, molinos, puentes y casas. Cada dibujo va en
 * su sitio junto a la carretera: x a la derecha, z hacia quien llega y y hacia arriba, en metros.
 */
import { AZUL, CAL, cara, CIPRES, type Color, FACHADAS, FIESTA, hex, LUZ, Malla, MAR, mezcla, NEGRO, NIEVE, OLIVO, PALMA, PASTO, PIEDRA, POSTE, PUERTAS, RAYA, ROCA, TEJA, TRONCO, type V } from './formas';
import type { Casas } from './recorridos';

const ARENISCA = hex('#d3b078');
const LADRILLO = hex('#b9694a');
const DORADO = hex('#e3b04b');
const GRANITO = hex('#b5aea4');
const PIZARRA = hex('#5c6473');
const AGUA = hex('#58b6d6');
const LAVA = hex('#5b4a48');
const MONTE_BAJO = hex('#a08a5e');

// ---------- Piezas ----------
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
function cerro(m: Malla, x: number, z: number, r: number, cima: number, alto: number, c: Color, n = 9): void {
  torre(m, x, z, r, (r + cima) * 0.52, -5, alto * 0.55, c, n);
  torre(m, x, z, (r + cima) * 0.52, cima, alto * 0.55, alto, mezcla(c, ROCA[0], 0.35), n, Math.PI / n + 0.05);
}
/** Muro con almenas, de cara a quien llega y de lado. */
function almenado(m: Malla, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color): void {
  m.caja(x0, x1, y0, y1, z0, z1, c);
  for (let x = x0; x < x1 - 0.5; x += 1.8) m.caja(x, x + 0.9, y1, y1 + 0.9, z1 - 0.7, z1, c);
  for (const x of [x0, x1 - 0.7]) for (let z = z0; z < z1 - 1; z += 1.8) m.caja(x, x + 0.7, y1, y1 + 0.9, z, z + 0.9, c);
}
function castillo(m: Malla, x: number, y: number, z: number, g: number, c: Color): void {
  almenado(m, x - 9 * g, x + 9 * g, y - 3, y + 5 * g, z - 6 * g, z + 6 * g, c);
  for (const l of [-1, 1]) almenado(m, x + l * 9 * g - 2.2, x + l * 9 * g + 2.2, y - 3, y + 7.5 * g, z + 4 * g, z + 7.5 * g, mezcla(c, PIEDRA, 0.25));
  almenado(m, x - 3.4 * g, x + 3.4 * g, y, y + 12 * g, z - 4 * g, z + 2 * g, mezcla(c, CAL, 0.15));
}
/** Hueco oscuro mirando a quien llega. */
const hueco = (m: Malla, x0: number, x1: number, y0: number, y1: number, z: number, c: Color = NEGRO, luz = 1) => m.cuad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], c, luz);
/** Fila de arcos a lo ancho (de `x0` a `x1`), de `y0` a `y1`. */
function arcos(m: Malla, x0: number, n: number, paso: number, y0: number, y1: number, z: number, fondo: number, pilar: number, c: Color, suelo = -4): void {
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
export function molino(m: Malla, x: number, y: number, z: number, g: number): void {
  torre(m, x, z, 2.9 * g, 2.5 * g, y - 3, y + 6.2 * g, CAL, 9);
  torre(m, x, z, 2.95 * g, 2.92 * g, y - 3, y + 0.8, AZUL, 9);
  torre(m, x, z, 3 * g, 0, y + 6.2 * g, y + 9 * g, hex('#6a5a50'), 9);
  hueco(m, x - 0.6 * g, x + 0.6 * g, y, y + 2.2 * g, z + 2.95 * g, PUERTAS[2]);
  // Aspas en equis, con su tela.
  const [cy, cz] = [y + 6.4 * g, z + 3.3 * g];
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2 + 0.2;
    const [cs, sn] = [Math.cos(a), Math.sin(a)];
    const p = (l: number, w: number): V => [x + (cs * l - sn * w) * g, cy + (sn * l + cs * w) * g, cz];
    m.cuad(p(0.2, -0.14), p(6.6, -0.14), p(6.6, 0.14), p(0.2, 0.14), TRONCO, 1);
    m.cuad(p(1.6, 0.14), p(6.6, 0.14), p(6.6, 1.3), p(1.6, 1.3), POSTE, 1);
  }
}
/** Casita suelta con tejado a dos aguas. */
function casita(m: Malla, x: number, y: number, z: number, a: number, f: number, h: number, c: Color, teja: Color = TEJA): void {
  m.caja(x - a, x + a, y - 2, y + h, z - f, z + f, c);
  cuatroAguas(m, x - a - 0.4, x + a + 0.4, y + h, z - f - 0.4, z + f + 0.4, h * 0.4, teja);
  for (const k of [-0.5, 0.5]) hueco(m, x + a * k - 0.45, x + a * k + 0.45, y + h * 0.4, y + h * 0.75, z + f + 0.05, PUERTAS[1], 0.8);
}
/** Campanario cuadrado con su cuerpo de campanas. */
function campanario(m: Malla, x: number, z: number, a: number, alto: number, c: Color, tope: Color, punta: number): void {
  m.caja(x - a, x + a, -2, alto, z - a, z + a, c);
  m.caja(x - a - 0.3, x + a + 0.3, alto * 0.72, alto * 0.75, z - a - 0.3, z + a + 0.3, CAL);
  for (const k of [-0.42, 0.42]) hueco(m, x + a * k - a * 0.2, x + a * k + a * 0.2, alto * 0.79, alto * 0.94, z + a + 0.05);
  for (const l of [-1, 1]) cara(m, l, Math.abs(x) > 0.1 && Math.sign(x) === l ? Math.abs(x) - a - 0.05 : 1e3, alto * 0.79, alto * 0.94, z - a * 0.4, z + a * 0.4, NEGRO, 1);
  cuatroAguas(m, x - a - 0.3, x + a + 0.3, alto, z - a - 0.3, z + a + 0.3, punta, tope);
}

/** Iglesia de pueblo. */
function iglesia(m: Malla, lado: number): void {
  const x = lado * 17;
  m.caja(x - 6, x + 6, -1, 9, -9, 7, PIEDRA);
  m.cuad([x - 6.5, 8.9, -9], [x - 6.5, 8.9, 7], [x, 12.5, 7], [x, 12.5, -9], TEJA);
  m.cuad([x + 6.5, 8.9, 7], [x + 6.5, 8.9, -9], [x, 12.5, -9], [x, 12.5, 7], TEJA);
  m.tri([x - 6, 9, 7], [x + 6, 9, 7], [x, 12.3, 7], PIEDRA);
  campanario(m, lado * 12, 9.3, 2.3, 17, PIEDRA, TEJA, 4.5);
}

// ---------- Uno por sitio ----------
type Dibujo = (m: Malla, lado: number, noche: boolean) => void;

const DIBUJOS = {
  iglesia,
  /** Castellón: el Fadrí, ocho lados y solo en la plaza. */
  fadri(m, l) {
    const x = l * 19;
    m.caja(x - 11, x + 11, -1, 0.05, -12, 12, hex('#d8cdb8'));
    torre(m, x, 0, 4.2, 4, -1, 11, ARENISCA);
    torre(m, x, 0, 4.4, 4.4, 11, 11.6, CAL);
    torre(m, x, 0, 4, 3.8, 11.6, 24, ARENISCA);
    torre(m, x, 0, 4.5, 4.5, 24, 24.8, CAL);
    torre(m, x, 0, 2.2, 2, 24.8, 28.5, ARENISCA);
    torre(m, x, 0, 2.4, 0, 28.5, 31.5, hex('#3f7f8f'));
    hueco(m, x - 0.9, x + 0.9, 17.5, 21.5, 4);
    hueco(m, x - 0.8, x + 0.8, 0, 2.8, 4.05);
    m.cuad([x - 1.1, 13, 3.98], [x + 1.1, 13, 3.98], [x + 1.1, 15.2, 3.98], [x - 1.1, 15.2, 3.98], RAYA, 1);
  },
  /** Peñíscola: el castillo del Papa Luna en su peñón, metido en el mar. */
  penyiscola(m, l) {
    const x = l * 74;
    torre(m, x, 0, 34, 27, -9, 5, ROCA[0], 11);
    torre(m, x, 0, 27, 15, 5, 13, MONTE_BAJO, 11);
    for (let k = 0; k < 15; k++) {
      const a = 0.5 + k * 0.42;
      const r = 25.5 - (k % 3) * 4.2;
      casita(m, x + Math.cos(a) * r, 5 + (k % 3) * 2.8, Math.sin(a) * r, 2.8, 2.6, 3.4, CAL);
    }
    castillo(m, x, 13, -2, 1.05, ARENISCA);
  },
  /** Tarragona: el puente del Diablo. */
  acueducto(m, l) {
    const x0 = l > 0 ? 12 : -12 - 8 * 7;
    m.caja(x0 - 3, x0 + 59, -4, -0.3, -6, 6, MONTE_BAJO);
    arcos(m, x0, 8, 7, -1, 8, 0, 3, 1.7, ARENISCA);
    arcos(m, x0, 8, 7, 8, 16, 0, 2.6, 1.5, mezcla(ARENISCA, CAL, 0.15), 8);
  },
  /** Roda de Berà: el arco romano. */
  arco(m, l) {
    const x = l * 14;
    m.caja(x - 7, x + 7, -2, 0.15, -5, 5, hex('#c9bfa8'));
    for (const k of [-1, 1]) m.caja(x + k * 3.6 - 1.7, x + k * 3.6 + 1.7, 0, 8, -1.7, 1.7, ARENISCA);
    arcos(m, x - 2.7, 1, 5.4, 5, 8.4, 0, 3.3, 1.4, ARENISCA, 5);
    m.caja(x - 6, x + 6, 8.4, 9.2, -2.2, 2.2, CAL);
    m.caja(x - 5.4, x + 5.4, 9.2, 11, -1.7, 1.7, ARENISCA);
    for (const k of [-4.6, -2.6, 2.6, 4.6]) m.caja(x + k - 0.25, x + k + 0.25, 0.6, 8, 1.7, 1.95, CAL);
  },
  /** Valencia: las torres de Serranos. */
  serranos(m, l) {
    const x = l * 21;
    m.caja(x - 4, x + 4, -1, 13, -5, 1, ARENISCA);
    hueco(m, x - 1.8, x + 1.8, 0, 5, 1.05);
    m.tri([x - 1.8, 5, 1.05], [x + 1.8, 5, 1.05], [x, 7, 1.05], NEGRO, 1);
    for (const y of [9.4, 11]) hueco(m, x - 3.2, x + 3.2, y, y + 0.5, 1.06, mezcla(ARENISCA, TRONCO, 0.4));
    for (const k of [-7.4, 7.4]) {
      torre(m, x + k, -1, 4.6, 4.3, -1, 13.5, ARENISCA, 8);
      torre(m, x + k, -1, 5, 5, 13.5, 14.6, mezcla(ARENISCA, CAL, 0.25), 8);
      torre(m, x + k, -1, 4.2, 4.2, 14.6, 18, ARENISCA, 8);
      for (let j = 0; j < 8; j++) {
        const a = (j / 8) * Math.PI * 2;
        const [px, pz] = [x + k + Math.cos(a) * 3.6, -1 + Math.sin(a) * 3.6];
        m.caja(px - 0.6, px + 0.6, 18, 19.1, pz - 0.6, pz + 0.6, ARENISCA);
      }
    }
    // La senyera, en lo alto.
    m.caja(x - 0.08, x + 0.08, 13, 21, -2.08, -1.92, POSTE);
    for (let j = 0; j < 5; j++) m.cuad([x + 0.1, 18.4 + j * 0.45, -2], [x + 3.4, 18.4 + j * 0.45, -2], [x + 3.4, 18.85 + j * 0.45, -2], [x + 0.1, 18.85 + j * 0.45, -2], j % 2 ? FIESTA[0] : FIESTA[1], 1);
    m.cuad([x + 0.1, 18.4, -1.98], [x + 0.9, 18.4, -1.98], [x + 0.9, 20.65, -1.98], [x + 0.1, 20.65, -1.98], AZUL, 1);
  },
  /** Barcelona: torres en mazorca, con las grúas. */
  sagrada(m, l) {
    const x = l * 30;
    m.caja(x - 13, x + 13, -2, 11, -16, 6, ARENISCA);
    for (const [dx, z, h] of [[-9, 5, 30], [-3.4, 5, 36], [3.4, 5, 36], [9, 5, 30], [0, -7, 46], [-7, -9, 34], [7, -9, 34]]) {
      const c = mezcla(ARENISCA, PIEDRA, (h % 5) / 8);
      torre(m, x + dx, z, 2.5, 2.2, 0, h * 0.55, c);
      torre(m, x + dx, z, 2.2, 0.7, h * 0.55, h * 0.93, c);
      torre(m, x + dx, z, 1, 0, h * 0.93, h + 1.5, h > 40 ? RAYA : FIESTA[h > 33 ? 1 : 0]);
      for (const y of [0.42, 0.52, 0.62]) hueco(m, x + dx - 0.45, x + dx + 0.45, h * y, h * (y + 0.06), z + 2.4 - (y > 0.6 ? 0.25 : 0));
    }
    for (const k of [-6, 0, 6]) m.tri([x + k - 2.6, 0, 6.1], [x + k + 2.6, 0, 6.1], [x + k, 9, 6.1], NEGRO, 1.4);
    m.caja(x + 14, x + 14.6, -2, 44, -6, -5.4, FIESTA[1]);
    m.caja(x - 4, x + 20, 43, 43.7, -6, -5.4, FIESTA[1]);
  },
  /** Almansa: el castillo en lo alto de su peñasco. */
  penon(m, l) {
    const x = l * 52;
    cerro(m, x, -4, 26, 12, 21, hex('#b09a78'));
    torre(m, x + l * 3, -4, 15, 10, 10, 23, ROCA[0], 7);
    castillo(m, x, 23, -4, 0.85, ARENISCA);
  },
  /** Albacete: la navaja, a lo grande. */
  navaja(m, l) {
    const x = l * 16;
    torre(m, x, 0, 4.4, 4, -1, 0.9, hex('#d8cdb8'), 10);
    const z = 0.25;
    // La hoja, por las dos caras.
    const hoja: V[] = [[x - 0.8, 5.6, z], [x + 0.8, 5.6, z], [x + 1.15, 11, z], [x - 0.3, 14.4, z], [x - 0.85, 12, z]];
    for (let k = 1; k < 4; k++) {
      m.tri(hoja[0], hoja[k], hoja[k + 1], NIEVE, k === 1 ? 0.98 : 0.86);
      m.tri(hoja[0], hoja[k + 1], hoja[k], NIEVE, 0.7);
    }
    m.caja(x - 0.95, x + 0.95, 4.9, 5.7, -0.4, 0.45, DORADO);
    m.caja(x - 0.85, x + 0.85, 1.6, 4.9, -0.35, 0.4, hex('#7a3a2a'));
    m.caja(x - 0.95, x + 0.95, 0.8, 1.6, -0.4, 0.45, DORADO);
    for (const y of [2.4, 4.1]) hueco(m, x - 0.15, x + 0.15, y - 0.15, y + 0.15, 0.46, DORADO);
  },
  /** Molinos en su cerro. */
  molinos(m, l) {
    const x = l * 46;
    cerro(m, x, -6, 34, 22, 9, hex('#bfa56a'), 11);
    for (const [dx, z, g] of [[-14, 4, 1.15], [0, 9, 1.35], [13, 2, 1.15], [-6, -14, 1], [9, -16, 1]]) molino(m, x + dx, 9, z, g);
  },
  /** Consuegra: castillo y molinos en la misma cresta. */
  consuegra(m, l) {
    const x = l * 54;
    cerro(m, x, -6, 40, 26, 15, hex('#b39a64'), 11);
    castillo(m, x + l * 6, 15, -10, 0.8, ARENISCA);
    for (const [dx, z] of [[-17, 6], [-7, 11], [4, 12], [16, 7]]) molino(m, x + dx, 15, z, 1.05);
  },
  /** Toledo: el Alcázar arriba, la catedral y las casas cuesta abajo. */
  toledo(m, l) {
    const x = l * 50;
    cerro(m, x, -8, 42, 22, 17, hex('#a98f66'), 11);
    for (let k = 0; k < 22; k++) {
      const a = 0.2 + k * 0.33;
      const f = (k % 4) / 4;
      casita(m, x + Math.cos(a) * (37 - f * 16), 3.5 + f * 13, -8 + Math.sin(a) * (37 - f * 16), 3, 2.8, 4.2, mezcla(ARENISCA, LADRILLO, (k % 5) / 8));
    }
    m.caja(x - 10, x + 10, 14, 29, -18, 2, ARENISCA);
    for (let j = 0; j < 6; j++) for (const y of [18, 22, 26]) hueco(m, x - 8.4 + j * 3.1, x - 7.2 + j * 3.1, y, y + 1.9, 2.05);
    for (const [a, z] of [[-1, 2], [1, 2], [-1, -18], [1, -18]]) {
      m.caja(x + a * 10 - 2.2, x + a * 10 + 2.2, 14, 33, z - 2.2, z + 2.2, mezcla(ARENISCA, PIEDRA, 0.3));
      cuatroAguas(m, x + a * 10 - 2.5, x + a * 10 + 2.5, 33, z - 2.5, z + 2.5, 5.5, PIZARRA);
    }
  },
  /** Asturias: hórreo con sus patas, y mazorcas al sol. */
  horreo(m, l) {
    const x = l * 14;
    for (const a of [-1, 1]) for (const z of [-2.4, 2.4]) {
      torre(m, x + a * 2.4, z, 0.55, 0.35, -1, 2, PIEDRA, 5);
      m.caja(x + a * 2.4 - 0.75, x + a * 2.4 + 0.75, 2, 2.2, z - 0.75, z + 0.75, GRANITO);
    }
    m.caja(x - 3.2, x + 3.2, 2.2, 4.9, -3.2, 3.2, hex('#8a5f3c'));
    for (let k = -2.7; k < 3; k += 0.9) m.caja(x + k - 0.05, x + k + 0.05, 2.3, 4.8, 3.2, 3.3, hex('#5f3f28'));
    m.caja(x - 3.9, x + 3.9, 2.2, 2.4, 3.2, 4, hex('#6b4a30'));
    for (let k = -3; k < 3.2; k += 0.6) m.caja(x + k - 0.13, x + k + 0.13, 3.6, 4.5, 3.75, 3.95, DORADO);
    cuatroAguas(m, x - 4.3, x + 4.3, 4.9, -4.3, 4.3, 2.6, TEJA);
    hueco(m, x - 0.5, x + 0.5, 2.5, 4.4, 3.33, hex('#3f2c1e'));
  },
  /** Oviedo: la catedral de una sola torre. */
  oviedo(m, l) {
    const x = l * 21;
    const c = hex('#cdbb95');
    m.caja(x - 11, x + 11, -1, 0.05, 6, 16, hex('#cfc7b8'));
    m.caja(x - 8, x + 8, -1, 13, -18, 5, c);
    m.tri([x - 5, 13, 5], [x + 5, 13, 5], [x, 18, 5], c);
    torre(m, x, 5.1, 1.7, 1.7, 9, 9.1, NEGRO, 8);
    for (const k of [-5, 0]) m.tri([x + k - 1.6, 0, 5.1], [x + k + 1.6, 0, 5.1], [x + k, 6.5, 5.1], NEGRO, 1.3);
    // La torre buena; en el otro lado, lo que se pudo pagar.
    const t = x - l * 5.5;
    m.caja(t - 3, t + 3, -1, 23, 0, 6, c);
    for (const y of [8, 15]) hueco(m, t - 1, t + 1, y, y + 4.5, 6.05);
    torre(m, t, 3, 3, 0, 23, 37, mezcla(c, PIEDRA, 0.35), 8);
    for (const a of [-1, 1]) for (const b of [0.4, 5.6]) torre(m, t + a * 2.6, b, 0.5, 0, 23, 27.5, c, 4);
    m.caja(x + l * 5.5 - 3, x + l * 5.5 + 3, -1, 14.5, 0, 6, c);
  },
  /** Gijón: el Elogio del Horizonte, mirando al mar. */
  elogio(m, l) {
    const x = l * 27;
    cerro(m, x, 0, 20, 12, 5.5, PASTO[0], 10);
    const c = hex('#b9b4ab');
    // Un aro abierto sobre dos patas.
    const aro = (k: number, r: number, y: number): V => [x + Math.cos(k) * r, y, -Math.sin(k) * r];
    for (let k = 0; k < 12; k++) {
      const [a, b] = [0.7 + k * 0.41, 0.7 + (k + 1) * 0.41];
      m.cuad(aro(a, 6.5, 12), aro(b, 6.5, 12), aro(b, 6.5, 14.4), aro(a, 6.5, 14.4), c);
      m.cuad(aro(b, 4.6, 12), aro(a, 4.6, 12), aro(a, 4.6, 14.4), aro(b, 4.6, 14.4), c, 0.75);
      m.cuad(aro(a, 6.5, 14.4), aro(b, 6.5, 14.4), aro(b, 4.6, 14.4), aro(a, 4.6, 14.4), c);
      m.cuad(aro(b, 6.5, 12), aro(a, 6.5, 12), aro(a, 4.6, 12), aro(b, 4.6, 12), c, 0.6);
    }
    for (const k of [0.8, 5.5]) {
      const [px, , pz] = aro(k, 5.5, 0);
      m.caja(px - 1.2, px + 1.2, 4, 12.1, pz - 1.2, pz + 1.2, c);
    }
  },
  /** La Granja: el palacio y sus fuentes. */
  granja(m, l) {
    const x = l * 30;
    const c = hex('#e8c9a4');
    m.caja(x - 17, x + 17, -2, 0.05, -14, 12, PASTO[1]);
    m.caja(x - 15, x + 15, -1, 8, -13, -5, c);
    cuatroAguas(m, x - 15.5, x + 15.5, 8, -13.5, -4.5, 3.2, PIZARRA);
    m.caja(x - 4, x + 4, -1, 11, -8, -4, CAL);
    m.tri([x - 4, 11, -4], [x + 4, 11, -4], [x, 13.4, -4], CAL);
    torre(m, x, -8, 2.6, 0, 11, 18, PIZARRA);
    for (const k of [-15, 15]) torre(m, x + k, -9, 2, 0, 8, 15, PIZARRA, 6);
    for (let k = -13; k <= 13; k += 2.9) for (const y of [1, 4.8]) if (Math.abs(k) > 4.2) hueco(m, x + k - 0.6, x + k + 0.6, y, y + 2, -4.95, PIZARRA);
    torre(m, x, 4, 5, 5, 0, 0.7, GRANITO, 12);
    torre(m, x, 4, 4.4, 4.4, 0.7, 0.75, AGUA, 12);
    torre(m, x, 4, 0.5, 0.15, 0.7, 9, NIEVE, 5);
    for (let k = 0; k < 6; k++) torre(m, x + Math.cos(k * 1.05) * 2.6, 4 + Math.sin(k * 1.05) * 2.6, 0.22, 0.05, 0.7, 3.8, NIEVE, 4);
  },
  /** Segovia: el acueducto cruza por encima de la carretera. */
  segovia(m) {
    const paso = 7.4;
    const x0 = -paso * 6.5;
    // Los pilares caen a los lados de la calzada: por el hueco del medio pasan dos carriles.
    arcos(m, x0, 5, paso, -2, 13, 0, 3, 2, GRANITO);
    arcos(m, x0 + paso * 8, 5, paso, -2, 13, 0, 3, 2, GRANITO);
    arcos(m, -paso * 1.5, 1, paso * 3, -2, 13, 0, 3, 2, GRANITO);
    arcos(m, x0, 13, paso, 13, 22, 0, 2.6, 1.7, mezcla(GRANITO, CAL, 0.18), 13);
  },
  /** Antequera: la Peña de los Enamorados, una cara tumbada mirando al cielo. */
  enamorados(m, l) {
    const [x, z] = [l * 92, -60];
    // Perfil de derecha a izquierda: frente, ceja, nariz, labios, barbilla y pecho.
    const P = [[-46, 0], [-38, 12], [-29, 20], [-23, 18.5], [-16, 31], [-12, 22], [-9, 24.5], [-6.5, 21.5], [-4, 23.5], [0, 19], [6, 22], [11, 14], [20, 15], [34, 8], [48, 0]];
    for (let k = 0; k < P.length - 1; k++) {
      const [[ax, ay], [bx, by]] = [P[k], P[k + 1]];
      m.cuad([x + ax * 1.25, -8, z + 14], [x + bx * 1.25, -8, z + 14], [x + bx, by, z], [x + ax, ay, z], mezcla(ROCA[k % 2], MONTE_BAJO, 0.3));
      m.cuad([x + ax, ay, z], [x + bx, by, z], [x + bx, by * 0.4 - 4, z - 22], [x + ax, ay * 0.4 - 4, z - 22], ROCA[0]);
      m.tri([x + ax * 1.3, -8, z + 22], [x + bx * 1.3, -8, z + 22], [x + (ax + bx) * 0.58, Math.min(ay, by) * 0.45, z + 9], OLIVO[k % 3]);
    }
  },
  /** Mollina: barricas y botas a la puerta de la bodega. */
  barriles(m, l) {
    const x = l * 15;
    casita(m, x + l * 3, 0, -5, 6, 4, 5, CAL);
    const tonel = (cx: number, y: number, z: number) => {
      const p = (k: number, r: number, dz: number): V => [cx + Math.cos((k / 8) * Math.PI * 2) * r, y + Math.sin((k / 8) * Math.PI * 2) * r, z + dz];
      for (let k = 0; k < 8; k++) {
        m.cuad(p(k, 0.85, 1), p(k, 1.05, 0), p(k + 1, 1.05, 0), p(k + 1, 0.85, 1), k % 2 ? TRONCO : hex('#8d6846'));
        m.tri(p(k, 0.85, 1), p(k + 1, 0.85, 1), [cx, y, z + 1], hex('#b98d5e'), 1);
        m.tri(p(k, 0.3, 1.02), p(k + 1, 0.3, 1.02), [cx, y, z + 1.02], hex('#7b2f45'), 1);
      }
    };
    for (let f = 0; f < 3; f++) for (let k = 0; k < 4 - f; k++) tonel(x - 4.2 + k * 2.15 + f * 1.07, 1.05 + f * 1.85, 2.5);
  },
  /** Sierra de Yeguas: un manojo de espárragos verdes como un campanario. */
  esparragos(m, l) {
    const x = l * 14;
    torre(m, x, 0, 3.4, 3.2, -1, 0.5, CAL, 10);
    for (let k = 0; k < 9; k++) {
      const [a, r] = [k * 0.785, k === 8 ? 0 : 1.35];
      const [px, pz, h] = [x + Math.cos(a) * r, Math.sin(a) * r, 7.5 + ((k * 7) % 5) * 0.55];
      torre(m, px, pz, 0.55, 0.48, 0.4, h, hex(k % 2 ? '#7fa84a' : '#8fb557'), 6);
      torre(m, px, pz, 0.62, 0.45, h, h + 1.1, hex('#5f8a45'), 6);
      torre(m, px, pz, 0.45, 0, h + 1.1, h + 2.2, hex('#6f7a8a'), 6);
    }
    torre(m, x, 0, 2.15, 2.15, 3.2, 4.2, FIESTA[0], 10);
  },
  /** Osuna: la Colegiata en lo alto. */
  osuna(m, l) {
    const x = l * 50;
    cerro(m, x, -6, 36, 22, 13, hex('#c2a970'), 10);
    for (let k = 0; k < 12; k++) casita(m, x + Math.cos(0.3 + k * 0.5) * 30, 4.5, -6 + Math.sin(0.3 + k * 0.5) * 30, 3, 2.8, 3.8, CAL);
    m.caja(x - 14, x + 6, 10, 24, -16, 2, ARENISCA);
    cuatroAguas(m, x - 14.5, x + 6.5, 24, -16.5, 2.5, 4, TEJA);
    m.caja(x - 7, x - 1, 10, 28, 1.5, 3, mezcla(ARENISCA, CAL, 0.3));
    hueco(m, x - 5.3, x - 2.7, 13, 19, 3.05);
    // La universidad, con sus torres de azulejo.
    m.caja(x + 10, x + 20, 10, 18, -12, -2, CAL);
    for (const a of [10, 20]) torre(m, x + a, -2, 1.4, 0, 18, 24, AZUL, 6);
  },
  /** Sevilla: la Giralda. */
  giralda(m, l) {
    const x = l * 20;
    const c = hex('#d9a06a');
    m.caja(x - l * -4 - 12, x - l * -4 + 12, -1, 11, -26, -8, ARENISCA);
    for (let k = -14; k <= 14; k += 4) torre(m, x + l * 4 + k * 0.8, -8, 0.6, 0, 11, 15, ARENISCA, 4);
    m.caja(x - 3.6, x + 3.6, -1, 26, -3.6, 3.6, c);
    for (const k of [-1.9, 1.9]) for (const y of [7, 13, 19]) hueco(m, x + k - 1.1, x + k + 1.1, y, y + 4.6, 3.65, mezcla(c, CAL, 0.45));
    for (const y of [2, 8.5, 14.5, 20.5]) hueco(m, x - 0.45, x + 0.45, y, y + 2, 3.7);
    m.caja(x - 3.9, x + 3.9, 26, 26.7, -3.9, 3.9, CAL);
    m.caja(x - 3.1, x + 3.1, 26.7, 31, -3.1, 3.1, c);
    for (const k of [-1.7, 0, 1.7]) hueco(m, x + k - 0.5, x + k + 0.5, 27.4, 30.2, 3.15);
    m.caja(x - 2, x + 2, 31, 34.5, -2, 2, CAL);
    torre(m, x, 0, 1.5, 1.3, 34.5, 37, c);
    torre(m, x, 0, 1.5, 0.2, 37, 38.6, DORADO);
    m.caja(x - 0.18, x + 0.18, 38.6, 41, -0.18, 0.18, DORADO);
    m.caja(x + 0.18, x + 1, 39.4, 40.5, -0.05, 0.05, DORADO);
    for (const k of [-6, 6]) naranjo(m, x + k, 0, 8, 1);
  },
  /** Llíria: templete con la banda tocando. */
  musica(m, l, noche) {
    const x = l * 15;
    torre(m, x, 0, 5.4, 5.2, -1, 1, hex('#d8cdb8'), 8);
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) / 8) * Math.PI * 2;
      const [px, pz] = [x + Math.cos(a) * 4.6, Math.sin(a) * 4.6];
      m.caja(px - 0.1, px + 0.1, 1, 5, pz - 0.1, pz + 0.1, hex('#2f5f4a'));
    }
    torre(m, x, 0, 5.5, 5.5, 5, 5.5, CAL, 8);
    torre(m, x, 0, 5.7, 1, 5.5, 8, hex('#3f7f6a'), 8);
    torre(m, x, 0, 1, 0, 8, 9.6, DORADO, 6);
    // Los músicos, de rojo, cada uno con lo suyo.
    for (const [dx, dz, k] of [[-2.6, 1.6, 0], [-0.9, 2.6, 1], [0.9, 2.6, 2], [2.6, 1.6, 0], [0, 0.2, 1]]) {
      m.caja(x + dx - 0.32, x + dx + 0.32, 1, 2.5, dz - 0.2, dz + 0.2, k === 2 ? AZUL : hex('#a5202a'));
      m.caja(x + dx - 0.2, x + dx + 0.2, 2.5, 2.95, dz - 0.2, dz + 0.2, hex('#d8a07a'));
      m.caja(x + dx - 0.24, x + dx + 0.24, 2.95, 3.12, dz - 0.24, dz + 0.3, NEGRO);
      m.copa(x + dx, k ? 2.1 : 1.8, dz + 0.55, k ? 0.3 : 0.55, 0.3, 0.3, k ? DORADO : RAYA, 6);
    }
    if (noche) torre(m, x, 0, 0.5, 0.5, 4.4, 4.9, LUZ, 6);
    // Una corchea bien grande.
    const y = 9.4;
    for (const k of [0, 2.6]) {
      m.copa(x - 1.3 + k, y + 0.9, 0, 0.75, 0.55, 0.55, NEGRO, 7);
      m.caja(x - 0.75 + k, x - 0.5 + k, y + 0.9, y + 4.6, -0.12, 0.12, NEGRO);
    }
    m.caja(x - 0.75, x + 2.1, y + 4, y + 4.7, -0.15, 0.15, NEGRO);
  },
  /** Ademuz: el pueblo trepando por la ladera. */
  ladera(m, l) {
    const x = l * 46;
    cerro(m, x, -4, 38, 6, 26, hex('#a3835c'), 10);
    for (let k = 0; k < 30; k++) {
      const f = Math.floor(k / 8) / 4;
      const a = -0.5 + (k % 8) * 0.62 + f;
      const r = 34 - f * 25;
      casita(m, x + Math.cos(a) * r, 4 + f * 21, -4 + Math.sin(a) * r, 2.9, 2.6, 4.6, FACHADAS[k % FACHADAS.length]);
    }
    m.caja(x - 1.6, x + 1.6, 22, 33, -5.6, -2.4, PIEDRA);
  },
  /** Teruel: torre mudéjar, de ladrillo y azulejo verde. */
  mudejar(m, l) {
    const x = l * 14;
    const verde = hex('#2f8f6f');
    for (const k of [-1, 1]) m.caja(x + k * 2.8 - 1.2, x + k * 2.8 + 1.2, -1, 5, -4, 4, LADRILLO);
    arcos(m, x - 1.9, 1, 3.8, 2.2, 5.4, 0, 8, 0.6, LADRILLO, 2.2);
    m.caja(x - 4, x + 4, 5.4, 26, -4, 4, LADRILLO);
    for (let y = 7; y < 24; y += 4.6) {
      for (let k = 0; k < 7; k++) hueco(m, x - 3.6 + k * 1.07, x - 3.05 + k * 1.07, y, y + 0.55, 4.05, k % 2 ? verde : RAYA);
      for (let k = 0; k < 4; k++) {
        const c = x - 2.85 + k * 1.9;
        m.tri([c - 0.75, y + 2, 4.05], [c + 0.75, y + 2, 4.05], [c, y + 3.3, 4.05], k % 2 ? RAYA : verde, 1);
        m.tri([c + 0.75, y + 2, 4.05], [c - 0.75, y + 2, 4.05], [c, y + 0.9, 4.05], verde, 0.9);
      }
      m.caja(x - 4.2, x + 4.2, y + 3.6, y + 3.9, -4.2, 4.2, mezcla(LADRILLO, CAL, 0.35));
    }
    for (const k of [-1.8, 1.8]) hueco(m, x + k - 0.8, x + k + 0.8, 22.4, 25.2, 4.1);
    almenado(m, x - 4.2, x + 4.2, 26, 27, -4.2, 4.2, LADRILLO);
  },
  /** La Orotava y alrededores: rosa de basalto en el talud. */
  margarita(m, l) {
    const x = l * 13;
    m.caja(x - 7, x + 7, -2, 8.5, -4, 0, LAVA);
    cerro(m, x + l * 3, -18, 14, 8, 10, LAVA, 8);
    for (let k = 0; k < 14; k++) {
      const [a, b] = [(k / 14) * Math.PI * 2, ((k + 0.8) / 14) * Math.PI * 2];
      const p = (g: number, r: number, z: number): V => [x + Math.cos(g) * r, 4.4 + Math.sin(g) * r, z];
      m.cuad(p(a, 1, 0.6), p(a, 3.7, 0.15), p(b, 3.7, 0.15), p(b, 1, 0.6), mezcla(LAVA, k % 2 ? PIEDRA : ARENISCA, 0.55), 1);
      m.tri(p(a, 1, 0.62), p((k + 1) * 0.4488, 1, 0.62), [x, 4.4, 0.9], hex('#7d6a60'), 1);
    }
  },
  /** El Portillo: la caseta del parque y, a lo lejos, los telescopios. */
  caseta(m, l) {
    casita(m, l * 15, 0, 0, 4.5, 3.4, 3.6, hex('#8b7a6c'), hex('#7b4a38'));
    for (const [d, z, r] of [[58, -26, 3.6], [68, -20, 4.6], [79, -28, 3.2]]) {
      torre(m, l * d, z, r, r, -4, 11, POSTE, 9);
      torre(m, l * d, z, r, r * 0.6, 11, 11 + r * 0.7, NIEVE, 9);
      torre(m, l * d, z, r * 0.6, 0, 11 + r * 0.7, 11 + r, NIEVE, 9);
    }
  },
  /** Los Roques de García. */
  roques(m, l) {
    for (const [d, z, r, h] of [[27, 4, 4.2, 15], [40, -8, 5.5, 20], [54, 2, 6, 14], [37, 12, 3.4, 8]]) {
      const x = l * d;
      torre(m, x, z, r, r * 0.5, -3, h * 0.45, hex('#a8694a'), 7);
      torre(m, x, z, r * 0.5, r * 0.85, h * 0.45, h * 0.75, hex('#b97a55'), 7, 0.3);
      torre(m, x + l * 0.6, z, r * 0.85, r * 0.2, h * 0.75, h, hex('#96593f'), 7, 0.1);
    }
  },
  /** El teleférico: estación, torres, cables y cabina. */
  teleferico(m, l, noche) {
    const x = l * 22;
    m.caja(x - 9, x + 9, -2, 6, -6, 6, CAL);
    m.caja(x - 9.6, x + 9.6, 6, 6.8, -6.6, 6.6, FIESTA[0]);
    for (let k = -7; k < 8; k += 3.5) hueco(m, x + k - 1.2, x + k + 1.2, 1, 4.4, 6.05, noche ? LUZ : AZUL);
    const alto = (t: number) => 9 + 60 * t - 16 * t * (1 - t);
    for (const t of [0.35, 0.7, 1]) m.caja(x + l * 90 * t - 0.6, x + l * 90 * t + 0.6, -10, alto(t), -70 * t - 0.6, -70 * t + 0.6, FIESTA[0]);
    for (let k = 0; k < 10; k++) {
      const p = (q: number, y: number, z: number): V => [x + (l * 90 * q) / 10, alto(q / 10) + y, (-70 * q) / 10 + z];
      for (const z of [-1.2, 1.2]) {
        m.cuad(p(k, 0, z), p(k + 1, 0, z), p(k + 1, 0.22, z), p(k, 0.22, z), NEGRO, 1);
        m.cuad(p(k + 1, 0, z), p(k, 0, z), p(k, 0.22, z), p(k + 1, 0.22, z), NEGRO, 1);
      }
    }
    const [cx, cy, cz] = [x + l * 21, alto(0.23) - 4.6, -16];
    m.caja(cx - 0.12, cx + 0.12, cy + 2.8, cy + 4.6, cz - 0.12, cz + 0.12, NEGRO);
    m.caja(cx - 2.2, cx + 2.2, cy, cy + 2.8, cz - 1.5, cz + 1.5, FIESTA[1]);
    for (const k of [-1.1, 1.1]) hueco(m, cx + k - 0.8, cx + k + 0.8, cy + 1.2, cy + 2.3, cz + 1.55, AZUL);
  },
  /** Calle de chalets iguales y rojos: se pintan de uno en uno en `chalet`. */
  chalets() {},
} satisfies Record<string, Dibujo>;

export type Hito = keyof typeof DIBUJOS;
export const hito = (m: Malla, que: Hito, lado: number, noche: boolean): void => (DIBUJOS[que] as Dibujo)(m, lado, noche);

/** Puntos de carretera a cada lado en los que no caben casas ni árboles. */
export const HUECO_HITO: Record<Hito, number> = {
  iglesia: 4, fadri: 3, penyiscola: 9, acueducto: 2, arco: 2, serranos: 4, sagrada: 6, penon: 5, navaja: 2, molinos: 6, consuegra: 7, toledo: 8, horreo: 2, oviedo: 4, elogio: 5, granja: 4, segovia: 1,
  enamorados: 3, barriles: 3, esparragos: 2, osuna: 6, giralda: 5, musica: 3, ladera: 7, mudejar: 2, margarita: 4, caseta: 2, roques: 5, teleferico: 4, chalets: 0,
};

export function naranjo(m: Malla, x: number, y: number, z: number, g: number, cargado = true): void {
  m.caja(x - 0.16, x + 0.16, y - 0.4, y + 1, z - 0.16, z + 0.16, TRONCO);
  m.copa(x, y + 1.7 * g, z, 1.6 * g, 0.9 * g, 1.3 * g, hex('#3f7a3f'), 7);
  if (!cargado) return;
  for (const [dx, dy, dz] of [[-0.9, 1.85, 1], [0.35, 2.3, 0.95], [0.95, 1.7, 0.95], [-0.2, 1.35, 1.05]]) m.copa(x + dx * g, y + dy * g, z + dz * g, 0.24, 0.22, 0.22, hex('#f08a24'), 4);
}

/** Mirador: pretil de piedra, señal con una cámara y sitio para la foto. */
export function mirador(m: Malla): void {
  m.caja(4.9, 11, -2.6, 0.05, -7, 7, hex('#b9ab98'));
  for (let z = -6.5; z < 6.5; z += 2.2) m.caja(10.2, 11, 0, 1.1, z, z + 1.7, PIEDRA);
  m.caja(6.6, 6.74, 0, 3, 3, 3.14, NEGRO);
  hueco(m, 5.2, 8.2, 2.2, 5, 3.2, AZUL);
  hueco(m, 5.6, 7.8, 2.75, 4.1, 3.25, RAYA);
  hueco(m, 6.2, 7, 4.1, 4.45, 3.25, RAYA);
  const p = (k: number, r: number): V => [6.7 + Math.cos((k / 10) * Math.PI * 2) * r, 3.42 + Math.sin((k / 10) * Math.PI * 2) * r, 3.3];
  for (let k = 0; k < 10; k++) m.tri(p(k, 0.5), p(k + 1, 0.5), [6.7, 3.42, 3.3], AZUL, 1);
}

const PAREDES: Record<Casas, readonly Color[]> = {
  cal: [CAL, hex('#fbf7ec'), CAL, hex('#f3ecdc')],
  mancha: [CAL, hex('#fbf7ec'), CAL],
  piedra: [GRANITO, hex('#c4b08c'), hex('#b3a084'), hex('#c9bda6')],
  color: FACHADAS,
  canaria: [hex('#f3e3b8'), hex('#e9b48a'), CAL, hex('#cfe0cf'), hex('#e6c06a')],
};
/** Casa de pueblo pegada a la acera. `q` la hace distinta de las demás. */
export function casa(m: Malla, lado: number, largo: number, q: number, q2: number, noche: boolean, casas: Casas = 'color'): void {
  const [d, fondo, alto] = [8.3, 8, 5.4 + Math.floor(q * 3) * 1.1];
  const [z0, z1] = [-largo / 2, largo / 2];
  const pared = PAREDES[casas][Math.floor(q2 * PAREDES[casas].length)];
  const zocalo = casas === 'mancha' ? hex('#4a6fb0') : casas === 'cal' ? (q < 0.5 ? DORADO : mezcla(pared, TRONCO, 0.35)) : mezcla(pared, TRONCO, 0.35);
  const teja = casas === 'piedra' ? hex('#a8674a') : TEJA;
  const [x0, x1] = lado > 0 ? [d, d + fondo] : [-d - fondo, -d];
  const medio = (x0 + x1) / 2;
  cara(m, lado, d, -0.6, alto, z0, z1, pared);
  cara(m, lado, d - 0.04, -0.6, 0.9, z0, z1, zocalo);
  m.cuad([x0, -0.6, z1], [x1, -0.6, z1], [x1, alto, z1], [x0, alto, z1], pared);
  m.cuad([x1, -0.6, z0], [x0, -0.6, z0], [x0, alto, z0], [x1, alto, z0], pared);
  m.tri([x0, alto, z1], [x1, alto, z1], [medio, alto + 1.9, z1], pared);
  m.tri([x1, alto, z0], [x0, alto, z0], [medio, alto + 1.9, z0], pared);
  m.cuad([x0 - 0.4, alto - 0.1, z0], [x0 - 0.4, alto - 0.1, z1], [medio, alto + 2, z1], [medio, alto + 2, z0], teja);
  m.cuad([x1 + 0.4, alto - 0.1, z1], [x1 + 0.4, alto - 0.1, z0], [medio, alto + 2, z0], [medio, alto + 2, z1], teja);
  const puerta = PUERTAS[Math.floor(q * 97) % PUERTAS.length];
  const h = q2 < 0.5 ? -1 : 1;
  // De noche, luz en unas cuantas ventanas.
  const vidrio = (j: number) => (noche && (q * 31 + q2 * 17 + j * 0.37) % 1 < 0.6 ? LUZ : puerta);
  cara(m, lado, d - 0.08, 0, 2.3, h * 2.6 - 0.65, h * 2.6 + 0.65, puerta, 0.95);
  for (const z of [-h * 0.6, -h * 3.6]) cara(m, lado, d - 0.08, 1.1, 2.3, z - 0.6, z + 0.6, vidrio(z), noche ? 1 : 0.75);
  for (const z of [-3.6, 0, 3.6]) {
    cara(m, lado, d - 0.08, 3.5, 4.9, z - 0.6, z + 0.6, vidrio(z + 5), noche ? 1 : 0.75);
    // Geranios en el balcón.
    if (z !== 3.6 * h && casas !== 'canaria') cara(m, lado, d - 0.3, 3.2, 3.6, z - 0.75, z + 0.75, FIESTA[0], 0.95);
  }
  if (casas !== 'canaria') return;
  // Balcón de madera de lado a lado.
  const MADERA = hex('#6b4128');
  const [b0, b1] = lado > 0 ? [d - 1.1, d] : [-d, -d + 1.1];
  m.caja(b0, b1, 3, 4, -4.6, 4.6, MADERA);
  m.caja(b0, b1, 5.1, 5.35, -4.6, 4.6, MADERA);
  for (let z = -4.5; z <= 4.5; z += 3) m.caja(b0, b0 + 0.18, 4, 5.1, z - 0.09, z + 0.09, MADERA);
}

const ROJO = hex('#d4583a');
const CREMA = hex('#f1e2c4');
/**
 * Chalet de la urbanización: dos plantas en rojo teja, molduras claras en arco, rejas blancas, tejado a
 * cuatro aguas, porche de madera, seto y césped. Todos iguales; `suya` lleva piscina y pared para el letrero.
 */
export function chalet(m: Malla, lado: number, noche: boolean, suya = false, cipres = true): void {
  const d = suya ? 10 : 12.5;
  const [x0, x1] = lado > 0 ? [d, d + 9.4] : [-d - 9.4, -d];
  const alto = 6.2;
  const ventana = (z: number, y: number, arco: boolean) => {
    cara(m, lado, d - 0.05, y - 0.25, y + 1.9, z - 1.05, z + 1.05, CREMA, 1);
    if (arco) cara(m, lado, d - 0.05, y + 1.9, y + 2.2, z - 0.7, z + 0.7, CREMA, 1);
    cara(m, lado, d - 0.1, y, y + 1.6, z - 0.75, z + 0.75, noche ? LUZ : hex('#5f7480'), 1);
    for (let k = -0.6; k < 0.7; k += 0.3) cara(m, lado, d - 0.15, y, y + 1.6, z + k - 0.035, z + k + 0.035, RAYA, 1);
  };
  m.caja(x0, x1, -0.8, alto, -4.6, 4.6, ROJO);
  m.caja(x0 - 0.05, x1 + 0.05, -0.8, 0.7, -4.65, 4.65, hex('#d9c8a4'));
  m.caja(x0 - 0.25, x1 + 0.25, alto, alto + 0.25, -4.85, 4.85, CREMA);
  cuatroAguas(m, x0 - 0.7, x1 + 0.7, alto + 0.25, -5.3, 5.3, 2.3, TEJA);
  for (const z of [-2.4, 2.4]) ventana(z, 3.8, true);
  ventana(-3, 1.1, false);
  if (!suya) for (const x of [x0 + 2.4, x1 - 2.4]) {
    hueco(m, x - 1, x + 1, 3.55, 5.7, 4.66, CREMA);
    hueco(m, x - 0.7, x + 0.7, 3.8, 5.4, 4.7, noche ? LUZ : hex('#5f7480'));
  }
  // Porche con postes de madera y su tejadillo.
  const MADERA = hex('#7a5030');
  const f = lado * (d - 1.6);
  for (const z of [-0.4, 4.2]) m.caja(f - 0.13, f + 0.13, -0.5, 2.7, z - 0.13, z + 0.13, MADERA);
  const [p, q] = lado > 0 ? [f - 0.4, lado * d] : [lado * d, f + 0.4];
  m.caja(p, q, 2.65, 2.85, -0.8, 4.6, MADERA);
  if (lado > 0) m.cuad([p, 2.85, -0.9], [p, 2.85, 4.7], [q, 3.4, 4.7], [q, 3.4, -0.9], TEJA);
  else m.cuad([q, 2.85, 4.7], [q, 2.85, -0.9], [p, 3.4, -0.9], [p, 3.4, 4.7], TEJA);
  cara(m, lado, d - 0.08, 0, 2.2, 1, 2.8, noche ? LUZ : NEGRO, 1.2);
  // Césped, seto, cancela y un ciprés.
  const cesped = (z0: number, z1: number) => {
    const [a, b] = lado > 0 ? [7.5, d + 10] : [-d - 10, -7.5];
    m.cuad([a, -0.06, z1], [b, -0.06, z1], [b, -0.06, z0], [a, -0.06, z0], hex('#6fae4a'), 1);
    m.caja(lado * 7.9 - 0.4, lado * 7.9 + 0.4, -0.5, suya ? 0.75 : 1.25, z0, z1 - 2.4, hex('#3f6f3c'));
    m.caja(lado * 7.9 - 0.08, lado * 7.9 + 0.08, -0.3, 1.1, z1 - 2.3, z1 - 0.2, POSTE);
  };
  cesped(-6, suya ? 18 : 6);
  if (cipres) m.copa(lado * 9.4, 1.4, -4.9, 0.8, 1.6, 4.4, CIPRES);
  if (!suya) return;
  // La piscina, con su bordillo y una tumbona.
  const [a, b] = lado > 0 ? [9.3, 15.5] : [-15.5, -9.3];
  m.caja(a - 0.6, b + 0.6, -0.3, 0.12, 6.4, 16.6, CREMA);
  m.cuad([a, 0.16, 16], [b, 0.16, 16], [b, 0.16, 7], [a, 0.16, 7], AGUA, 1.08);
  for (let k = 0; k < 4; k++) m.cuad([a + 1 + k * 1.2, 0.18, 9 + k * 1.7], [a + 2.2 + k * 1.2, 0.18, 9 + k * 1.7], [a + 2.2 + k * 1.2, 0.18, 8.8 + k * 1.7], [a + 1 + k * 1.2, 0.18, 8.8 + k * 1.7], NIEVE, 1);
  // Al fondo: más cerca, la sombrilla taparía el letrero.
  const t = lado * 22.5;
  m.caja(t - 0.45, t + 0.45, 0.2, 0.4, 9, 11.6, POSTE);
  torre(m, t, 13.4, 0.08, 0.08, -0.2, 2.5, POSTE, 4);
  m.copa(t, 2.3, 13.4, 1.6, 0, 0.7, FIESTA[1], 8);
}

/** Lo que crece en cada paisaje y no es un árbol corriente. */
export function flamenco(m: Malla, x: number, y: number, z: number, come: boolean): void {
  const [ROSA, FUERTE] = [hex('#f4a3a8'), hex('#e8707c')];
  for (const k of [-0.12, 0.12]) m.caja(x + k - 0.05, x + k + 0.05, y - 0.4, y + 1.1, z - 0.05, z + 0.05, FUERTE);
  m.caja(x - 0.35, x + 0.35, y + 1.1, y + 1.75, z - 0.6, z + 0.6, ROSA);
  m.caja(x - 0.3, x + 0.3, y + 1.3, y + 1.7, z + 0.6, z + 1, FUERTE);
  if (come) m.caja(x - 0.1, x + 0.1, y + 0.1, y + 1.5, z - 0.8, z - 0.6, ROSA);
  else {
    m.caja(x - 0.1, x + 0.1, y + 1.5, y + 2.9, z - 0.75, z - 0.55, ROSA);
    m.caja(x - 0.15, x + 0.15, y + 2.8, y + 3.1, z - 1.1, z - 0.55, ROSA);
    m.caja(x - 0.08, x + 0.08, y + 2.6, y + 2.9, z - 1.3, z - 1.1, NEGRO);
  }
}
export { AGUA, GRANITO, LAVA, MAR, PALMA };
