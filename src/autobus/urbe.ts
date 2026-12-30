/** Lo que se dibuja solo en la ciudad: bloques de pisos, semáforos, la pintura del suelo, furgonetas y bicis. */
import { AZUL, CAL, cara, type Color, FACHADAS, FIESTA, hex, LUZ, Malla, mezcla, NEGRO, POSTE, RAYA, TRONCO, type V } from './formas';
import { cuatroAguas, PIZARRA } from './piezas';
import type { Casas } from './recorridos';

/** Suelo del carril bus y del carril bici. */
export const ROJIZO = [hex('#9a5f55'), hex('#93594f')];
export const VERDE_BICI = [hex('#4f9a72'), hex('#4a936c')];
/** Dónde empiezan las casas a cada lado, y dónde va la raya que separa el carril bus. */
export const FACHADA = { izquierda: 8.3, derecha: 15.2 };
export const RAYA_BUS = 4.3;

const TOLDOS = [FIESTA[0], FIESTA[2], FIESTA[3], FIESTA[1], hex('#8a5fb0')];
const GRIS = hex('#8f959c');
/** Madrid: ladrillo, piedra clara y revoco. */
const MADRID = [hex('#c98a6a'), hex('#e6dcc8'), hex('#dcc9a4'), hex('#b9745a'), hex('#d8cfc0')];

/** Bloque de pisos con tienda abajo. `q` y `q2` lo hacen distinto de los demás. */
export function bloque(m: Malla, lado: number, d: number, largo: number, q: number, q2: number, noche: boolean, casas: Casas = 'color'): void {
  const pisos = casas === 'cal' ? 2 + Math.floor(q * 3) : 3 + Math.floor(q * 4);
  const alto = 4 + pisos * 3.1;
  const [z0, z1] = [-largo / 2, largo / 2];
  const pared: Color = casas === 'madrid' ? MADRID[Math.floor(q2 * MADRID.length)] : casas === 'cal' ? (q2 < 0.6 ? CAL : hex('#f0d9a4')) : [...FACHADAS, hex('#d8a48a'), hex('#c9c2b4')][Math.floor(q2 * (FACHADAS.length + 2))];
  const remate = casas === 'cal' ? hex('#e3b04b') : casas === 'madrid' ? hex('#efe8da') : mezcla(pared, TRONCO, 0.3);
  const [x0, x1] = lado > 0 ? [d, d + 10] : [-d - 10, -d];
  cara(m, lado, d, -0.6, alto, z0, z1, pared);
  m.cuad([x0, -0.6, z1], [x1, -0.6, z1], [x1, alto, z1], [x0, alto, z1], pared);
  m.cuad([x1, -0.6, z0], [x0, -0.6, z0], [x0, alto, z0], [x1, alto, z0], pared);
  cara(m, lado, d - 0.12, alto - 0.6, alto, z0, z1, remate);
  // Mansarda de pizarra, y en alguna esquina una cúpula.
  if (casas === 'madrid') {
    const [a, b] = [lado * d, lado * (d + 1.8)];
    const [p, r] = lado > 0 ? [z0, z1] : [z1, z0];
    m.cuad([a, alto, p], [a, alto, r], [b, alto + 3, r], [b, alto + 3, p], PIZARRA);
    m.tri([Math.min(a, b), alto, z1], [Math.max(a, b), alto, z1], [b, alto + 3, z1], PIZARRA);
    if (q < 0.4) cuatroAguas(m, Math.min(a, lado * (d + 5)), Math.max(a, lado * (d + 5)), alto + 0.1, z1 - 5, z1, 6, PIZARRA);
  }
  // La tienda: escaparate y toldo inclinado.
  const escaparate = noche ? LUZ : hex('#5a7180');
  cara(m, lado, d - 0.05, 0.4, 2.8, z0 + 0.9, z1 - 3, escaparate, noche ? 1 : 0.9);
  cara(m, lado, d - 0.05, 0, 2.6, z1 - 2.3, z1 - 0.9, TRONCO, 0.9);
  const toldo = TOLDOS[Math.floor((q * 7 + q2 * 11) % TOLDOS.length)];
  const [a, b] = [lado * d, lado * (d - 1.5)];
  const [t0, t1]: [V, V] = [[a, 3.6, z0 + 0.6], [a, 3.6, z1 - 2.7]];
  const [u0, u1]: [V, V] = [[b, 2.9, z0 + 0.6], [b, 2.9, z1 - 2.7]];
  if (lado > 0) m.cuad(u0, u1, t1, t0, toldo, 1);
  else m.cuad(u1, u0, t0, t1, toldo, 1);
  m.tri(lado > 0 ? u1 : t1, lado > 0 ? [a, 2.9, z1 - 2.7] : [a, 2.9, z1 - 2.7], lado > 0 ? t1 : u1, toldo, 0.8);
  const vidrio = hex('#5d7382');
  for (let p = 0; p < pisos; p++) {
    const y = 4.5 + p * 3.1;
    for (let j = -1; j < 2; j++) {
      const luce = noche && (q * 31 + q2 * 17 + p * 0.37 + j * 0.61) % 1 < 0.55;
      cara(m, lado, d - 0.06, y, y + 1.8, j * 3.8 - 0.75, j * 3.8 + 0.75, luce ? LUZ : vidrio, luce ? 1 : 0.95);
    }
    // Barandilla corrida.
    if ((p + Math.floor(q2 * 9)) % 2) cara(m, lado, d - 0.4, y - 0.35, y + 0.45, z0 + 1, z1 - 1, remate, 0.85);
  }
}

