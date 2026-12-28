/**
 * A ciegas (aprobado por Javi el 27-12-2026). Reglas, sin pantalla.
 *
 * Rondas a ciegas: todos dibujan a la vez en su móvil, que se queda en blanco, un objeto distinto y
 * secreto. Después la tele repite cada dibujo trazo a trazo y los demás lo adivinan en voz alta; el
 * autor marca quién ha acertado (dos, si empatan). Quien acierta suma 3 puntos al principio del
 * dibujo, 2 hacia la mitad y 1 al final, y el autor, lo mismo. Si nadie acierta, no puntúa nadie.
 *
 * Ronda especial, «El lápiz loco»: por turnos, cada uno dibuja mirando la tele, pero el lápiz va en
 * espejo, del revés, girado o con retraso. Mientras, los demás adivinan.
 *
 * Se puede jugar también solo a ciegas o solo con el lápiz loco (varios turnos, los mismos para todos).
 *
 * Al final, la galería: todos votan el dibujo más desastroso (no el suyo), que suma 1 punto.
 */
import { cuentaPuntos, descodifica, codifica, LADO, MAX_PUNTOS, valido } from './trazos';
import type { Nivel } from './palabras';

export type Truco = 'espejo' | 'reves' | 'giro' | 'retraso';
export const TRUCOS: Truco[] = ['espejo', 'retraso', 'reves', 'giro'];
/** Cuánto tarda en salir en la tele lo que se dibuja con «retraso». */
export const RETRASO_MS = 1300;
/** Segundos para dibujar con el lápiz loco. */
export const LOCO_SEG = 50;
/** Tras el último trazo, lo que se deja para seguir adivinando. */
export const EXTRA_MS = 15000;
/** Del grito al toque en el móvil: lo que se perdona al decidir cuántos puntos vale. */
export const REFLEJOS_MS = 1500;

export type Fase = 'prep' | 'dibuja' | 'ensena' | 'solucion' | 'turno' | 'loco' | 'galeria' | 'premio' | 'fin';

export interface Dibujo {
  autor: number;
  /** Con artículo: «una vaca». */
  palabra: string;
  trazos: string[];
  /** Solo en la ronda especial. */
  truco: Truco | null;
  /** Quién lo ha acertado: nadie, uno o dos a la vez. */
  quien: number[];
  /** Lo que valía al acabar: 3, 2 o 1. */
  vale: number;
}

export interface CState {
  n: number;
  /** Rondas a ciegas; la especial va después. Cero: solo el lápiz loco. */
  rondas: number;
  loco: boolean;
  /** Turnos de cada uno con el lápiz loco. Sin nada, uno. */
  vueltas?: number;
  nivel: Nivel | 'mezcla';
  /** Segundos para dibujar a ciegas. */
  seg: number;
  semilla: number;
  fase: Fase;
  /** De 1 a `rondas`; `rondas + 1` es la especial. */
  ronda: number;
  /** Listos para empezar (prep) o con el dibujo entregado (dibuja). */
  listos: boolean[];
  /** Ya ha pedido otro objeto en esta ronda. */
  cambiado: boolean[];
  /** Todos los dibujos de la partida, por orden. */
  dibujos: Dibujo[];
  /** Los que se enseñan en esta ronda (en la especial, a quién le toca), y por cuál se va. */
  cola: number[];
  pos: number;
  /** Voto de cada uno en la galería: índice en `dibujos`. */
  votos: (number | null)[];
  /** Los más votados (varios, si empatan). */
  desastres: number[];
}

/** De dónde salen las palabras: la pantalla evita las de las últimas partidas. */
export type Saco = (fuera: string[]) => string;

export function create(n: number, o: { rondas: number; loco: boolean; vueltas?: number; nivel: Nivel | 'mezcla'; seg: number }, seed: number): CState {
  return {
    n, ...o, semilla: Math.abs(Math.floor(seed)) % 1000, fase: 'prep', ronda: 1,
    listos: Array(n).fill(false), cambiado: Array(n).fill(false), dibujos: [], cola: [], pos: 0, votos: Array(n).fill(null), desastres: [],
  };
}

