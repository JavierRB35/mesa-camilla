/**
 * Los ocho cacharros con quien los lleva, y todo lo que se mueve por la pista. Miran hacia −z, con el
 * suelo en y = 0. Son nuestros: trastos de casa con ruedas.
 */
import { type Color, FIESTA, hex, LUZ, Malla, NEGRO, NIEVE, RAYA, TRONCO, type V } from '../autobus/formas';
import { torre } from '../autobus/piezas';
import type { Suelto } from './motor';
import type { Estorbo } from './pista';
import { TRASTOS } from './trastos';

const PIEL = [hex('#e0a982'), hex('#c98f68')];
const CREMA = hex('#f6e8c9');
const CROMO = hex('#d5d3cc');
const PELO = hex('#4a3528');
const BLANCO = hex('#fbf7ee');
const SOMBRA = hex('#4c4a4f');

/** Bola de `n` gajos y `k` pisos; el color, por gajo y piso. */
function bola(m: Malla, x: number, y: number, z: number, r: number, c: (i: number, j: number) => Color, n = 8, k = 5): void {
  const p = (i: number, j: number): V => {
    const [a, b] = [(i / n) * Math.PI * 2, (j / k) * Math.PI];
    return [x + Math.sin(b) * Math.cos(a) * r, y - Math.cos(b) * r, z - Math.sin(b) * Math.sin(a) * r];
  };
  for (let i = 0; i < n; i++)
    for (let j = 0; j < k; j++) {
      if (!j) m.tri(p(i, 0), p(i + 1, 1), p(i, 1), c(i, j));
      else if (j === k - 1) m.tri(p(i, j), p(i + 1, j), p(i, k), c(i, j));
      else m.cuad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), c(i, j));
    }
}
/** Rueda de lado, de ocho caras. */
function rueda(m: Malla, l: number, x: number, z: number, r = 0.42): void {
  const [x0, x1] = [x, x + l * 0.3];
  const p = (q: number, j: number): V => [q, r + Math.sin((j / 8) * Math.PI * 2) * r, z + Math.cos((j / 8) * Math.PI * 2) * r];
  for (let j = 0; j < 8; j++) {
    if (l > 0) {
      m.cuad(p(x0, j), p(x1, j), p(x1, j + 1), p(x0, j + 1), NEGRO);
      m.tri([x1, r, z], p(x1, j + 1), p(x1, j), j % 2 ? CROMO : NEGRO, 0.95);
    } else {
      m.cuad(p(x1, j), p(x0, j), p(x0, j + 1), p(x1, j + 1), NEGRO);
      m.tri([x1, r, z], p(x1, j), p(x1, j + 1), j % 2 ? CROMO : NEGRO, 0.95);
    }
  }
}
/** Medio cilindro tumbado, a lo largo de z. */
function tumbado(m: Malla, y: number, r: number, z0: number, z1: number, c: (j: number) => Color, n = 10): void {
  const p = (j: number, z: number): V => [Math.cos((j / n) * Math.PI * 2) * r, y + Math.sin((j / n) * Math.PI * 2) * r, z];
  for (let j = 0; j < n; j++) {
    m.cuad(p(j, z1), p(j, z0), p(j + 1, z0), p(j + 1, z1), c(j));
    m.tri([0, y, z1], p(j, z1), p(j + 1, z1), c(j), 0.95);
    m.tri([0, y, z0], p(j + 1, z0), p(j, z0), c(j), 0.95);
  }
}
/** Quien conduce: tronco, brazos hacia delante, cabeza y algo en la cabeza. */
function piloto(m: Malla, y: number, z: number, ropa: Color, piel: Color, gorro: 'mono' | 'ducha' | 'boina' | 'panuelo' | 'chistera' | 'paja' | 'visera' | 'marinero'): void {
  m.caja(-0.42, 0.42, y, y + 0.8, z - 0.25, z + 0.25, ropa);
  for (const l of [-1, 1]) m.caja(l * 0.5 - 0.1, l * 0.5 + 0.1, y + 0.4, y + 0.65, z - 0.75, z + 0.1, ropa);
  m.caja(-0.3, 0.3, y + 0.84, y + 1.42, z - 0.28, z + 0.28, piel);
  const c = y + 1.36;
  if (gorro === 'mono') {
    m.caja(-0.34, 0.34, c - 0.3, c + 0.14, z - 0.2, z + 0.33, hex('#d9d4cc'));
    bola(m, 0, c + 0.32, z + 0.12, 0.24, () => hex('#c9c3ba'), 6, 4);
  } else if (gorro === 'ducha') bola(m, 0, c + 0.05, z, 0.42, (i) => (i % 2 ? BLANCO : hex('#8fd0ee')), 8, 4);
  else if (gorro === 'boina') {
    m.caja(-0.32, 0.32, c - 0.2, c + 0.04, z - 0.1, z + 0.31, PELO);
    torre(m, 0.05, z, 0.46, 0.4, c + 0.02, c + 0.17, NEGRO, 8);
    m.caja(0.02, 0.08, c + 0.16, c + 0.28, z - 0.03, z + 0.03, NEGRO);
  } else if (gorro === 'panuelo') {
    m.caja(-0.33, 0.33, c - 0.36, c + 0.14, z - 0.22, z + 0.33, FIESTA[1]);
    m.tri([-0.3, c - 0.36, z + 0.36], [0.3, c - 0.36, z + 0.36], [0, c + 0.1, z + 0.36], RAYA, 1);
  } else if (gorro === 'chistera') {
    m.caja(-0.32, 0.32, c - 0.3, c + 0.02, z - 0.1, z + 0.31, PELO);
    torre(m, 0, z, 0.5, 0.5, c, c + 0.07, NEGRO, 8);
    torre(m, 0, z, 0.31, 0.34, c + 0.07, c + 0.62, NEGRO, 8);
    torre(m, 0, z, 0.33, 0.33, c + 0.08, c + 0.2, FIESTA[0], 8);
  } else if (gorro === 'paja') {
    m.caja(-0.32, 0.32, c - 0.3, c + 0.02, z - 0.1, z + 0.31, PELO);
    torre(m, 0, z, 0.66, 0.62, c, c + 0.07, hex('#e6c25f'), 9);
    torre(m, 0, z, 0.34, 0.26, c + 0.07, c + 0.36, hex('#dab452'), 8);
  } else if (gorro === 'visera') {
    m.caja(-0.33, 0.33, c - 0.32, c + 0.02, z - 0.1, z + 0.32, hex('#8a4a22'));
    m.caja(-0.33, 0.33, c, c + 0.2, z - 0.3, z + 0.3, BLANCO);
    m.caja(-0.3, 0.3, c, c + 0.06, z - 0.62, z - 0.3, FIESTA[0]);
  } else {
    m.caja(-0.32, 0.32, c - 0.25, c + 0.02, z - 0.1, z + 0.31, PELO);
    torre(m, 0, z, 0.4, 0.46, c, c + 0.24, BLANCO, 8);
    torre(m, 0, z, 0.41, 0.42, c, c + 0.09, hex('#1f4f9e'), 8);
  }
}

