/**
 * De la inclinación del móvil al volante. Antes de arrancar, quien conduce enseña los dos gestos:
 * inclina el móvil a la derecha y luego hacia delante. Así da igual cómo lo sujete (de pie, plano como
 * una bandeja, tumbado a un lado o al otro) y si su pantalla gira o no.
 *
 * La primera versión adivinaba la derecha por el lado del móvil que quedaba más alto. Con el móvil casi
 * plano eso cambia con nada: los giros y los pedales salían al revés o no salían (Javi, 27-12).
 *
 * Todo se calcula desde «hacia dónde está arriba» visto por el móvil, no desde los ángulos sueltos
 * (beta y gamma saltan de golpe en apaisado). Sin DOM: se prueba en `tests/autobus.test.ts`.
 */
export type Vec = readonly [number, number, number];

/** Cómo sujeta el móvil quien conduce y hacia dónde se mueve «arriba» en cada gesto. */
export interface Postura {
  centro: Vec;
  derecha: Vec;
  adelante: Vec;
}

export interface Volante {
  /** −1 (todo a la izquierda) a 1 (todo a la derecha). */
  giro: number;
  /** −1 (freno a fondo) a 1 (acelerador a fondo). 0 es velocidad de paseo. */
  pedal: number;
  /** Grados que se ha girado el móvil, para dibujar el volante. */
  grados: number;
}

/** Grados que hay que inclinar el móvil para enseñar un gesto, y a los que se da por vuelto al centro. */
export const GESTO = 14;
export const VUELTO = 9;

const RAD = Math.PI / 180;
const GIRO = { muerto: 3, tope: 30, curva: 1.4 };
const PEDAL = { muerto: 4, tope: 16 };
/** En el avión se afina más: para posarlo hacen falta medias tintas. */
const MORRO = { muerto: 2.5, tope: 21, curva: 1.25 };

const lim = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const punto = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const por = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
const resta = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unidad = (a: Vec): Vec => por(a, 1 / (Math.hypot(...a) || 1));

/** Dirección «arriba» en los ejes del móvil (x a su derecha, y hacia su borde de arriba, z sale de la pantalla). */
export function arriba(beta: number, gamma: number): Vec {
  const b = beta * RAD;
  const g = gamma * RAD;
  return [-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g)];
}

/** Lo que se ha inclinado el móvil desde `centro`: hacia dónde y, de largo, cuántos grados. */
function cambio(v: Vec, centro: Vec): Vec {
  const c = lim(punto(v, centro), -1, 1);
  return por(unidad(resta(v, por(centro, c))), Math.acos(c) / RAD);
}

export const inclinado = (v: Vec, centro: Vec): number => Math.hypot(...cambio(v, centro));

/** ¿Vale `v` como gesto hacia delante? No, si es corto o se parece más al de la derecha (o izquierda). */
export function esAdelante(v: Vec, centro: Vec, derecha: Vec): boolean {
  const d = cambio(v, centro);
  return Math.hypot(...d) >= GESTO && Math.abs(punto(unidad(d), unidad(cambio(derecha, centro)))) < 0.7;
}

/** Aprende de los dos gestos: la postura cómoda, inclinado a la derecha e inclinado hacia delante. */
export function aprende(centro: Vec, aDerecha: Vec, aDelante: Vec): Postura {
  const derecha = unidad(cambio(aDerecha, centro));
  // Los dos gestos van en cruz: del segundo solo hace falta saber hacia qué lado.
  const recto = cruz(centro, derecha);
  return { centro, derecha, adelante: por(recto, punto(recto, cambio(aDelante, centro)) < 0 ? -1 : 1) };
}

/** La misma derecha y el mismo «adelante» con otra postura cómoda. */
export function centrar(p: Postura, v: Vec): Postura {
  // El giro más corto que lleva el centro de antes al de ahora.
  const eje = cruz(p.centro, v);
  const c = punto(p.centro, v);
  if (c < -0.9) return p;
  const lleva = (a: Vec): Vec => {
    const g = cruz(eje, a);
    const h = cruz(eje, g);
    return unidad([0, 1, 2].map((i) => a[i] + g[i] + h[i] / (1 + c)) as unknown as Vec);
  };
  return { centro: v, derecha: lleva(p.derecha), adelante: lleva(p.adelante) };
}

/**
 * Lo aprendido otro día, con el móvil cogido como ahora. Si está al revés o de pie, primero se le da la
 * vuelta sobre su pantalla, que es como lo gira una persona. Casi plano no se nota: se deja como estaba.
 */
export function acomoda(p: Postura, v: Vec): Postura {
  const [a, b] = [p.centro, v].map((x) => Math.hypot(x[0], x[1]));
  if (Math.min(a, b) < 0.45) return centrar(p, v);
  const g = Math.atan2(v[1], v[0]) - Math.atan2(p.centro[1], p.centro[0]);
  const vuelta = ([x, y, z]: Vec): Vec => [x * Math.cos(g) - y * Math.sin(g), x * Math.sin(g) + y * Math.cos(g), z];
  return centrar({ centro: vuelta(p.centro), derecha: vuelta(p.derecha), adelante: vuelta(p.adelante) }, v);
}

export function leer(v: Vec, p: Postura): Volante {
  const d = cambio(v, p.centro);
  const grados = punto(d, p.derecha);
  const cabeceo = punto(d, p.adelante);
  const giro = lim((Math.abs(grados) - GIRO.muerto) / (GIRO.tope - GIRO.muerto), 0, 1) ** GIRO.curva;
  // Al girar mucho la muñeca se va algo hacia delante o atrás: se perdona.
  const muerto = PEDAL.muerto + Math.abs(grados) * 0.15;
  const pedal = lim((Math.abs(cabeceo) - muerto) / (PEDAL.tope - PEDAL.muerto), 0, 1);
  return { giro: Math.sign(grados) * giro || 0, pedal: Math.sign(cabeceo) * pedal || 0, grados };
}
/** Como el pedal, para el avión: hacia delante, positivo. */
export function leerMorro(v: Vec, p: Postura): number {
  const d = cambio(v, p.centro);
  const cabeceo = punto(d, p.adelante);
  const muerto = MORRO.muerto + Math.abs(punto(d, p.derecha)) * 0.1;
  return Math.sign(cabeceo) * lim((Math.abs(cabeceo) - muerto) / (MORRO.tope - MORRO.muerto), 0, 1) ** MORRO.curva || 0;
}
