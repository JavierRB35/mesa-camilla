/**
 * La tarta del saber. Una ruleta decide el tema y todos contestan a la vez, cada uno en su móvil.
 * Dos aciertos de un tema completan su porción de la tarta. En la partida completa gana quien, con
 * las seis porciones, acierta la pregunta final; en la corta, quien tenga más porciones tras un
 * número fijo de preguntas (a igualdad, más aciertos, y si no, pregunta de desempate).
 */
import type { Nivel } from './banco';

export const N_TEMAS = 6;
/** Aciertos de un tema que hacen una porción. */
export const POR_PORCION = 2;
export const SEGUNDOS = 20;
/** Tras estas preguntas de desempate sin que nadie se destaque, la victoria se comparte. */
export const MAX_DESEMPATES = 5;

/** quien: cada uno dice con cuántas respuestas juega. gira → pregunta → solucion, y vuelta a girar. */
export type Fase = 'quien' | 'gira' | 'pregunta' | 'solucion' | 'fin';

export interface Actual {
  id: string;
  tema: number;
  /** Qué respuesta va en cada letra: 0 es la buena; 1, 2 y 3, las falsas en su orden. */
  orden: number[];
}

export interface TState {
  n: number;
  modo: 'completa' | 'corta';
  /** Preguntas de la partida corta. */
  total: number;
  nivel: Nivel | 'mezcla';
  fase: Fase;
  /** Cuántas respuestas ve cada uno: 4, o 2 los peques. 0: aún no lo ha dicho. */
  opciones: number[];
  /** Aciertos de cada asiento en cada tema, hasta POR_PORCION. */
  hits: number[][];
  /** Todos los aciertos de cada uno, también los de temas ya completos. */
  aciertos: number[];
  /** Preguntas hechas, contando la que está en juego. */
  num: number;
  /** Las que ya han salido en esta partida. */
  usadas: string[];
  actual: Actual | null;
  /** Qué respuesta ha dado cada uno (0 la buena; null, ninguna). */
  dadas: (number | null)[];
  /** Quienes se juegan la partida en esta pregunta (final o desempate). Vacío: pregunta normal. */
  finalistas: number[];
  desempates: number;
  ganadores: number[];
  /** Quién ha pedido seguir tras la solución. */
  listos: boolean[];
}

export interface Opciones {
  modo: 'completa' | 'corta';
  total: number;
  nivel: Nivel | 'mezcla';
}

export function create(n: number, o: Opciones): TState {
  return {
    n,
    modo: o.modo,
    total: o.total,
    nivel: o.nivel,
    fase: 'quien',
    opciones: Array(n).fill(0),
    hits: Array.from({ length: n }, () => Array(N_TEMAS).fill(0)),
    aciertos: Array(n).fill(0),
    num: 0,
    usadas: [],
    actual: null,
    dadas: Array(n).fill(null),
    finalistas: [],
    desempates: 0,
    ganadores: [],
    listos: Array(n).fill(false),
  };
}

export const porciones = (s: TState, seat: number): number => s.hits[seat].filter((h) => h >= POR_PORCION).length;
export const completa = (s: TState, seat: number): boolean => porciones(s, seat) === N_TEMAS;
/** ¿Se decide la partida en esta pregunta? */
export const esFinal = (s: TState): boolean => s.finalistas.length > 0;
export const haAcertado = (s: TState, seat: number): boolean => s.dadas[seat] === 0;

/** Cada uno elige si juega con cuatro respuestas o con dos. */
export function elegirOpciones(s: TState, seat: number, cuantas: number): TState {
  if (s.fase !== 'quien' || (cuantas !== 2 && cuantas !== 4) || seat < 0 || seat >= s.n) return s;
  return { ...s, opciones: s.opciones.map((x, i) => (i === seat ? cuantas : x)) };
}

/** Empieza la partida; quien no haya dicho nada juega con las cuatro. */
export function empezar(s: TState): TState {
  return s.fase === 'quien' ? { ...s, fase: 'gira', opciones: s.opciones.map((x) => x || 4) } : s;
}

/** Los temas que puede sacar la ruleta: los que aún le sirven a alguien (si no queda ninguno, todos). */
export function temasUtiles(s: TState): number[] {
  const all = Array.from({ length: N_TEMAS }, (_, t) => t);
  const useful = all.filter((t) => s.hits.some((h) => h[t] < POR_PORCION));
  return useful.length ? useful : all;
}

