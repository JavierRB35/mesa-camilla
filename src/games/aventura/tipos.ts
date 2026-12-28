/**
 * La aventura por capítulos: aquí solo hay formas. Cada capítulo es una lista de pasos (escenas que se leen,
 * pruebas que se juegan y tramos que se conducen) y cada prueba usa una mecánica de `mecanicas/`.
 */
import type { Sfx } from '../../core/audio';

export type Quien = 'anselmo' | 'remedios' | 'lola' | 'puri' | 'modesto' | 'vera' | 'teo' | 'amparo' | 'nadie';

export type Gesto = 'sorprendido' | 'sospechoso';
export interface Linea {
  q: Quien;
  x: string;
  /** Con qué cara. Si no se dice, quien exclama se sorprende. */
  g?: Gesto;
  /** Otro sitio desde esta línea. */
  fondo?: string;
  /** Un objeto en primer plano mientras se lee: clave de `cuaderno.ts` o de `arte.ts`. */
  cosa?: string;
}

/** Lo que devuelve una mecánica cuando se toca algo. */
export interface Res<S> {
  s: S;
  /** Se ha fallado, y esto es lo que se dice. */
  mal?: string;
  /** Lo que se comenta sin ser un fallo. */
  dice?: string;
  son?: Sfx;
}

/** Con lo que pinta una mecánica: de dónde salen las imágenes. */
export interface Ver {
  img(clave: string): string;
  /** Lo mismo, por capas: hay fondos que son una pintura con cosas encima. */
  capas(clave: string): string[];
}

/**
 * Una mecánica son funciones puras: el estado es JSON (se guarda tras cada toque) y lo que se toca llega como
 * un texto corto, el `data-a` del botón. Así valen igual el mando, el ratón y el móvil, y las pruebas pueden
 * demostrar que cada enigma se resuelve jugando `solucion`.
 */
export interface Mecanica<D = any, S = any> {
  crea(d: D): S;
  toca(d: D, s: S, a: string): Res<S>;
  hecha(d: D, s: S): boolean;
  pinta(d: D, s: S, v: Ver): string;
  /** Los toques que la resuelven desde el principio. */
  solucion(d: D): string[];
  /** Lo que está mal en los datos (ambigüedades, imposibles). Vacío si todo está bien. */
  repasa(d: D): string[];
  /** Un dato que cambia con la prueba y que ve otra persona, no quien lleva el mando. */
  aviso?(d: D, s: S): string | null;
  /** Las flechas mueven algo del dibujo en lugar del foco. */
  flechas?: true;
}

export interface Prueba {
  t: 'prueba';
  id: string;
  /** Qué juego de la mesa es, para la cabecera: «Dominó». */
  juego: string;
  titulo: string;
  pide: string;
  mec: string;
  d: unknown;
  fondo?: string;
  /** Lo que hay que saber. Con móviles se reparte; con el mando se lee en la tele. */
  datos?: string[];
  /** Tres: por dónde mirar, un dato y cómo se hace. */
  pistas: readonly [string, string, string];
  /** Lo que se cuenta al resolverla. */
  bien: Linea[];
  da?: string[];
  /** Signos del alfabeto de Amparo que se aprenden. */
  letras?: string;
  /** Si es un paso de una caja: cuál es y qué número de cerradura. */
  caja?: readonly [string, number];
  /** Una cereza bordada escondida. */
  cereza?: true;
  /** No se puede pedir que se resuelva sola. */
  siempre?: true;
}
export interface Escena {
  t: 'escena';
  id: string;
  fondo: string;
  lineas: Linea[];
  da?: string[];
  letras?: string;
}
export interface Conduce {
  t: 'conduce';
  id: string;
  juego: 'avion' | 'autobus' | 'carrera';
  titulo: string;
  pide: string;
  fondo: string;
  bien: Linea[];
  da?: string[];
}
export type Paso = Escena | Prueba | Conduce;

export interface Capitulo {
  titulo: string;
  lugar: string;
  fondo: string;
  pasos: Paso[];
  /** Lo que se ha descubierto, para el final del capítulo y el resumen al volver. */
  resumen: string;
}