/** Alturas de las luces de un semáforo, y sobre qué carriles cuelga. */
export const LUCES_SEMAFORO = { rojo: 9.7, ambar: 8.95, verde: 8.2 };
export const CUELGA = [2.2, 6.4];
/** Metros más allá del paso de cebra. */
export const TRAS_PASO = -2.6;
/** Poste con un brazo por encima de los dos carriles, y de la cámara: si no, al pasar taparían la pantalla. Las luces van aparte. */
export function semaforo(m: Malla): void {
  const z = TRAS_PASO;
  m.caja(9.1, 9.3, -0.3, 10.5, z - 0.1, z + 0.1, GRIS);
  m.caja(1.6, 9.3, 10.3, 10.5, z - 0.1, z + 0.1, GRIS);
  for (const x of CUELGA) m.caja(x - 0.5, x + 0.5, 7.7, 10.2, z - 0.25, z + 0.1, NEGRO);
}
/** Señal azul de paso de peatones, a los dos lados. */
export function senalPaso(m: Malla): void {
  for (const x of [-5.2, 9.2]) {
    m.caja(x - 0.06, x + 0.06, -0.3, 2.4, -2.3, -2.18, GRIS);
    m.cuad([x - 0.75, 2.4, -2.1], [x + 0.75, 2.4, -2.1], [x + 0.75, 3.9, -2.1], [x - 0.75, 3.9, -2.1], AZUL, 1);
    m.tri([x - 0.55, 2.6, -2.05], [x + 0.55, 2.6, -2.05], [x, 3.7, -2.05], RAYA, 1);
    m.caja(x - 0.09, x + 0.09, 2.75, 3.2, -2.05, -2, NEGRO);
  }
}

/** Rotonda: tres flechas blancas que se persiguen, sobre un disco azul. */
export function senalRotonda(m: Malla, x: number): void {
  m.caja(x - 0.07, x + 0.07, -0.3, 2.2, -0.1, 0.02, GRIS);
  const p = (a: number, r: number, z: number): V => [x + Math.cos(a) * r, 3.2 + Math.sin(a) * r, z];
  for (let k = 0; k < 14; k++) m.tri(p((k / 7) * Math.PI, 1.1, 0.05), p(((k + 1) / 7) * Math.PI, 1.1, 0.05), [x, 3.2, 0.05], AZUL, 1);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    for (let j = 0; j < 3; j++) m.cuad(p(a + j * 0.4, 0.55, 0.09), p(a + j * 0.4, 0.8, 0.09), p(a + (j + 1) * 0.4, 0.8, 0.09), p(a + (j + 1) * 0.4, 0.55, 0.09), RAYA, 1);
    m.tri(p(a + 1.2, 0.4, 0.09), p(a + 1.2, 0.95, 0.09), p(a + 1.75, 0.68, 0.09), RAYA, 1);
  }
}

