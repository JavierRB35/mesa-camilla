/**
 * Cómo se mueve el autobús, en metros y segundos y respecto a la carretera: cuánto ha avanzado, cuánto
 * se separa del centro y hacia dónde mira. Sin DOM: se prueba en `tests/autobus.test.ts`.
 *
 * Cuánto conduce él solo se elige. Con «poca» ayuda las curvas las toma quien conduce, y al soltar el
 * volante solo se endereza; con «nada», ni eso. Con «mucha» sigue la carretera y vuelve a su carril.
 */
export type Ayuda = 'mucha' | 'poca' | 'nada';
export const AYUDAS: readonly Ayuda[] = ['mucha', 'poca', 'nada'];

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
  /** Metros por segundo hacia atrás, solo para volver a una parada que se ha pasado. */
  atras: number;
  /** Asfalto de más a la derecha: en la ciudad, el carril bus. */
  ancho: number;
}

/** Medio ancho del asfalto y tope del campo a cada lado. */
export const MEDIA = 4.6;
export const TOPE = 9;
/** Centro de cada carril. */
export const CARRIL = 2.2;
/** Centro del carril bus, y lo que ensancha la calzada. */
export const CARRIL_BUS = 6.4;
export const ENSANCHE = 4;
/** Medio ancho del autobús. */
export const ANCHO = 1.25;
/** Sin tocar el pedal va de paseo: así no hay que sostener el móvil inclinado todo el rato. */
export const PASEO = 12.5;
export const MAXIMA = 30;
/** Por el campo se va más despacio, pero no se queda clavado. */
const EN_CAMPO = 9;
/** Sin ninguna ayuda: lo más cerrado que gira el volante, y el tirón de lado que aguanta sin volcar. */
const RADIO_MIN = 14;
const LADO_MAX = 5.5;
/** Con mucha ayuda: lo que empuja una curva hacia fuera y lo que ayuda el autobús a volver al carril. */
const EMPUJE = 0.16;
const AYUDA = 0.035;
const AYUDA_MAX = 0.045;

export const nuevoAutobus = (): Autobus => ({ s: 40, x: CARRIL, h: 0, v: 0, giro: 0, lado: 0, frente: 0, frena: false, atras: 0, ancho: 0 });

export const enCampo = (b: Autobus): boolean => Math.max(-b.x, b.x - b.ancho) > MEDIA - ANCHO / 2;

/** Velocidad que pide el pedal. */
export function pide(pedal: number, corre = 0): number {
  if (pedal >= 0) return PASEO + pedal * (MAXIMA + corre - PASEO);
  return pedal < -0.85 ? 0 : PASEO * (1 + pedal);
}

const lim = (v: number, m: number) => Math.min(m, Math.max(-m, v));

/** Lo que deja la carretera: hasta dónde separarse del centro y a cuánto ir para parar en su sitio. */
export interface Libre {
  tope: number;
  v: number;
  /** Tope por la izquierda, si hay mediana. */
  izq?: number;
  /** Metros por segundo de más, en autovía. */
  corre?: number;
  /** Velocidad máxima, y cuánto de la curva se toma sola (de 0 a 1): en las rotondas. */
  frena?: number;
  guia?: number;
}