export const especial = (s: CState): boolean => s.ronda > s.rondas;
/** Turnos de lápiz loco en toda la partida: los mismos para cada uno. */
const turnos = (s: CState): number => s.n * (s.vueltas ?? 1);
/** El dibujo que se está enseñando o haciendo en la tele. */
export function actual(s: CState): Dibujo | null {
  return s.fase === 'ensena' || s.fase === 'solucion' || s.fase === 'turno' || s.fase === 'loco' ? (s.dibujos[s.cola[s.pos]] ?? null) : null;
}
/** Dónde está en `dibujos` el que hace este asiento en la ronda a ciegas en curso. */
const suyo = (s: CState, seat: number): number => s.dibujos.length - s.n + seat;
export function miDibujo(s: CState, seat: number): Dibujo | null {
  if (s.fase === 'dibuja') return s.dibujos[suyo(s, seat)] ?? null;
  const d = actual(s);
  return d?.autor === seat ? d : null;
}
const usadas = (s: CState): string[] => s.dibujos.map((d) => d.palabra);
const cambia = (s: CState, i: number, d: Partial<Dibujo>): Dibujo[] => s.dibujos.map((x, k) => (k === i ? { ...x, ...d } : x));
const nuevo = (autor: number, palabra: string, truco: Truco | null = null): Dibujo => ({ autor, palabra, trazos: [], truco, quien: [], vale: 0 });

// ---------- Dibujar ----------

export function listo(s: CState, seat: number, si = true): CState {
  if ((s.fase !== 'prep' && s.fase !== 'dibuja') || s.listos[seat] === si) return s;
  return { ...s, listos: s.listos.map((x, i) => (i === seat ? si : x)) };
}

/** Reparte los objetos, todos distintos, y empieza a correr el tiempo. */
export function repartir(s: CState, saco: Saco): CState {
  if (s.fase !== 'prep') return s;
  const fuera = usadas(s);
  const mas = Array.from({ length: s.n }, (_, i) => {
    const p = saco(fuera);
    fuera.push(p);
    return nuevo(i, p);
  });
  return { ...s, fase: 'dibuja', dibujos: [...s.dibujos, ...mas], listos: Array(s.n).fill(false), cambiado: Array(s.n).fill(false) };
}

/** Otro objeto, una vez por ronda y solo si aún no se ha dibujado nada. */
export function otroObjeto(s: CState, seat: number, saco: Saco): CState | string {
  const d = miDibujo(s, seat);
  if (s.fase !== 'dibuja' || !d) return 'Ahora no se puede cambiar.';
  if (s.cambiado[seat]) return 'Solo se puede cambiar una vez.';
  if (d.trazos.length) return 'Ya has empezado a dibujar.';
  return { ...s, dibujos: cambia(s, suyo(s, seat), { palabra: saco(usadas(s)) }), cambiado: s.cambiado.map((x, i) => x || i === seat) };
}

/** Lo que el lápiz loco hace con cada punto. */
export function tuerce(truco: Truco | null, p: string): string {
  if (!truco || truco === 'retraso') return p;
  return codifica(descodifica(p).map(([x, y]) => (truco === 'espejo' ? [LADO - x, y] : truco === 'reves' ? [x, LADO - y] : [LADO - y, x])));
}

/**
 * Añade un trozo de trazo. `t` es el número del trazo: el siguiente empieza uno nuevo y el último lo
 * alarga (el móvil manda los trazos largos por partes).
 */
