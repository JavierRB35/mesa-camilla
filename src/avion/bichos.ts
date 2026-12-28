/** Lo que vuela, lo que se cruza por la pista y los polizones que toman el avión. Miran hacia −z; en metros. */
import { type Color, FIESTA, hex, Malla, mezcla, NEGRO, RAYA, type V } from '../autobus/formas';
import { cupula, torre } from '../autobus/piezas';
import { persona } from '../autobus/malla';
import { ciclista } from '../autobus/urbe';
import type { Cruza } from './ciudades';

const BLANCO = hex('#f7f5ef');
const con = (m: Malla, marco: (p: V) => V, pinta: () => void) => {
  const antes = m.marco;
  m.marco = antes ? (p) => antes(marco(p)) : marco;
  pinta();
  m.marco = antes;
};
const grande = (o: Malla, g: number): Malla => {
  o.cambia(([x, y, z]) => [x * g, y * g, z * g], (_p, c) => c);
  return o;
};

/** Ganso sin alas; las alas van aparte para que las bata. */
export function ganso(): { cuerpo: Malla; ala: Malla } {
  const m = new Malla(300);
  torre(m, 0, 0, 0, 0, 0, 0, BLANCO, 3);
  const cuerpo: [number, number, number][] = [[-1.5, 0.3, 0.1], [-0.8, 0.75, 0], [0.6, 0.8, 0], [1.8, 0.2, 0.25]];
  for (let k = 0; k < 3; k++)
    for (let j = 0; j < 6; j++) {
      const p = (q: number, [z, r, y]: [number, number, number]): V => [Math.cos((q / 6) * 6.283) * r, y + Math.sin((q / 6) * 6.283) * r, z];
      m.cuad(p(j, cuerpo[k + 1]), p(j, cuerpo[k]), p(j + 1, cuerpo[k]), p(j + 1, cuerpo[k + 1]), j > 2 ? hex('#cfc6b4') : BLANCO);
    }
  m.caja(-0.18, 0.18, 0, 0.36, -3.1, -1.3, BLANCO);
  m.caja(-0.32, 0.32, 0, 0.62, -3.7, -3, BLANCO);
  m.caja(-0.16, 0.16, 0.08, 0.3, -4.3, -3.7, hex('#f08a24'));
  for (const l of [-1, 1]) m.caja(l * 0.33 - 0.04, l * 0.33 + 0.04, 0.34, 0.5, -3.5, -3.34, NEGRO);
  const ala = new Malla(24);
  const q: [V, V, V, V] = [[0.5, 0, 0.7], [3.6, 0, 0.9], [3.2, 0, -0.1], [0.5, 0, -0.7]];
  ala.cuad(...q, BLANCO, 1);
  ala.cuad(q[3], q[2], q[1], q[0], hex('#b9b2a4'), 1);
  ala.tri(q[1], [4.3, 0, 0.7], q[2], hex('#6b655c'), 1);
  ala.tri(q[2], [4.3, 0, 0.7], q[1], hex('#6b655c'), 1);
  return { cuerpo: grande(m, 1.25), ala: grande(ala, 1.25) };
}

/** Globo de rayas con su cesta. */
export function globo(k: number): Malla {
  const m = new Malla(700);
  const C = [[FIESTA[0], BLANCO], [FIESTA[2], FIESTA[1]], [FIESTA[3], BLANCO], [hex('#8a5fb0'), FIESTA[1]]][k % 4];
  const P: [number, number][] = [[-12, 2.4], [-7, 6], [0, 9.4], [6, 10], [12, 7.6], [15.6, 3.6], [16.8, 0.1]];
  const n = 12;
  for (let i = 0; i < P.length - 1; i++)
    for (let j = 0; j < n; j++) {
      const p = (q: number, [y, r]: [number, number]): V => [Math.cos((q / n) * 6.283) * r, y, -Math.sin((q / n) * 6.283) * r];
      m.cuad(p(j, P[i]), p(j + 1, P[i]), p(j + 1, P[i + 1]), p(j, P[i + 1]), C[j % 2]);
    }
  m.caja(-1.6, 1.6, -18.5, -16, -1.6, 1.6, hex('#a9764a'));
  for (const [x, z] of [[-1.5, -1.5], [1.5, 1.5], [-1.5, 1.5], [1.5, -1.5]]) m.caja(x - 0.08, x + 0.08, -16, -11.6, z - 0.08, z + 0.08, NEGRO);
  m.caja(-0.5, 0.5, -16.4, -14.6, -0.5, 0.5, FIESTA[k % 4]);
  m.caja(-0.4, 0.4, -14.6, -13.8, -0.4, 0.4, hex('#e0a982'));
  return m;
}