/** Un cacharro, con su sombra pintada en el suelo. */
export function cacharro(cual: number): Malla {
  const m = new Malla(1200);
  const c = hex(TRASTOS[cual].color);
  const osc: Color = [c[0] * 0.72, c[1] * 0.72, c[2] * 0.72];
  m.cuad([-1.55, 0.04, 1.85], [1.2, 0.04, 1.85], [1.2, 0.04, -1.6], [-1.55, 0.04, -1.6], SOMBRA, 1);
  for (const l of [-1, 1]) for (const z of [-1.05, 1.1]) rueda(m, l, l * 0.92, z);
  m.caja(-0.9, 0.9, 0.3, 0.5, -1.5, 1.6, NEGRO);
  switch (cual) {
    case 0:
      // Mesa camilla: faldas con vuelo, tapete y un brasero humeante no, que quema.
      for (let j = 0; j < 12; j++) {
        const p = (k: number, r: number, y: number): V => [Math.cos((k / 12) * Math.PI * 2) * r, y, -0.45 - Math.sin((k / 12) * Math.PI * 2) * r];
        m.cuad(p(j, 1.28, 0.32), p(j + 1, 1.28, 0.32), p(j + 1, 1.02, 1.12), p(j, 1.02, 1.12), j % 2 ? c : osc);
        m.tri(p(j, 1.02, 1.12), p(j + 1, 1.02, 1.12), [0, 1.12, -0.45], CREMA, 1);
        m.tri(p(j, 0.99, 1.13), p(j + 0.5, 1.12, 0.86), p(j + 1, 0.99, 1.13), CREMA, 1);
      }
      torre(m, 0.45, -0.7, 0.13, 0.2, 1.13, 1.4, BLANCO, 6);
      m.caja(-0.62, 0.62, 0.5, 0.75, 0.55, 1.6, c);
      for (const x of [-0.55, 0.55]) m.caja(x - 0.08, x + 0.08, 0.5, 1.75, 1.45, 1.6, TRONCO);
      for (const y of [1.15, 1.5]) m.caja(-0.55, 0.55, y, y + 0.16, 1.47, 1.58, TRONCO);
      piloto(m, 0.75, 1.05, hex('#6d5a86'), PIEL[0], 'mono');
      break;
    case 1:
      // Bañera con espuma, patas doradas y grifo.
      for (let j = 0; j < 12; j++) {
        const p = (k: number, r: number, y: number): V => [Math.cos((k / 12) * Math.PI * 2) * r * 0.72, y, -Math.sin((k / 12) * Math.PI * 2) * r * 1.08];
        m.cuad(p(j, 1.35, 0.5), p(j + 1, 1.35, 0.5), p(j + 1, 1.68, 1.35), p(j, 1.68, 1.35), c);
        m.cuad(p(j, 1.68, 1.35), p(j + 1, 1.68, 1.35), p(j + 1, 1.45, 1.35), p(j, 1.45, 1.35), BLANCO, 1);
        m.tri(p(j, 1.45, 1.3), p(j + 1, 1.45, 1.3), [0, 1.34, 0], NIEVE, 1.05);
      }
      for (const [x, z, r] of [[-0.45, -0.7, 0.32], [0.4, -0.9, 0.28], [0.1, -0.5, 0.26], [0.55, 0.9, 0.24], [-0.6, 0.8, 0.27]]) bola(m, x, 1.4, z, r, () => BLANCO, 6, 4);
      m.caja(-0.07, 0.07, 1.3, 1.8, -1.72, -1.58, hex('#e3b04b'));
      m.caja(-0.07, 0.07, 1.7, 1.84, -1.72, -1.2, hex('#e3b04b'));
      piloto(m, 1, 0.35, PIEL[1], PIEL[1], 'ducha');
      break;
    case 2:
      // Nevera tumbada, con la puerta hacia arriba.
      m.caja(-1, 1, 0.5, 1.25, -1.7, 1.75, c);
      m.caja(-0.96, 0.96, 1.25, 1.36, -1.66, -0.35, BLANCO);
      m.caja(-0.96, 0.96, 1.25, 1.36, 0.95, 1.7, BLANCO);
      m.caja(0.68, 0.8, 1.36, 1.5, -1.4, -0.6, CROMO);
      m.caja(0.68, 0.8, 1.36, 1.5, 1.1, 1.5, CROMO);
      m.cuad([-0.75, 0.62, 1.77], [0.75, 0.62, 1.77], [0.75, 1.12, 1.77], [-0.75, 1.12, 1.77], osc, 1);
      for (let y = 0.7; y < 1.1; y += 0.14) m.cuad([-0.68, y, 1.79], [0.68, y, 1.79], [0.68, y + 0.05, 1.79], [-0.68, y + 0.05, 1.79], NEGRO, 1);
      piloto(m, 0.95, 0.3, hex('#3f6b8a'), PIEL[0], 'boina');
      break;
    case 3:
      // Sofá de tres plazas, con sus orejeras y cojines.
      m.caja(-1.15, 1.15, 0.45, 0.85, -1.3, 1.5, osc);
      for (const x of [-0.56, 0.56]) m.caja(x - 0.52, x + 0.52, 0.85, 1.08, -1.25, 0.95, c);
      for (const l of [-1, 1]) m.caja(l * 1.2 - 0.2, l * 1.2 + 0.2, 0.45, 1.4, -1.3, 1.5, c);
      m.caja(-1.05, 1.05, 0.85, 1.75, 1.05, 1.5, c);
      m.caja(-0.95, -0.4, 1.08, 1.55, 0.75, 1.05, FIESTA[1]);
      m.caja(0.4, 0.95, 1.08, 1.55, 0.75, 1.05, FIESTA[0]);
      piloto(m, 1.08, 0.2, hex('#b8452f'), PIEL[1], 'panuelo');
      break;
    case 4:
      // Piano de pared, con el teclado por detrás.
      m.caja(-1.1, 1.1, 0.5, 1.75, -1.7, -0.75, c);
      m.caja(-1.16, 1.16, 1.75, 1.86, -1.76, -0.7, osc);
      m.caja(-1.1, 1.1, 0.95, 1.1, -0.75, -0.15, osc);
      for (let k = 0; k < 10; k++) m.caja(-1 + k * 0.2, -0.82 + k * 0.2, 1.1, 1.15, -0.7, -0.2, k % 3 === 1 ? NEGRO : BLANCO);
      m.caja(-0.55, 0.55, 0.5, 0.8, 0.35, 1.45, osc);
      for (const l of [-1, 1]) m.caja(l * 1 - 0.1, l * 1 + 0.1, 0.45, 0.75, -0.8, 1.6, c);
      m.caja(-1.1, 1.1, 0.45, 0.8, 1.45, 1.65, c);
      piloto(m, 0.8, 0.85, NEGRO, PIEL[0], 'chistera');
      break;
    case 5:
      // Barril tumbado, con sus aros.
      tumbado(m, 1.02, 0.86, -1.6, 1.6, (j) => (j % 2 ? c : osc));
      for (const z of [-1.2, -0.1, 1]) tumbado(m, 1.02, 0.9, z, z + 0.2, () => hex('#5a4636'));
      m.caja(-0.12, 0.12, 0.9, 1.14, 1.6, 1.9, TRONCO);
      piloto(m, 1.5, 0.3, hex('#4f7f9a'), PIEL[1], 'paja');
      break;
    case 6:
      // Carrito de los helados: toldo a rayas y cucurucho delante.
      m.caja(-1, 1, 0.5, 1.4, -1.6, 0, BLANCO);
      m.caja(-1.02, 1.02, 0.75, 1.1, -1.62, 0.02, c);
      m.caja(-0.8, 0.8, 0.5, 0.85, 0, 1.6, c);
      for (const [x, k] of [[-0.55, hex('#f7e3b0')], [0, hex('#7b4a2e')], [0.55, hex('#e2483d')]] as [number, Color][]) bola(m, x, 1.45, -0.8, 0.27, () => k, 6, 4);
      m.copa(0, 1.15, -1.95, 0.24, 0.65, 0.05, hex('#dba45a'), 6);
      bola(m, 0, 1.3, -1.95, 0.27, () => BLANCO, 6, 4);
      for (const x of [-0.9, 0.9]) m.caja(x - 0.04, x + 0.04, 0.8, 2.9, 1.35, 1.43, CROMO);
      for (let k = 0; k < 6; k++) {
        const [a, b] = [-1.2 + k * 0.4, -0.8 + k * 0.4];
        m.cuad([a, 2.62, 1.75], [b, 2.62, 1.75], [b, 2.95, 1.1], [a, 2.95, 1.1], k % 2 ? c : BLANCO, 1.05);
        m.cuad([b, 2.62, 1.75], [a, 2.62, 1.75], [a, 2.4, 1.78], [b, 2.4, 1.78], k % 2 ? c : BLANCO, 0.8);
        m.cuad([a, 2.4, 1.78], [b, 2.4, 1.78], [b, 2.62, 1.76], [a, 2.62, 1.76], k % 2 ? c : BLANCO, 1);
      }
      piloto(m, 0.85, 0.75, BLANCO, PIEL[0], 'visera');
      break;
    default: {
      // Barca de pesca con su franja y el remo.
      const borda: [number, number][] = [[-2, 0.05], [-1.2, 0.72], [-0.2, 1.05], [0.9, 1.08], [1.75, 0.8]];
      for (let k = 0; k < borda.length - 1; k++) {
        const [[z0, a], [z1, b]] = [borda[k], borda[k + 1]];
        for (const l of [-1, 1]) {
          const lado = (y0: number, y1: number, f0: number, f1: number, t: Color) => {
            const q: [V, V, V, V] = [[l * a * f0, y0, z0], [l * b * f0, y0, z1], [l * b * f1, y1, z1], [l * a * f1, y1, z0]];
            if (l > 0) m.cuad(q[1], q[0], q[3], q[2], t);
            else m.cuad(q[0], q[1], q[2], q[3], t);
          };
          lado(0.4, 1.1, 0.7, 0.98, c);
          lado(1.1, 1.35, 0.98, 1.06, BLANCO);
        }
        m.cuad([-b * 0.9, 1, z1], [b * 0.9, 1, z1], [a * 0.9, 1, z0], [-a * 0.9, 1, z0], hex('#b98a56'), 1);
      }
      m.cuad([-0.56, 0.4, 1.75], [0.56, 0.4, 1.75], [0.84, 1.35, 1.78], [-0.84, 1.35, 1.78], c, 1);
      m.cuad([-0.8, 1.12, 1.8], [0.8, 1.12, 1.8], [0.84, 1.36, 1.8], [-0.84, 1.36, 1.8], BLANCO, 1);
      m.caja(-0.8, 0.8, 1.1, 1.24, 0.55, 0.95, TRONCO);
      piloto(m, 1.1, 0.35, BLANCO, PIEL[1], 'marinero');
    }
  }
  return m;
}