export function traza(s: CState, seat: number, t: number, p: unknown): CState | string {
  const i = s.fase === 'dibuja' ? suyo(s, seat) : s.fase === 'loco' ? s.cola[s.pos] : -1;
  const d = s.dibujos[i];
  if (!d || d.autor !== seat) return 'Ahora no toca dibujar.';
  if (!valido(p) || (t !== d.trazos.length && t !== d.trazos.length - 1) || t < 0) return 'Ese trazo no ha llegado bien.';
  if (cuentaPuntos(d.trazos) + p.length / 4 > MAX_PUNTOS) return 'Se ha acabado la tinta.';
  const x = tuerce(d.truco, p);
  return { ...s, dibujos: cambia(s, i, { trazos: t === d.trazos.length ? [...d.trazos, x] : d.trazos.map((y, k) => (k === t ? y + x : y)) }) };
}

export function borra(s: CState, seat: number): CState {
  const i = s.fase === 'dibuja' ? suyo(s, seat) : s.fase === 'loco' ? s.cola[s.pos] : -1;
  return s.dibujos[i]?.autor === seat ? { ...s, dibujos: cambia(s, i, { trazos: [] }) } : s;
}

/** Se acaba el tiempo: a enseñar los dibujos. Quien no ha dibujado nada no sale. */
export function recoger(s: CState): CState {
  if (s.fase !== 'dibuja') return s;
  // Cada ronda empieza por uno distinto.
  const cola = Array.from({ length: s.n }, (_, k) => suyo(s, (k + s.ronda - 1) % s.n)).filter((i) => s.dibujos[i].trazos.length);
  const r = { ...s, cola, pos: 0 };
  return cola.length ? { ...r, fase: 'ensena' } : otraRonda(r);
}

// ---------- El lápiz loco ----------

function turnoLoco(s: CState, pos: number, saco: Saco): CState {
  const autor = pos % s.n;
  // Con jugadores pares se corre uno en cada vuelta: así a nadie le toca siempre el mismo truco.
  const corre = s.n % 2 ? 0 : Math.floor(pos / s.n);
  const d = nuevo(autor, saco(usadas(s)), TRUCOS[(s.semilla + pos + corre) % TRUCOS.length]);
  return { ...s, fase: 'turno', dibujos: [...s.dibujos, d], cola: [...s.cola.slice(0, pos), s.dibujos.length], pos };
}

export function empezarLoco(s: CState): CState {
  return s.fase === 'turno' ? { ...s, fase: 'loco' } : s;
}

/** Vuelve a empezar el dibujo en curso (se retoma una partida guardada a medio dibujar). */
export function repetirLoco(s: CState): CState {
  return s.fase === 'loco' ? { ...s, fase: 'turno', dibujos: cambia(s, s.cola[s.pos], { trazos: [] }) } : s;
}

// ---------- Adivinar ----------

/** Lo que vale acertar cuando va dibujada esta parte (0 a 1; más de 1: ya está entero). */
export function valor(parte: number): number {
  return parte < 0.4 ? 3 : parte < 0.8 ? 2 : 1;
}

/** El autor (o la tele) dice quién ha acertado; `null`, que nadie. Se para y se enseña la respuesta. */
export function marcar(s: CState, who: number | null, vale: number): CState | string {
  const i = s.cola[s.pos];
  const d = s.dibujos[i];
  if (!d || (s.fase !== 'ensena' && s.fase !== 'loco')) return 'Ahora no hay nada que adivinar.';
  if (who !== null && (who === d.autor || !Number.isInteger(who) || who < 0 || who >= s.n)) return 'Tiene que ser uno de los demás.';
  return { ...s, fase: 'solucion', dibujos: cambia(s, i, { quien: who === null ? [] : [who], vale }) };
}

/** Con la respuesta a la vista, el autor aún puede quitar o añadir a alguien (dos como mucho). */
export function corregir(s: CState, who: number): CState | string {
  const i = s.cola[s.pos];
  const d = s.dibujos[i];
  if (!d || s.fase !== 'solucion') return 'Eso ya pasó.';
  if (who === d.autor || !Number.isInteger(who) || who < 0 || who >= s.n) return 'Tiene que ser uno de los demás.';
  const quien = d.quien.includes(who) ? d.quien.filter((x) => x !== who) : [...d.quien, who].slice(-2);
  return { ...s, dibujos: cambia(s, i, { quien }) };
}

