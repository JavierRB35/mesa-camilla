/**
 * Cómo se mueve el autobús, en metros y segundos y respecto a la carretera: cuánto ha avanzado, cuánto
 * se separa del centro y hacia dónde mira. Sin DOM: se prueba en `tests/autobus.test.ts`.
 *
 * Es de feria, no de autoescuela: el autobús sigue la carretera él solo y el volante lo mueve a un lado
 * o al otro. Al soltarlo se endereza y vuelve poco a poco a un carril. Las curvas empujan hacia fuera,
 * más cuanto más se corre: de paseo se pasan solas y a toda velocidad hay que llevarlo.
 */
export interface Autobus {
  /** Avance por la carretera. */
  s: number;
  /** Separación del centro (positivo, a la derecha). */
  x: number;
  /** Hacia dónde mira respecto a la carretera (positivo, a la derecha). */
  h: number;
  v: number;
  /** Volante suavizado, de −1 a 1. */
  giro: number;
  /** Aceleración que notan los pasajeros, de lado y de frente. */
  lado: number;
  frente: number;
  /** Está pisado el freno (se encienden las luces). Soltar el acelerador no es frenar. */
  frena: boolean;
}

/** Medio ancho del asfalto y tope del campo a cada lado. */
export const MEDIA = 4.6;
export const TOPE = 9;
/** Centro de cada carril. */
export const CARRIL = 2.2;
/** Medio ancho del autobús. */
export const ANCHO = 1.25;
/** Sin tocar el pedal va de paseo: así no hay que sostener el móvil inclinado todo el rato. */
export const PASEO = 12.5;
export const MAXIMA = 30;
/** Por el campo se va más despacio, pero no se queda clavado. */
const EN_CAMPO = 9;
/** Lo que empuja una curva hacia fuera y lo que ayuda el autobús a volver al carril. */
const EMPUJE = 0.16;
const AYUDA = 0.035;
const AYUDA_MAX = 0.045;

export const nuevoAutobus = (): Autobus => ({ s: 40, x: CARRIL, h: 0, v: 0, giro: 0, lado: 0, frente: 0, frena: false });

export const enCampo = (b: Autobus): boolean => Math.abs(b.x) > MEDIA - ANCHO / 2;

/** Velocidad que pide el pedal. */
export function pide(pedal: number): number {
  if (pedal >= 0) return PASEO + pedal * (MAXIMA - PASEO);
  return pedal < -0.85 ? 0 : PASEO * (1 + pedal);
}

const lim = (v: number, m: number) => Math.min(m, Math.max(-m, v));

/** Lo que deja la carretera: hasta dónde separarse del centro y a cuánto ir sin alcanzar al de delante. */
export interface Libre {
  tope: number;
  v: number;
}

/** Avanza `dt` segundos. `k` es la curvatura de la carretera (positiva, a la derecha); `parar` lo detiene. */
export function paso(b: Autobus, mando: { giro: number; pedal: number }, k: number, dt: number, parar = false, libre: Libre = { tope: TOPE, v: Infinity }): void {
  const campo = enCampo(b);
  let quiere = parar ? 0 : pide(mando.pedal);
  if (campo) quiere = Math.min(quiere, EN_CAMPO);
  b.frena = b.v > 0.1 && (parar || mando.pedal < 0);
  let freno = parar ? 5 : b.frena ? 4 + 6 * -mando.pedal : campo ? 4 : 1.8;
  // Con algo delante frena él solo, y entonces sí se encienden las luces.
  if (libre.v < Math.min(quiere, b.v)) {
    freno = Math.max(freno, 9);
    if (b.v - libre.v > 0.03 && libre.v < 14) b.frena = true;
  }
  quiere = Math.min(quiere, libre.v);
  const antes = b.v;
  b.v += Math.min((3 + 3 * Math.max(0, mando.pedal)) * dt, Math.max(-freno * dt, quiere - b.v));
  b.frente = (b.v - antes) / dt;

  b.giro += (mando.giro - b.giro) * (1 - Math.exp(-dt / 0.09));
  // El volante pide un rumbo respecto a la carretera: menos cuanto más se corre. Suelto, manda el carril.
  const suelto = 1 - Math.min(1, Math.abs(b.giro) * 2.5);
  const carril = b.x < 0 ? -CARRIL : CARRIL;
  let rumbo = b.giro * (0.34 - 0.15 * (b.v / MAXIMA)) + suelto * lim((carril - b.x) * AYUDA, AYUDA_MAX);
  // Por el campo, la cuneta lo devuelve al asfalto.
  if (campo) rumbo -= Math.sign(b.x) * 0.1;
  const h = b.h;
  b.h += (rumbo - b.h) * (1 - Math.exp(-dt / 0.22));

  b.s += (b.v * Math.cos(b.h) * dt) / Math.max(0.3, 1 - b.x * k);
  b.x = lim(b.x + (b.v * Math.sin(b.h) - EMPUJE * k * b.v * b.v) * dt, libre.tope);
  b.lado = lim(b.v * b.v * k + (b.v * (b.h - h)) / dt, 9);
}
