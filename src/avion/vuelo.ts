/**
 * Cómo vuela el avión: de feria, pero con peso. Al inclinar se ladea y gira; al tirar sube y se frena; en
 * picado corre. Sin DOM ni dibujo: se prueba en `tests/avion.test.ts`.
 *
 * `s` son los metros avanzados desde el primer aeropuerto, `x` a la derecha de la ruta, `y` hacia arriba.
 */
import type { Ayuda } from '../autobus/fisica';

export interface Avion {
  x: number;
  y: number;
  s: number;
  /** Metros por segundo. */
  v: number;
  vy: number;
  /** Radianes: 0 es seguir la ruta, positivo a la derecha. */
  rumbo: number;
  /** Ladeado a la derecha, positivo; morro arriba, positivo. */
  alabeo: number;
  cabeceo: number;
  wa: number;
  wc: number;
  /** Lo que lleva hecho de la pirueta, de 0 a 1 (0: no hay). */
  pirueta: number;
  /** Tren de aterrizaje fuera. */
  tren: boolean;
}

export interface Mando {
  /** −1, a la izquierda; 1, a la derecha. */
  giro: number;
  /** −1, morro abajo; 1, morro arriba. */
  tira: number;
}

/** Lo que le pasa al avión sin que quien pilota haga nada. */
export interface Aire {
  /** Velocidad a la que se quiere ir. */
  v: number;
  /** Viento de lado, en metros por segundo, y cuánto sacude (0 a 1). */
  viento: number;
  sacude: number;
  /** Por dónde va la ruta, y cuánto se puede uno alejar de ella. */
  cx: number;
  ancho: number;
  /** Rumbo y altura que lleva la ruta: solo los usa la ayuda. */
  rumbo: number;
  alto: number;
  /** Tirón del motor averiado hacia un lado (−1 a 1). */
  tiron: number;
  /** Bajando hacia la pista: metros hasta el suelo, o Infinity. */
  flota: number;
}

export const CRUCERO = 86;
export const FINAL = 54;
/** Se despega desde esta velocidad. */
export const DESPEGA = 42;
/** De ahí no sube. */
export const TECHO = 400;
const LADEO = 1.02;
const SUBE = 0.4;
/** Segundos que dura una pirueta. */
export const PIRUETA = 1.15;

const lim = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export const nuevoAvion = (s: number, x: number, y: number): Avion => ({ x, y, s, v: 0, vy: 0, rumbo: 0, alabeo: 0, cabeceo: 0, wa: 0, wc: 0, pirueta: 0, tren: true });