/** La ruleta: un tema al azar entre los útiles, sin repetir el de la pregunta anterior si hay otro. */
export function girar(s: TState, rnd: () => number): number {
  const useful = temasUtiles(s);
  const other = useful.filter((t) => t !== s.actual?.tema);
  const from = other.length ? other : useful;
  return from[Math.floor(rnd() * from.length)];
}

export function baraja(rnd: () => number): number[] {
  const o = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [o[i], o[j]] = [o[j], o[i]];
  }
  return o;
}

export function preguntar(s: TState, tema: number, id: string, rnd: () => number): TState {
  if (s.fase !== 'gira') return s;
  return { ...s, fase: 'pregunta', num: s.num + 1, usadas: [...s.usadas, id], actual: { id, tema, orden: baraja(rnd) }, dadas: Array(s.n).fill(null), listos: Array(s.n).fill(false) };
}

/** Las letras (0–3) que ve un asiento: todas, o la buena y la falsa menos parecida. */
export function letrasDe(s: TState, seat: number): number[] {
  if (!s.actual) return [];
  const todas = [0, 1, 2, 3];
  return s.opciones[seat] === 2 ? todas.filter((l) => s.actual!.orden[l] === 0 || s.actual!.orden[l] === 3) : todas;
}

/** Contesta con una letra. Se contesta una sola vez. */
export function contestar(s: TState, seat: number, letra: number): TState | string {
  if (s.fase !== 'pregunta' || !s.actual) return 'Ya no se puede contestar.';
  if (seat < 0 || seat >= s.n) return 'Este asiento no juega.';
  if (s.dadas[seat] !== null) return 'Ya has contestado.';
  if (!letrasDe(s, seat).includes(letra)) return 'Esa respuesta no vale.';
  return { ...s, dadas: s.dadas.map((x, i) => (i === seat ? s.actual!.orden[letra] : x)) };
}

export const todosHanContestado = (s: TState): boolean => s.dadas.every((d) => d !== null);

/** Se acaba el tiempo (o han contestado todos): reparte aciertos y mira si alguien ha ganado. */
export function resolver(s: TState): TState {
  if (s.fase !== 'pregunta' || !s.actual) return s;
  const t = s.actual.tema;
  const ok = s.dadas.map((d) => d === 0);
  const hits = s.hits.map((h, i) => (ok[i] ? h.map((x, k) => (k === t ? Math.min(POR_PORCION, x + 1) : x)) : h));
  const next: TState = { ...s, fase: 'solucion', hits, aciertos: s.aciertos.map((a, i) => a + (ok[i] ? 1 : 0)) };

  if (s.finalistas.length) {
    const winners = s.finalistas.filter((i) => ok[i]);
    if (winners.length === 1) return { ...next, ganadores: winners };
    // Final de la completa sin acierto: lo intentan otra vez, junto con quien acabe de completar la suya.
    if (s.modo === 'completa' && !winners.length && !s.desempates) return { ...next, finalistas: seats(next).filter((i) => completa(next, i)) };
    // Desempate. Aciertan varios: solo ellos siguen. No acierta ninguno: siguen los que estaban.
    const desempates = s.desempates + 1;
    const left = winners.length ? winners : s.finalistas;
    return desempates > MAX_DESEMPATES ? { ...next, desempates, ganadores: left } : { ...next, desempates, finalistas: left };
  }

  if (s.modo === 'corta') {
    if (s.num < s.total) return next;
    const top = mejores(next);
    return top.length === 1 ? { ...next, ganadores: top } : { ...next, finalistas: top };
  }
  return { ...next, finalistas: seats(next).filter((i) => completa(next, i)) };
}

const seats = (s: TState): number[] => Array.from({ length: s.n }, (_, i) => i);

/** Quienes van en cabeza: más porciones y, a igualdad, más aciertos de los que cuentan para la tarta. */
export function mejores(s: TState): number[] {
  const val = seats(s).map((i) => porciones(s, i) * 100 + s.hits[i].reduce((a, b) => a + b, 0));
  const top = Math.max(...val);
  return seats(s).filter((i) => val[i] === top);
}

export function pedirSeguir(s: TState, seat: number): TState {
  return s.fase === 'solucion' && !s.listos[seat] ? { ...s, listos: s.listos.map((x, i) => x || i === seat) } : s;
}

/** Tras ver la solución: a girar otra vez, o al diploma si ya hay quien gane. */
export function seguir(s: TState): TState {
  if (s.fase !== 'solucion') return s;
  return { ...s, fase: s.ganadores.length ? 'fin' : 'gira', listos: Array(s.n).fill(false) };
}