/** Bola de nube de caras planas: blanca arriba y azulada por debajo. */
function bola(m: Malla, x: number, y: number, z: number, r: number, alto: number, arriba: Color, abajo: Color, n = 7): void {
  const F = [-0.42, 0.15, 0.68, 1];
  const p = (j: number, f: number): V => {
    const w = Math.sqrt(Math.max(0, 1 - f * f)) * (1 + 0.08 * Math.sin(j * 2.4));
    return [x + Math.cos((j / n) * 6.283) * r * w, y + f * alto, z - Math.sin((j / n) * 6.283) * r * w];
  };
  for (let f = 0; f < 3; f++)
    for (let j = 0; j < n; j++) {
      const c = mezcla(abajo, arriba, [0.35, 0.8, 1][f]);
      if (f === 2) m.tri(p(j, F[f]), p(j + 1, F[f]), [x, y + alto, z], c);
      else m.cuad(p(j, F[f]), p(j + 1, F[f]), p(j + 1, F[f + 1]), p(j, F[f + 1]), c);
    }
  for (let j = 0; j < n; j++) m.tri(p(j + 1, F[0]), p(j, F[0]), [x, y - alto * 0.5, z], abajo, 0.96);
}
export function nube(k: number, negra = false): Malla {
  const m = new Malla(1200);
  const [a, b] = negra ? [hex('#6d7286'), hex('#474b5e')] : [hex('#ffffff'), hex('#c3d3e6')];
  const B = [
    [[0, 3, 0, 22, 19], [-24, -2, 4, 17, 12], [24, -1, -3, 19, 14], [9, 9, 8, 14, 14]],
    [[0, 0, 0, 20, 14], [19, 5, 4, 21, 20], [-20, -4, -2, 15, 9], [40, -3, 0, 14, 10]],
    [[0, 0, 0, 17, 11], [-15, 5, 3, 19, 18], [17, -2, 2, 14, 9]],
  ][k % 3];
  for (const [x, y, z, r, h] of B) bola(m, x, y, z, r, h, a, b);
  return m;
}
export function rayo(): Malla {
  const m = new Malla(40);
  const P: [number, number][] = [[2, 0], [-6, -16], [1, -18], [-9, -38], [0, -40], [-7, -62]];
  for (let k = 0; k < 5; k++) for (const l of [1, -1]) {
    const w = 1.7 - k * 0.28;
    const q: [V, V, V, V] = [[P[k + 1][0] - w, P[k + 1][1], 0], [P[k + 1][0] + w, P[k + 1][1], 0], [P[k][0] + w, P[k][1], 0], [P[k][0] - w, P[k][1], 0]];
    if (l > 0) m.cuad(...q, [255, 250, 190], 1);
    else m.cuad(q[1], q[0], q[3], q[2], [255, 250, 190], 1);
  }
  return m;
}
/** Avioneta de playa; la pancarta va detrás, con su letrero. */
export function avioneta(): Malla {
  const m = new Malla(200);
  m.caja(-1, 1, -1, 1.1, -5, 3, FIESTA[1]);
  m.caja(-0.5, 0.5, -0.4, 0.8, 3, 7, FIESTA[1]);
  m.caja(-9, 9, 1.4, 1.8, -3.4, -0.6, FIESTA[3]);
  m.caja(-3, 3, 0.4, 0.6, 5.6, 7.2, FIESTA[3]);
  m.caja(-0.15, 0.15, 0.6, 3.2, 5.6, 7.2, FIESTA[0]);
  m.caja(-0.9, 0.9, 0.2, 1.12, -4, -2, hex('#33485a'));
  for (const l of [-1, 1]) m.caja(l * 1.4 - 0.2, l * 1.4 + 0.2, -2.4, -1.2, -3, -2, NEGRO);
  m.caja(-0.05, 0.05, 0.1, 0.2, 7, 15, NEGRO);
  return m;
}
export function ovni(): Malla {
  const m = new Malla(400);
  torre(m, 0, 0, 3, 11, -2.4, 0, hex('#8f9bb0'), 14);
  torre(m, 0, 0, 11, 4, 0, 2.6, hex('#c3cbd8'), 14);
  cupula(m, 0, 2.4, 0, 4.4, 4, 4.4, hex('#9ff0c0'), 10, 2);
  for (let k = 0; k < 8; k++) torre(m, Math.cos((k / 8) * 6.283) * 8.6, Math.sin((k / 8) * 6.283) * 8.6, 0.8, 0.8, 0.4, 1.7, k % 2 ? [255, 230, 90] : [255, 110, 160], 5);
  return m;
}
/** Barco de vela con su estela. */
export function velero(k: number): Malla {
  const m = new Malla(60);
  m.caja(-2.4, 2.4, 0, 2.6, -8, 8, [BLANCO, hex('#7c4a2c'), FIESTA[2]][k % 3]);
  m.caja(-0.2, 0.2, 2, 19, -0.4, 0, NEGRO);
  const vela = [BLANCO, hex('#f3e0b5'), FIESTA[0]][k % 3];
  for (const l of [1, -1]) {
    const q: [V, V, V] = [[0, 3.6, 8], [0, 3.6, 0], [0, 18.5, 0]];
    m.tri(l > 0 ? q[0] : q[1], l > 0 ? q[1] : q[0], q[2], vela, l > 0 ? 0.95 : 1.05);
    m.tri(l > 0 ? [0, 3.6, -1] : [0, 3.6, -7.4], l > 0 ? [0, 3.6, -7.4] : [0, 3.6, -1], [0, 16, -1], vela, l > 0 ? 0.9 : 1);
  }
  for (const l of [-1, 1]) m.tri([l * 1.6, 0.35, 8], [l * 6 + 1, 0.35, 30], [l * 6 - 1, 0.35, 30], BLANCO, 1);
  return m;
}
/** Cola de ballena saliendo del agua. */
export function ballena(): Malla {
  const m = new Malla(80);
  const c = hex('#3f5a78');
  torre(m, 0, 0, 2.6, 1, -3, 9, c, 6);
  for (const l of [-1, 1]) for (const s of [1, -1]) {
    const q: [V, V, V] = [[0, 8.6, s * 0.4], [l * 9, 13.4, s * 0.2], [l * 1.2, 11.6, s * 0.2]];
    if (l * s > 0) m.tri(q[0], q[1], q[2], c, 1);
    else m.tri(q[1], q[0], q[2], c, 1);
  }
  torre(m, 0, 0, 7, 6.4, 0, 0.5, BLANCO, 10);
  return m;
}

