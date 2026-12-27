/**
 * Cómo se mueve el autobús, en metros y segundos y respecto a la carretera: cuánto ha avanzado, cuánto
 * se separa del centro y hacia dónde mira. Sin DOM: se prueba en `tests/autobus.test.ts`.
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
}

/** Medio ancho del asfalto y tope del campo a cada lado. */
export const MEDIA = 4.4;
export const TOPE = 13;
/** Medio ancho del autobús. */
export const ANCHO = 1.25;
/** Sin tocar el pedal va de paseo: así no hay que sostener el móvil inclinado todo el rato. */
export const PASEO = 12.5;
export const MAXIMA = 30;
const EN_CAMPO = 6;
const LADO_MAX = 5.5;
const RADIO_MIN = 14;

export const nuevoAutobus = (): Autobus => ({ s: 40, x: 2, h: 0, v: 0, giro: 0, lado: 0, frente: 0 });

export const enCampo = (b: Autobus): boolean => Math.abs(b.x) > MEDIA - ANCHO / 2;

/** Velocidad que pide el pedal. */
export function pide(pedal: number): number {
  if (pedal >= 0) return PASEO + pedal * (MAXIMA - PASEO);
  return pedal < -0.85 ? 0 : PASEO * (1 + pedal);
}

/** Avanza `dt` segundos. `k` es la curvatura de la carretera (positiva, a la derecha); `parar` lo detiene. */
export function paso(b: Autobus, mando: { giro: number; pedal: number }, k: number, dt: number, parar = false): void {
  const campo = enCampo(b);
  let quiere = parar ? 0 : pide(mando.pedal);
  if (campo) quiere = Math.min(quiere, EN_CAMPO);
  const freno = parar ? 5 : campo ? 6 : mando.pedal < 0 ? 4 + 6 * -mando.pedal : 2.5;
  const antes = b.v;
  b.v += Math.min((3 + 3 * Math.max(0, mando.pedal)) * dt, Math.max(-freno * dt, quiere - b.v));
  b.frente = (b.v - antes) / dt;

  b.giro += (mando.giro - b.giro) * (1 - Math.exp(-dt / 0.07));
  // Cuanto más rápido, menos gira: el volante a fondo no vuelca el autobús.
  const curva = b.giro * Math.min(1 / RADIO_MIN, LADO_MAX / Math.max(1, b.v * b.v));
  b.lado = curva * b.v * b.v;

  const ds = (b.v * Math.cos(b.h) * dt) / Math.max(0.3, 1 - b.x * k);
  b.s += ds;
  b.x += b.v * Math.sin(b.h) * dt;
  b.h = Math.min(1.1, Math.max(-1.1, b.h + curva * b.v * dt - k * ds));
  if (Math.abs(b.x) > TOPE) {
    b.x = Math.sign(b.x) * TOPE;
    if (b.h * b.x > 0) b.h = 0;
  }
}