function otraRonda(s: CState): CState {
  if (s.ronda < s.rondas) return { ...s, fase: 'prep', ronda: s.ronda + 1, listos: Array(s.n).fill(false), cola: [], pos: 0 };
  if (s.loco && s.ronda === s.rondas) return { ...s, fase: 'prep', ronda: s.ronda + 1, listos: Array(s.n).fill(false), cola: [], pos: 0 };
  return candidatos(s).length > 1 ? { ...s, fase: 'galeria', cola: [], pos: 0 } : { ...s, fase: 'fin', cola: [], pos: 0 };
}

/** Empieza la ronda especial: el primer turno del lápiz loco. */
export function abrirLoco(s: CState, saco: Saco): CState {
  return s.fase === 'prep' && especial(s) ? turnoLoco({ ...s, cola: [] }, 0, saco) : s;
}

/** Después de la respuesta (o si se salta un turno): el siguiente dibujo, ronda, o la galería. */
export function seguir(s: CState, saco: Saco): CState {
  if (s.fase !== 'solucion' && s.fase !== 'turno') return s;
  if (especial(s)) return s.pos + 1 < turnos(s) ? turnoLoco(s, s.pos + 1, saco) : otraRonda(s);
  return s.pos + 1 < s.cola.length ? { ...s, fase: 'ensena', pos: s.pos + 1 } : otraRonda(s);
}

/** ¿Acaba aquí la ronda? */
export const ultimo = (s: CState): boolean => (especial(s) ? (s.pos + 1) % s.n === 0 : s.pos + 1 >= s.cola.length);

// ---------- La galería ----------

/** Los dibujos que se cuelgan: todos los que tienen algo dibujado. */
export function candidatos(s: CState): number[] {
  return s.dibujos.flatMap((d, i) => (d.trazos.length ? [i] : []));
}

export function votar(s: CState, seat: number, i: number): CState | string {
  if (s.fase !== 'galeria') return 'La votación ya ha terminado.';
  if (!candidatos(s).includes(i)) return 'Ese dibujo no está en la galería.';
  if (s.dibujos[i].autor === seat) return 'El tuyo no vale: vota el de otro.';
  return { ...s, votos: s.votos.map((v, k) => (k === seat ? i : v)) };
}

export function cerrarVotos(s: CState): CState {
  if (s.fase !== 'galeria') return s;
  const cuenta = candidatos(s).map((i) => s.votos.filter((v) => v === i).length);
  const mas = Math.max(0, ...cuenta);
  return { ...s, fase: 'premio', desastres: mas ? candidatos(s).filter((_, k) => cuenta[k] === mas) : [] };
}

export function acabar(s: CState): CState {
  return s.fase === 'premio' ? { ...s, fase: 'fin' } : s;
}

// ---------- Puntos ----------

/** Lo que gana cada uno con un dibujo. */
export function gana(s: CState, d: Dibujo): number[] {
  return Array.from({ length: s.n }, (_, i) => (d.quien.length && (i === d.autor || d.quien.includes(i)) ? d.vale : 0));
}

export function puntos(s: CState): number[] {
  const p = Array<number>(s.n).fill(0);
  for (const d of s.dibujos) gana(s, d).forEach((x, i) => (p[i] += x));
  // Con empate a votos, un punto para cada autor; a uno mismo no se le da dos veces.
  for (const a of new Set(s.desastres.map((i) => s.dibujos[i].autor))) p[a]++;
  return p;
}

export function ganadores(s: CState): number[] {
  const p = puntos(s);
  const top = Math.max(...p);
  return p.flatMap((x, i) => (x === top ? [i] : []));
}