/** En el aire. `t` es el reloj de las sacudidas. */
export function vuela(a: Avion, m: Mando, dt: number, ayuda: Ayuda, aire: Aire, t: number): void {
  let { giro, tira } = m;
  if (ayuda === 'mucha') {
    // Lleva el avión hacia la ruta; quien pilota manda por encima.
    const quiere = lim((aire.cx - a.x) / 170, -0.6, 0.6) + aire.rumbo;
    const suyo = lim((quiere - a.rumbo) * 1.9, -0.8, 0.8);
    giro = lim(giro + suyo * (1 - Math.abs(giro) * 0.8), -1, 1);
    const sube = lim((aire.alto - a.y) / 45, -0.75, 0.75);
    tira = lim(tira + sube * (1 - Math.abs(tira) * 0.8), -1, 1);
  }
  // Fuera de la ruta, o casi dando la vuelta, el avión se resiste.
  const lejos = a.x - aire.cx;
  if (Math.abs(lejos) > aire.ancho) giro = lim(giro - Math.sign(lejos) * Math.min(1.6, (Math.abs(lejos) - aire.ancho) / 60), -1, 1);
  if (Math.abs(a.rumbo) > 0.85 && Math.sign(a.rumbo) === Math.sign(giro || a.rumbo)) giro = lim(giro - Math.sign(a.rumbo) * (Math.abs(a.rumbo) - 0.85) * 5, -1, 1);
  if (a.y > TECHO - 60) tira = Math.min(tira, (TECHO - a.y) / 60);

  // Ladeo y cabeceo con su muelle: se nota el peso, pero contesta enseguida.
  const suelto = ayuda === 'nada' && Math.abs(giro) < 0.04;
  const quiereA = suelto ? a.alabeo : giro * LADEO;
  a.wa += ((quiereA - a.alabeo) * 26 - a.wa * 8.4) * dt;
  a.wa += (Math.sin(t * 7.3) + Math.sin(t * 11.9 + 1)) * aire.sacude * 5.2 * dt + aire.tiron * 5 * dt;
  a.alabeo += a.wa * dt;
  // Sobre la pista el morro se mueve menos: si no, se corrige de más y el avión sube y baja sin llegar a posarse.
  const fino = Math.min(1, (ayuda === 'nada' ? 0.7 : 0.45) + Math.max(0, aire.flota) / 90);
  const quiereC = tira * SUBE * fino - Math.abs(aire.tiron) * 0.07;
  a.wc += ((quiereC - a.cabeceo) * 24 - a.wc * 8.6) * dt;
  a.wc += (Math.sin(t * 8.7 + 2) + Math.sin(t * 13.1)) * aire.sacude * 3.2 * dt;
  a.cabeceo += a.wc * dt;

  // Gira porque va ladeado. Al soltar, con ayuda, el morro vuelve poco a poco hacia la ruta.
  a.rumbo += Math.tan(lim(a.alabeo, -1.15, 1.15)) * (26 / Math.max(45, a.v)) * dt;
  if (ayuda !== 'nada' && Math.abs(m.giro) < 0.08) a.rumbo += (aire.rumbo - a.rumbo) * Math.min(1, dt * 0.55);

  // En picado corre y subiendo se frena.
  a.v += ((aire.v - a.v) * 0.55 - Math.sin(a.cabeceo) * 34) * dt;
  a.v = lim(a.v, 40, 128);

  a.vy = a.v * Math.sin(a.cabeceo);
  // Cerca del suelo el aire sostiene: con ayuda, algo más.
  if (aire.flota < 14 && a.vy < 0) a.vy *= 1 - (ayuda === 'mucha' ? 0.62 : ayuda === 'poca' ? 0.36 : 0.12) * (1 - aire.flota / 14);
  a.y += a.vy * dt;
  const plano = a.v * Math.cos(a.cabeceo);
  a.s += plano * Math.cos(a.rumbo) * dt;
  a.x += (plano * Math.sin(a.rumbo) + aire.viento) * dt;

  if (a.pirueta > 0) {
    a.pirueta += dt / PIRUETA;
    if (a.pirueta >= 1) a.pirueta = 0;
  }
}

/** Lo que gira de más el dibujo a mitad de una pirueta: empieza y acaba con suavidad. */
export const vuelta = (a: Avion): number => (a.pirueta ? a.pirueta * a.pirueta * (3 - 2 * a.pirueta) * Math.PI * 2 : 0);

/** Por la pista: `gas` de −1 (frenar) a 1. */
export function rueda(a: Avion, m: Mando, gas: number, dt: number): void {
  const acel = gas > 0 ? 12.5 * gas : gas * 15;
  a.v = Math.max(0, a.v + acel * dt);
  // El morro se levanta tirando, solo si ya corre.
  const quiere = gas > 0 ? Math.max(0, m.tira) * lim(a.v / DESPEGA, 0, 1) * 0.2 : 0;
  a.cabeceo += (quiere - a.cabeceo) * Math.min(1, dt * 6);
  a.wc = a.wa = 0;
  a.alabeo += (m.giro * 0.07 * lim(a.v / 30, 0, 1) - a.alabeo) * Math.min(1, dt * 8);
  const lado = m.giro * 0.2 * lim(a.v / 18, 0, 1);
  a.rumbo += (lado - a.rumbo) * Math.min(1, dt * 4);
  a.x += Math.sin(a.rumbo) * a.v * dt;
  a.s += Math.cos(a.rumbo) * a.v * dt;
  a.vy = 0;
}