/** Letras del suelo, a cuadros: tres de ancho por cinco de largo. */
const BUS = [['110', '101', '110', '101', '110'], ['101', '101', '101', '101', '111'], ['111', '100', '111', '001', '111']];
/** «BUS» pintado en su carril. `en` da el punto del suelo a tantos metros a la derecha y hacia atrás. */
export function letrasBus(m: Malla, en: (x: number, z: number) => V): void {
  const [w, h] = [0.3, 0.9];
  BUS.forEach((letra, j) =>
    letra.forEach((fila, f) => {
      for (let k = 0; k < 3; k++) {
        if (fila[k] === '0') continue;
        let hasta = k;
        while (fila[hasta + 1] === '1') hasta++;
        const [x0, x1] = [4.75 + (j * 4 + k) * w, 4.75 + (j * 4 + hasta + 1) * w];
        const [a, b] = [-2.25 + (f + 1) * h, -2.25 + f * h];
        m.cuad(en(x0, a), en(x1, a), en(x1, b), en(x0, b), RAYA, 0.95);
        k = hasta;
      }
    }),
  );
}
/** Las rayas de un paso de peatones y la línea donde se para. */
export function cebra(m: Malla, en: (x: number, z: number) => V): void {
  for (let x = -4.3; x < 8.2; x += 1) m.cuad(en(x, 1.7), en(x + 0.55, 1.7), en(x + 0.55, -1.7), en(x, -1.7), RAYA, 1);
  m.cuad(en(0.25, 3.7), en(8.4, 3.7), en(8.4, 3.25), en(0.25, 3.25), RAYA, 1);
}

/** Furgoneta de reparto, mirando hacia −z, con las puertas de atrás abiertas. */
export function furgo(): Malla {
  const m = new Malla(400);
  const [BLANCO, CARTON] = [hex('#f0ede4'), [hex('#c89a62'), hex('#b98a54')]];
  m.cuad([-1.2, 0.05, 2.7], [1.05, 0.05, 2.7], [1.05, 0.05, -2.6], [-1.2, 0.05, -2.6], hex('#4c4a4f'), 1);
  m.caja(-0.95, 0.95, 0.4, 2.45, -1.2, 2.5, BLANCO);
  m.caja(-0.92, 0.92, 0.4, 1.25, -2.5, -1.2, BLANCO);
  m.cuad([0.9, 1.25, -2.2], [-0.9, 1.25, -2.2], [-0.85, 2.2, -1.2], [0.85, 2.2, -1.2], hex('#3a4d5c'), 1.1);
  for (const l of [-1, 1]) {
    cara(m, l, 0.97, 1.1, 1.7, -0.8, 2.2, FIESTA[0], 1);
    // Puertas abiertas de par en par.
    m.cuad([l * 0.95, 0.5, 2.52], [l * 1.75, 0.5, 2.9], [l * 1.75, 2.35, 2.9], [l * 0.95, 2.35, 2.52], BLANCO, 0.85);
    m.cuad([l * 1.75, 0.5, 2.9], [l * 0.95, 0.5, 2.52], [l * 0.95, 2.35, 2.52], [l * 1.75, 2.35, 2.9], BLANCO, 0.85);
    for (const z of [-1.6, 1.6]) m.caja(l * 0.85 - 0.1, l * 0.85 + 0.1, 0.05, 0.7, z - 0.35, z + 0.35, NEGRO);
  }
  m.cuad([-0.85, 0.55, 2.53], [0.85, 0.55, 2.53], [0.85, 2.3, 2.53], [-0.85, 2.3, 2.53], NEGRO, 1.2);
  // Las cajas, unas dentro y otra en el suelo.
  for (const [x, y, k] of [[-0.45, 0.55, 0], [0.4, 0.55, 1], [-0.1, 1.2, 1]]) m.cuad([x - 0.36, y, 2.56], [x + 0.36, y, 2.56], [x + 0.36, y + 0.6, 2.56], [x - 0.36, y + 0.6, 2.56], CARTON[k], 1);
  m.caja(-0.3, 0.35, 0.05, 0.6, 3.1, 3.7, CARTON[0]);
  return m;
}
/** Luz suelta que se tiñe al pintarla: semáforos e intermitentes. */
export function foco(): Malla {
  const m = new Malla(40);
  const n = 8;
  const p = (k: number): V => [Math.cos((k / n) * Math.PI * 2 + 0.39) * 0.5, Math.sin((k / n) * Math.PI * 2 + 0.39) * 0.5, 0];
  for (let k = 0; k < n; k++) m.tri(p(k), p(k + 1), [0, 0, 0], [255, 255, 255], 1);
  return m;
}