/** Lo que rueda, vuela o está plantado. */
export function suelto(que: Suelto['que'] | 'cartelI' | 'guardia' | 'sirena' | 'paella' | 'abanico' | 'cesta' | Estorbo | 'estrella'): Malla {
  const m = new Malla(900);
  const BARRO = hex('#efe2c8');
  switch (que) {
    case 'botijo':
      // Alrededor de su centro: rueda.
      bola(m, 0, 0, 0, 0.85, (_, j) => (j === 2 ? hex('#dfceae') : BARRO), 9, 5);
      m.caja(-0.13, 0.13, 0.75, 1.3, -0.13, 0.13, BARRO);
      m.caja(-0.5, 0.5, 1.2, 1.38, -0.11, 0.11, BARRO);
      m.caja(0.5, 1, 0.45, 0.68, -0.12, 0.12, hex('#c9744a'));
      break;
    case 'banderilla':
      m.caja(-0.07, 0.07, -0.07, 0.07, -1.5, 1.6, TRONCO);
      for (let k = 0; k < 6; k++) m.caja(-0.24, 0.24, -0.24, 0.24, -0.85 + k * 0.4, -0.55 + k * 0.4, [FIESTA[0], FIESTA[1]][k % 2]);
      m.copa(0, 0, -1.6, 0.14, 0.1, 0.1, CROMO, 4);
      break;
    case 'charco':
      for (const [r, y, c] of [[2, 0.05, hex('#7b1f3a')], [1.35, 0.07, hex('#a53357')]] as [number, number, Color][])
        for (let j = 0; j < 10; j++) {
          const p = (k: number): V => [Math.cos((k / 10) * Math.PI * 2) * r * (k % 2 ? 1 : 0.82) * 1.15, y, -Math.sin((k / 10) * Math.PI * 2) * r * (k % 2 ? 1 : 0.82)];
          m.tri(p(j), p((j + 1) % 10), [0, y, 0], c, 1);
        }
      break;
    case 'cartel':
    case 'cartelI': {
      // Obras: flecha enorme, muy creíble, hacia la cuneta.
      const l = que === 'cartel' ? 1 : -1;
      const AMBAR = hex('#f3c02b');
      for (const x of [-1.3, 1.3]) m.caja(x - 0.1, x + 0.1, 0, 1.2, -0.1, 0.1, TRONCO);
      m.caja(-2.3, 2.3, 1.1, 3, -0.08, 0.08, AMBAR);
      m.caja(-2.4, 2.4, 1, 1.12, -0.1, 0.1, NEGRO);
      m.caja(-2.4, 2.4, 2.98, 3.1, -0.1, 0.1, NEGRO);
      const [x0, x1] = l > 0 ? [-1.8, 0.5] : [-0.5, 1.8];
      m.cuad([x0, 1.8, 0.1], [x1, 1.8, 0.1], [x1, 2.3, 0.1], [x0, 2.3, 0.1], NEGRO, 1);
      const punta: [V, V, V] = [[l * 0.5, 1.35, 0.1], [l * 1.9, 2.05, 0.1], [l * 0.5, 2.75, 0.1]];
      if (l > 0) m.tri(...punta, NEGRO, 1);
      else m.tri(punta[1], punta[0], punta[2], NEGRO, 1);
      break;
    }
    case 'guardia': {
      // En moto, de verde y con su tricornio.
      const VERDE = hex('#4f6b3f');
      for (const z of [-1.05, 1.05]) for (const l of [-1, 1]) rueda(m, l, 0, z, 0.52);
      m.caja(-0.3, 0.3, 0.55, 1.15, -0.95, 0.9, BLANCO);
      m.caja(-0.32, 0.32, 0.78, 0.98, -0.97, 0.92, VERDE);
      m.caja(-0.62, 0.62, 1.35, 1.47, -0.9, -0.75, NEGRO);
      m.cuad([-0.4, 1.2, -0.95], [0.4, 1.2, -0.95], [0.34, 1.95, -0.7], [-0.34, 1.95, -0.7], hex('#bcd6e2'), 1);
      for (const l of [-1, 1]) m.caja(l * 0.45 - 0.2, l * 0.45 + 0.2, 0.7, 1.2, 0.55, 1.35, BLANCO);
      m.caja(-0.42, 0.42, 1.15, 2, -0.05, 0.5, VERDE);
      for (const l of [-1, 1]) {
        m.caja(l * 0.52 - 0.12, l * 0.52 + 0.12, 1.5, 1.75, -0.75, 0.2, VERDE);
        m.caja(l * 0.42 - 0.13, l * 0.42 + 0.13, 0.55, 1.2, -0.25, 0.1, VERDE);
      }
      m.caja(-0.44, 0.44, 1.22, 1.34, -0.07, 0.52, NEGRO);
      m.caja(-0.28, 0.28, 2.04, 2.55, 0, 0.5, PIEL[0]);
      m.caja(-0.24, 0.24, 2.12, 2.2, -0.03, 0, NEGRO);
      // El tricornio: ala vuelta por detrás y copa baja.
      m.caja(-0.62, 0.62, 2.55, 2.64, -0.1, 0.62, NEGRO);
      m.caja(-0.62, 0.62, 2.6, 2.95, 0.48, 0.62, NEGRO);
      m.caja(-0.3, 0.3, 2.62, 2.9, 0.02, 0.5, NEGRO);
      break;
    }
    case 'sirena':
      bola(m, 0, 0, 0, 0.34, () => hex('#2f7df0'), 6, 4);
      break;
    case 'abuela':
      // Grande, para que se la vea venir, con delantal, moño y su escoba.
      torre(m, 0, 0, 1, 0.55, 0.15, 1.7, hex('#4b5f7c'), 8);
      m.cuad([-0.5, 0.35, 0.98], [0.5, 0.35, 0.98], [0.36, 1.6, 0.6], [-0.36, 1.6, 0.6], BLANCO, 1);
      m.caja(-0.5, 0.5, 1.7, 2.6, -0.35, 0.35, hex('#8d5a7c'));
      m.caja(-0.36, 0.36, 2.65, 3.35, -0.34, 0.34, PIEL[0]);
      m.caja(-0.42, 0.42, 2.95, 3.5, -0.42, 0.22, hex('#d9d4cc'));
      bola(m, 0, 3.7, -0.1, 0.33, () => hex('#c9c3ba'), 6, 4);
      for (const x of [-0.17, 0.17]) m.cuad([x - 0.09, 2.98, 0.36], [x + 0.09, 2.98, 0.36], [x + 0.09, 3.1, 0.36], [x - 0.09, 3.1, 0.36], NEGRO, 1);
      for (const l of [-1, 1]) m.caja(l * 0.62 - 0.13, l * 0.62 + 0.13, 1.95, 2.45, 0, 1.1, hex('#8d5a7c'));
      m.caja(-0.08, 0.08, 0.7, 3, 1.1, 1.26, TRONCO);
      m.caja(-0.95, 0.95, 0.05, 0.8, 0.95, 1.4, hex('#e6c25f'));
      m.caja(-0.97, 0.97, 0.62, 0.74, 0.93, 1.42, FIESTA[0]);
      break;
    case 'paella':
      torre(m, 0, 0, 1.9, 2.35, -0.5, 0, NEGRO, 12);
      for (let j = 0; j < 12; j++) {
        const p = (k: number): V => [Math.cos((k / 12) * Math.PI * 2) * 2.2, 0.03, -Math.sin((k / 12) * Math.PI * 2) * 2.2];
        m.tri(p(j), p(j + 1), [0, 0.1, 0], j % 2 ? hex('#f2b632') : hex('#eaa526'), 1);
        // Por debajo, que es por donde la ven los demás.
        const q = (k: number): V => [Math.cos((k / 12) * Math.PI * 2) * 1.95, -0.5, -Math.sin((k / 12) * Math.PI * 2) * 1.95];
        m.tri(q(j + 1), q(j), [0, -0.5, 0], NEGRO, 1);
      }
      for (let k = 0; k < 7; k++) {
        const a = k * 0.9;
        m.caja(Math.cos(a) * 1.5 - 0.22, Math.cos(a) * 1.5 + 0.22, 0.1, 0.3, Math.sin(a) * 1.5 - 0.14, Math.sin(a) * 1.5 + 0.14, k % 3 ? hex('#e8603a') : hex('#3f7a3f'));
      }
      for (const l of [-1, 1]) m.caja(l * 2.55 - 0.3, l * 2.55 + 0.3, -0.12, 0.05, -0.5, 0.5, FIESTA[0]);
      break;
    case 'abanico': {
      // De pie, abierto, visto por delante y por detrás.
      const n = 9;
      const p = (k: number, r: number): V => [-Math.cos((k / n) * Math.PI) * r, Math.sin((k / n) * Math.PI) * r, 0];
      for (let k = 0; k < n; k++) {
        const c = [FIESTA[0], hex('#f08bb6'), FIESTA[1]][k % 3];
        for (const [r0, r1, t] of [[0.25, 1.1, TRONCO], [1.1, 2.7, c], [2.7, 3, NEGRO]] as [number, number, Color][]) {
          m.cuad(p(k + 1, r0), p(k + 1, r1), p(k, r1), p(k, r0), t, 1);
          m.cuad(p(k, r0), p(k, r1), p(k + 1, r1), p(k + 1, r0), t, 1);
        }
      }
      break;
    }
    case 'cesta':
      torre(m, 0, 0, 0.75, 1.05, 0, 0.95, hex('#b98a4e'), 8);
      torre(m, 0, 0, 1.1, 1.1, 0.8, 1, hex('#8e6433'), 8);
      // Pañuelo de cuadros y un lazo que asoma.
      for (let j = 0; j < 8; j++) {
        const q = (k: number, r: number, y: number): V => [Math.cos((k / 8) * Math.PI * 2) * r, y, -Math.sin((k / 8) * Math.PI * 2) * r];
        m.tri(q(j, 0.95, 1.01), q(j + 1, 0.95, 1.01), [0, 1.5, 0], j % 2 ? FIESTA[0] : BLANCO, 1);
      }
      for (const l of [-1, 1]) m.caja(l * 1 - 0.07, l * 1 + 0.07, 0.9, 1.75, -0.1, 0.1, hex('#8e6433'));
      m.caja(-1.07, 1.07, 1.72, 1.88, -0.1, 0.1, hex('#8e6433'));
      break;
    case 'coche': {
      // Coche de choque, vacío, con su palo y su chispa.
      const C = hex('#c2338f');
      m.caja(-1.2, 1.2, 0.1, 0.55, -1.7, 1.7, NEGRO);
      m.caja(-1, 1, 0.55, 1.05, -1.5, 1.3, C);
      m.caja(-0.75, 0.75, 1.05, 1.55, 0.6, 1.2, C);
      m.caja(-0.75, 0.75, 1.05, 1.3, -1.45, -0.7, FIESTA[1]);
      m.caja(0.75, 0.83, 1, 4.1, 1.05, 1.13, CROMO);
      m.copa(0.79, 4.1, 1.09, 0.3, 0.2, 0.3, FIESTA[1], 5);
      break;
    }
    case 'bola':
      bola(m, 0, 0, 0, 1.55, (i, j) => ((i + j) % 3 ? NIEVE : hex('#cfd8e6')), 9, 6);
      break;
    case 'pelota':
      bola(m, 0, 0, 0, 1.6, (i) => [FIESTA[0], BLANCO, FIESTA[2], BLANCO, FIESTA[1], BLANCO][i % 6], 12, 6);
      break;
    case 'farol':
      // Un farolillo gigante que se ha caído.
      torre(m, 0, 0, 0.5, 0.5, 0, 0.18, NEGRO, 8);
      torre(m, 0, 0, 0.6, 1.25, 0.18, 1, FIESTA[0], 10);
      torre(m, 0, 0, 1.25, 1.25, 1, 1.5, BLANCO, 10);
      torre(m, 0, 0, 1.25, 0.6, 1.5, 2.3, FIESTA[0], 10);
      torre(m, 0, 0, 0.5, 0.5, 2.3, 2.5, NEGRO, 8);
      break;
    case 'muneco':
      bola(m, 0, 0.85, 0, 1.05, () => NIEVE, 8, 5);
      bola(m, 0, 2.15, 0, 0.72, () => BLANCO, 8, 5);
      torre(m, 0, 0, 0.76, 0.7, 1.55, 1.8, FIESTA[0], 8);
      for (const x of [-0.24, 0.24]) m.caja(x - 0.07, x + 0.07, 2.25, 2.4, 0.62, 0.74, NEGRO);
      m.caja(-0.08, 0.08, 2.02, 2.18, 0.65, 1.25, hex('#f08a24'));
      torre(m, 0, 0, 0.75, 0.75, 2.75, 2.84, NEGRO, 8);
      torre(m, 0, 0, 0.45, 0.45, 2.84, 3.4, NEGRO, 8);
      break;
    case 'paja':
      tumbado(m, 1.1, 1.1, -1, 1, (j) => (j % 2 ? hex('#e6c25f') : hex('#d3aa48')), 12);
      break;
    case 'castillo': {
      const A = hex('#dfc07f');
      m.caja(-1.1, 1.1, 0, 0.9, -1.1, 1.1, A);
      for (const x of [-1.05, 1.05]) for (const z of [-1.05, 1.05]) {
        torre(m, x, z, 0.5, 0.42, 0, 1.5, hex('#e6ca8c'), 7);
        m.copa(x, 1.5, z, 0.5, 0, 0.6, A, 7);
      }
      torre(m, 0, 0, 0.55, 0.45, 0.9, 2.1, hex('#e6ca8c'), 7);
      m.caja(-0.04, 0.04, 2.1, 3, -0.04, 0.04, TRONCO);
      m.tri([0.04, 2.6, 0], [0.75, 2.8, 0], [0.04, 3, 0], FIESTA[0], 1);
      m.tri([0.75, 2.8, 0], [0.04, 2.6, 0], [0.04, 3, 0], FIESTA[0], 1);
      break;
    }
    case 'estrella':
      m.copa(0, 0, 0, 0.32, 0.3, 0.3, LUZ, 4);
      break;
    case 'vaca':
      break;
  }
  return m;
}
export type Dibujable = Parameters<typeof suelto>[0];