// ---------- Lo que se cruza por la pista ----------
const patas = (m: Malla, a: number, z0: number, z1: number, alto: number, g: number, c: Color) => {
  for (const x of [-a, a]) for (const z of [z0, z1]) m.caja(x - g, x + g, 0, alto, z - g, z + g, c);
};
const CRUZAN: Record<Cruza, () => Malla> = {
  oveja() {
    const m = new Malla(200);
    m.caja(-0.62, 0.62, 0.7, 1.7, -1, 1, BLANCO);
    m.caja(-0.5, 0.5, 1.6, 1.9, -0.8, 0.8, hex('#e9e4d6'));
    m.caja(-0.28, 0.28, 1.1, 1.75, -1.6, -0.95, NEGRO);
    patas(m, 0.38, -0.7, 0.7, 0.75, 0.1, NEGRO);
    return grande(m, 2.6);
  },
  vespa() {
    const m = new Malla(300);
    const c = hex('#7fc8b4');
    m.caja(-0.32, 0.32, 0.5, 1.15, 0.2, 1.15, c);
    m.caja(-0.3, 0.3, 0.35, 0.5, -0.7, 0.3, c);
    m.caja(-0.34, 0.34, 0.4, 1.4, -0.85, -0.7, c);
    m.caja(-0.45, 0.45, 1.4, 1.5, -0.85, -0.7, NEGRO);
    m.caja(-0.26, 0.26, 1.15, 1.28, 0.1, 1, hex('#6b4630'));
    for (const z of [-0.85, 0.8]) m.caja(-0.1, 0.1, 0, 0.55, z - 0.28, z + 0.28, NEGRO);
    con(m, ([x, y, z]) => [x, y + 0.75, z + 0.45], () => {
      m.caja(-0.3, 0.3, 0.4, 1.15, -0.2, 0.2, FIESTA[0]);
      m.caja(-0.2, 0.2, 1.2, 1.6, -0.2, 0.2, hex('#e0a982'));
      m.caja(-0.24, 0.24, 1.45, 1.75, -0.25, 0.22, BLANCO);
    });
    return grande(m, 2.8);
  },
  camello() {
    const m = new Malla(300);
    const c = hex('#c9975a');
    m.caja(-0.5, 0.5, 1.7, 2.7, -1.3, 1.3, c);
    torre(m, 0, 0.1, 0.62, 0.2, 2.6, 3.4, c, 6);
    m.caja(-0.56, 0.56, 2.1, 2.8, -0.5, 0.7, FIESTA[0]);
    m.caja(-0.2, 0.2, 2.1, 3.7, -1.9, -1.4, c);
    m.caja(-0.24, 0.24, 3.4, 3.9, -2.7, -1.5, c);
    patas(m, 0.34, -1, 1, 1.8, 0.13, mezcla(c, NEGRO, 0.2));
    return grande(m, 1.9);
  },
  taxi() {
    const m = new Malla(300);
    const c = hex('#f7c531');
    m.caja(-1, 1, 0.4, 1.05, -2.3, 2.3, c);
    m.caja(-0.86, 0.86, 1.05, 1.65, -1.1, 1.4, c);
    for (const l of [-1, 1]) m.cuad(l > 0 ? [0.88, 1.1, 1.3] : [-0.88, 1.1, -1], l > 0 ? [0.88, 1.1, -1] : [-0.88, 1.1, 1.3], l > 0 ? [0.88, 1.55, -1] : [-0.88, 1.55, 1.3], l > 0 ? [0.88, 1.55, 1.3] : [-0.88, 1.55, -1], hex('#33485a'), 1);
    m.cuad([-0.8, 1.1, 1.42], [0.8, 1.1, 1.42], [0.8, 1.55, 1.42], [-0.8, 1.55, 1.42], hex('#33485a'), 1);
    m.caja(-0.4, 0.4, 1.65, 1.95, -0.2, 0.2, BLANCO);
    for (let z = -2.2; z < 2.2; z += 0.6) for (const l of [-1, 1]) m.caja(l - 0.02, l + 0.02, 0.75, 0.95, z, z + 0.3, NEGRO);
    for (const x of [-0.9, 0.9]) for (const z of [-1.5, 1.5]) m.caja(x - 0.16, x + 0.16, 0, 0.62, z - 0.34, z + 0.34, NEGRO);
    return grande(m, 2);
  },
  capibara() {
    const m = new Malla(200);
    const c = hex('#9a6a3f');
    m.caja(-0.55, 0.55, 0.5, 1.45, -1, 1.1, c);
    m.caja(-0.36, 0.36, 0.95, 1.65, -1.9, -0.9, c);
    m.caja(-0.3, 0.3, 0.95, 1.3, -2.05, -1.9, mezcla(c, NEGRO, 0.35));
    for (const l of [-1, 1]) m.caja(l * 0.26 - 0.08, l * 0.26 + 0.08, 1.65, 1.85, -1.15, -1, c);
    patas(m, 0.36, -0.7, 0.8, 0.55, 0.13, mezcla(c, NEGRO, 0.3));
    // Con su naranja en la cabeza.
    cupula(m, 0, 1.65, -1.4, 0.24, 0.42, 0.24, hex('#f28a1e'), 7, 2);
    return grande(m, 2.6);
  },
  sumo() {
    const m = new Malla(300);
    const P = hex('#e8b48c');
    for (const l of [-1, 1]) {
      m.caja(l * 0.55 - 0.32, l * 0.55 + 0.32, 0, 0.9, -0.36, 0.36, P);
      m.caja(l * 1.15 - 0.2, l * 1.15 + 0.2, 1.3, 2.3, -0.5, 0.2, P);
    }
    torre(m, 0, 0, 1.05, 1.15, 0.8, 1.5, P, 8);
    torre(m, 0, 0, 1.15, 0.62, 1.5, 2.6, P, 8);
    torre(m, 0, 0, 1.12, 1.18, 0.75, 1.15, hex('#3b3f8f'), 8);
    m.caja(-0.34, 0.34, 2.5, 3.15, -0.34, 0.34, P);
    m.caja(-0.36, 0.36, 3, 3.25, -0.36, 0.36, NEGRO);
    m.caja(-0.12, 0.12, 3.25, 3.5, -0.12, 0.12, NEGRO);
    return grande(m, 1.8);
  },
  canguro() {
    const m = new Malla(200);
    const c = hex('#b9794a');
    torre(m, 0, 0.1, 0.62, 0.34, 0.6, 2.2, c, 7);
    m.caja(-0.22, 0.22, 2.2, 2.75, -0.7, 0.05, c);
    for (const l of [-1, 1]) {
      m.caja(l * 0.15 - 0.07, l * 0.15 + 0.07, 2.75, 3.25, -0.1, 0, c);
      m.caja(l * 0.4 - 0.16, l * 0.4 + 0.16, 0, 0.2, -0.9, 0.4, c);
      m.caja(l * 0.4 - 0.18, l * 0.4 + 0.18, 0.2, 1, -0.15, 0.45, c);
      m.caja(l * 0.36 - 0.07, l * 0.36 + 0.07, 1.3, 1.5, -0.8, -0.2, c);
    }
    m.caja(-0.14, 0.14, 0.15, 0.45, 0.4, 2, c);
    m.caja(-0.16, 0.16, 1.15, 1.5, -0.68, -0.4, mezcla(c, BLANCO, 0.4));
    return grande(m, 2.2);
  },
  panadero() {
    const m = ciclista(0);
    for (let k = 0; k < 4; k++) m.caja(-0.32 + k * 0.17, -0.2 + k * 0.17, 1, 2.1, 0.62, 0.74, hex('#d99a4a'));
    return grande(m, 2.6);
  },
};
export const cruza = (que: Cruza): Malla => CRUZAN[que]();