/** Ciclista con casco, mirando hacia −z. */
export function ciclista(color: number): Malla {
  const m = new Malla(500);
  const ropa = [FIESTA[1], hex('#ef8a4a'), FIESTA[2], FIESTA[0], hex('#8a5fb0'), FIESTA[3]][color];
  const PIEL = hex(color % 2 ? '#e0a982' : '#c98f68');
  for (const z of [-0.55, 0.55]) {
    // Ruedas finas, con las dos caras.
    for (let k = 0; k < 8; k++) {
      const p = (j: number, r: number, x: number): V => [x, 0.36 + Math.sin((j / 8) * Math.PI * 2) * r, z + Math.cos((j / 8) * Math.PI * 2) * r];
      m.cuad(p(k, 0.36, 0.03), p(k + 1, 0.36, 0.03), p(k + 1, 0.27, 0.03), p(k, 0.27, 0.03), NEGRO, 1);
      m.cuad(p(k + 1, 0.36, -0.03), p(k, 0.36, -0.03), p(k, 0.27, -0.03), p(k + 1, 0.27, -0.03), NEGRO, 1);
      m.cuad(p(k, 0.36, -0.03), p(k + 1, 0.36, -0.03), p(k + 1, 0.36, 0.03), p(k, 0.36, 0.03), NEGRO, 0.8);
    }
  }
  m.caja(-0.03, 0.03, 0.55, 0.62, -0.5, 0.5, ropa);
  m.caja(-0.26, 0.26, 0.98, 1.04, -0.55, -0.48, NEGRO);
  m.caja(-0.1, 0.1, 0.85, 0.92, 0.12, 0.42, NEGRO);
  for (const l of [-1, 1]) m.caja(l * 0.14 - 0.07, l * 0.14 + 0.07, 0.3, 0.95, -0.1 + l * 0.1, 0.1 + l * 0.1, NEGRO);
  m.caja(-0.24, 0.24, 0.92, 1.5, -0.05, 0.27, ropa);
  for (const l of [-1, 1]) m.caja(l * 0.29 - 0.06, l * 0.29 + 0.06, 1.12, 1.26, -0.5, 0.1, ropa);
  m.caja(-0.16, 0.16, 1.52, 1.86, -0.1, 0.22, PIEL);
  m.caja(-0.19, 0.19, 1.76, 1.98, -0.14, 0.26, POSTE);
  return m;
}

/** Parque o cauce ajardinado al otro lado de la calle: césped, paseo, árboles y, al fondo, la ciudad. */
export function jardin(m: Malla, lado: number, k: number, q: number): void {
  const x = (d: number) => lado * d;
  if (k % 3 === 0) {
    const pino = q < 0.45;
    const d = 11 + q * 16;
    m.caja(x(d) - 0.2, x(d) + 0.2, -0.6, pino ? 4.4 : 2.4, -0.2, 0.2, TRONCO);
    if (pino) m.copa(x(d), 5, 0, 2.7, 0.7, 1.5, hex('#4f7f45'), 7);
    else m.copa(x(d), 3.7, 0, 1.7, 1.5, 2.3, hex(q < 0.75 ? '#5f9a4a' : '#7a9f4a'), 6);
  }
  // Casas altas, lejos: una cada tres puntos y solo con las caras que se ven.
  if (k % 3 === 1) edificioLejos(m, lado, 62 + ((q * 7) % 1) * 14, 9 + ((q * 13) % 1) * 9, q);
}
/** Bloque lejano, sin ventanas. */
export function edificioLejos(m: Malla, lado: number, d: number, alto: number, q: number): void {
  const c = mezcla([...FACHADAS, hex('#c9a48a')][Math.floor(q * (FACHADAS.length + 1))], hex('#a9b4c0'), 0.35);
  const [x0, x1] = lado > 0 ? [d, d + 11] : [-d - 11, -d];
  cara(m, lado, d, -4, alto, -6, 6, c);
  m.cuad([x0, -4, 6], [x1, -4, 6], [x1, alto, 6], [x0, alto, 6], c);
  cara(m, lado, d - 0.05, alto - 1, alto, -6, 6, hex('#b0705a'));
}