/** Avanza `dt` segundos. `k` es la curvatura de la carretera (positiva, a la derecha); `parar` lo detiene. */
export function paso(b: Autobus, mando: { giro: number; pedal: number }, k: number, dt: number, parar = false, libre: Libre = { tope: TOPE, v: Infinity }, ayuda: Ayuda = 'poca'): void {
  const tope = Math.min(libre.v, libre.frena ?? Infinity);
  const cuesta = k * (1 - (libre.guia ?? 0));
  const campo = enCampo(b);
  let quiere = parar ? 0 : pide(mando.pedal, libre.corre);
  if (campo) quiere = Math.min(quiere, EN_CAMPO);
  b.frena = b.v > 0.1 && (parar || mando.pedal < 0);
  let freno = parar ? 5 : b.frena ? 4 + 6 * -mando.pedal : campo ? 4 : 1.8;
  // Al arrimarse a una parada frena él solo, y entonces sí se encienden las luces.
  if (tope < b.v) {
    freno = Math.max(freno, 9);
    if (b.v - libre.v > 0.03 && libre.v < 14) b.frena = true;
  }
  quiere = Math.min(quiere, tope);
  const antes = b.v;
  b.v += Math.min((3 + 3 * Math.max(0, mando.pedal)) * dt, Math.max(-freno * dt, quiere - b.v));
  b.frente = (b.v - antes) / dt;

  b.giro += (mando.giro - b.giro) * (1 - Math.exp(-dt / 0.08));
  if (ayuda !== 'mucha') {
    dirige(b, k, dt, libre.tope, ayuda, cuesta);
    return mediana(b, libre);
  }
  // El volante pide un rumbo respecto a la carretera: menos cuanto más se corre. Suelto, manda el carril.
  const suelto = 1 - Math.min(1, Math.abs(b.giro) * 2.5);
  const carril = b.x < 0 ? -CARRIL : b.ancho > 2 && b.x > 4 ? CARRIL_BUS : CARRIL;
  let rumbo = b.giro * (0.34 - 0.15 * (b.v / MAXIMA)) + suelto * lim((carril - b.x) * AYUDA, AYUDA_MAX);
  // Por el campo, la cuneta lo devuelve al asfalto.
  if (campo) rumbo -= Math.sign(b.x) * 0.1;
  const h = b.h;
  b.h += (rumbo - b.h) * (1 - Math.exp(-dt / 0.22));

  b.s += (b.v * Math.cos(b.h) * dt) / Math.max(0.3, 1 - b.x * k);
  b.x = Math.min(libre.tope + b.ancho, Math.max(-libre.tope, b.x + (b.v * Math.sin(b.h) - EMPUJE * cuesta * b.v * b.v) * dt));
  b.lado = lim(b.v * b.v * cuesta + (b.v * (b.h - h)) / dt, 9);
  mediana(b, libre);
}

/** Al otro sentido de la autovía no se pasa. */
function mediana(b: Autobus, { izq }: Libre): void {
  if (izq === undefined || b.x >= izq) return;
  b.x = izq;
  b.h = Math.max(0, b.h);
}

/** El volante manda de verdad: la carretera tuerce por su cuenta y hay que seguirla. */
function dirige(b: Autobus, k: number, dt: number, tope: number, ayuda: 'poca' | 'nada', cuesta = k): void {
  const antes = b.h;
  const ds = (b.v * Math.cos(b.h) * dt) / Math.max(0.3, 1 - b.x * k);
  b.s += ds;
  b.x += b.v * Math.sin(b.h) * dt;
  if (ayuda === 'nada') b.h += b.giro * Math.min(1 / RADIO_MIN, LADO_MAX / Math.max(1, b.v * b.v)) * b.v * dt;
  else {
    // El mismo tacto que con mucha ayuda, pero sin carril: suelto, solo se endereza. Más lento al
    // responder, así que en las curvas se va hacia fuera, y en las cerradas a fondo no llega el volante.
    const rumbo = b.giro * (0.36 - 0.15 * (b.v / MAXIMA)) - (enCampo(b) ? Math.sign(b.x) * 0.08 : 0);
    b.h += (rumbo - b.h) * (1 - Math.exp(-dt / 0.5));
  }
  b.h = lim(b.h - cuesta * ds, 0.9);
  b.lado = lim((b.v * (b.h - antes + cuesta * ds)) / dt, 9);
  const max = b.x > 0 ? tope + b.ancho : tope;
  if (Math.abs(b.x) > max) {
    b.x = Math.sign(b.x) * max;
    if (b.h * b.x > 0) b.h = 0;
  }
}