// ---------- Polizones: van en el techo, a la vista de todos ----------
export type Polizon = 'jubilados' | 'tuna' | 'nino' | 'cabra' | 'loro' | 'camarera' | 'suegra';
const gente = (color: number, g: number, x: number, z: number, m: Malla, extra?: () => void) => {
  const p = grande(persona(color), g);
  m.junta(p, [x, 0, z]);
  if (extra) con(m, ([a, b, c]) => [x + a * g, b * g, z + c * g], extra);
};
const POLIZONES: Record<Polizon, () => Malla> = {
  jubilados() {
    const m = new Malla(1200);
    for (let k = 0; k < 4; k++)
      gente([1, 2, 5, 3][k], 2, (k % 2 ? 1 : -1) * 0.75, -3.4 + k * 2.1, m, () => {
        // Sombrero de paja, flotador o abanico.
        torre(m, 0, 0, 0.52, 0.46, 1.62, 1.68, hex('#eed491'), 9);
        torre(m, 0, 0, 0.27, 0.2, 1.68, 1.95, hex('#eed491'), 8);
        if (k % 2) torre(m, 0, 0, 0.62, 0.62, 0.72, 0.98, FIESTA[0], 9);
        else m.caja(0.42, 0.5, 0, 1.15, -0.32, -0.24, hex('#6b4630'));
      });
    return m;
  },
  tuna() {
    const m = new Malla(1200);
    for (let k = 0; k < 4; k++)
      gente(4, 2, (k % 2 ? 1 : -1) * 0.8, -3.4 + k * 2.1, m, () => {
        m.caja(-0.36, 0.36, 0.35, 1.45, 0.14, 0.26, NEGRO);
        m.caja(-0.3, 0.3, 0, 1.4, -0.16, 0.16, NEGRO);
        for (let j = 0; j < 4; j++) m.caja(-0.3 + j * 0.16, -0.2 + j * 0.16, 0.2, 1.2, 0.27, 0.3, FIESTA[j]);
        // La guitarra.
        m.caja(-0.42, 0.18, 0.72, 1.1, -0.42, -0.24, hex('#c98a4a'));
        m.caja(0.18, 0.8, 0.9, 1, -0.38, -0.3, hex('#6b4630'));
      });
    return m;
  },
  nino() {
    const m = new Malla(300);
    gente(2, 2.4, 0, -4, m, () => {
      m.caja(-0.24, 0.24, 1.55, 1.75, -0.24, 0.24, FIESTA[0]);
      m.caja(-0.22, 0.22, 1.55, 1.6, -0.52, -0.24, FIESTA[0]);
      for (const l of [-1, 1]) m.caja(l * 0.4 - 0.07, l * 0.4 + 0.07, 1.1, 1.85, -0.07, 0.07, hex('#e0a982'));
    });
    return m;
  },
  cabra() {
    const m = new Malla(300);
    const c = hex('#efe8da');
    const o = hex('#8a6a4c');
    m.caja(-0.42, 0.42, 0.95, 1.75, -0.95, 0.95, c);
    m.caja(-0.43, 0.43, 1.2, 1.76, 0.1, 0.96, o);
    m.caja(-0.2, 0.2, 1.5, 2.2, -1.35, -0.85, c);
    m.caja(-0.22, 0.22, 1.95, 2.4, -1.85, -1.1, c);
    m.caja(-0.08, 0.08, 1.65, 1.98, -1.8, -1.66, o);
    for (const l of [-1, 1]) {
      m.caja(l * 0.13 - 0.05, l * 0.13 + 0.05, 2.4, 2.95, -1.22, -1.1, NEGRO);
      m.caja(l * 0.32 - 0.12, l * 0.32 + 0.12, 2.2, 2.3, -1.25, -1.1, o);
    }
    patas(m, 0.28, -0.7, 0.7, 1, 0.1, o);
    // Con el mapa en la boca.
    m.cuad([-0.5, 1.7, -1.9], [-0.5, 2.05, -1.9], [0.55, 2.1, -1.95], [0.5, 1.72, -1.95], hex('#9fd0b0'), 1);
    m.cuad([0.5, 1.72, -1.95], [0.55, 2.1, -1.95], [-0.5, 2.05, -1.9], [-0.5, 1.7, -1.9], hex('#9fd0b0'), 1);
    return grande(m, 2.1);
  },
  loro() {
    const m = new Malla(300);
    torre(m, 0, 0, 0.3, 0.5, 0.3, 1.1, hex('#3fae5a'), 7);
    torre(m, 0, 0, 0.5, 0.32, 1.1, 1.7, hex('#3fae5a'), 7);
    cupula(m, 0, 1.65, 0, 0.42, 0.5, 0.42, FIESTA[0], 7, 2);
    m.caja(-0.1, 0.1, 1.5, 1.85, -0.66, -0.36, FIESTA[1]);
    for (const l of [-1, 1]) {
      m.caja(l * 0.5 - 0.09, l * 0.5 + 0.09, 0.6, 1.4, -0.2, 0.32, FIESTA[2]);
      m.caja(l * 0.3 - 0.06, l * 0.3 + 0.06, 1.75, 1.93, -0.36, -0.28, NEGRO);
    }
    m.caja(-0.16, 0.16, -0.5, 0.5, 0.2, 0.45, FIESTA[0]);
    // Con gorra de comandante.
    torre(m, 0, 0, 0.5, 0.5, 2.06, 2.14, NEGRO, 8);
    torre(m, 0, 0, 0.36, 0.5, 2.14, 2.42, BLANCO, 8);
    return grande(m, 2.4);
  },
  camarera() {
    const m = new Malla(400);
    gente(0, 2.2, 0, -3, m, () => {
      m.caja(-0.2, 0.2, 1.6, 1.78, -0.16, 0.16, hex('#24407c'));
      m.caja(-0.75, -0.25, 1.2, 1.24, -0.5, 0, RAYA);
      for (const [x, z] of [[-0.62, -0.38], [-0.4, -0.2]]) torre(m, x, z, 0.07, 0.09, 1.24, 1.42, BLANCO, 6);
    });
    return m;
  },
  suegra() {
    const m = new Malla(400);
    gente(4, 2.2, 0, -3.4, m, () => {
      cupula(m, 0, 1.5, 0.02, 0.27, 0.36, 0.27, hex('#d9d2e6'), 8, 2);
      m.caja(0.34, 0.66, 0.6, 0.95, -0.14, 0.14, FIESTA[0]);
      m.caja(-0.62, -0.3, 1.1, 1.18, -0.6, -0.1, hex('#e0a982'));
    });
    return m;
  },
};
export const polizon = (que: Polizon): Malla => POLIZONES[que]();

/** Aro del GPS: tumbado de frente, de radio 1 y grueso. */
export function aro(): Malla {
  const m = new Malla(700);
  const [N, K, R, r] = [36, 4, 1, 0.055];
  const p = (i: number, j: number): V => {
    const [a, b] = [(i / N) * 6.2832, (j / K) * 6.2832];
    return [Math.cos(a) * (R + Math.cos(b) * r), Math.sin(a) * (R + Math.cos(b) * r), Math.sin(b) * r];
  };
  for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) m.cuad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), [255, 255, 255], i % 4 < 2 ? 1 : 0.86);
  return m;
}
