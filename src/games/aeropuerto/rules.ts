/**
 * Última llamada (aprobado por Javi el 28-12-2026). Reglas, sin pantalla.
 *
 * Todos llevan el mismo aeropuerto, cada uno con uno o varios puestos en su móvil. A cada persona le
 * salen avisos que casi siempre arregla otra: hay que decirlos en voz alta. Los que no se arreglan a
 * tiempo gastan la paciencia de los pasajeros, que es la vida del equipo; si llega a cero, se cierra.
 *
 * Una jornada son cinco turnos de dos minutos, cada vez con más prisa y un lío nuevo. Entre turno y
 * turno se elige una mejora por votación. Con los nervios llegan los apuros: el café en el panel, tu
 * madre al teléfono, quien pregunta por el baño.
 *
 * El tiempo entra por `avanza`; nada mira el reloj. Las funciones devuelven otro estado y lo que ha
 * pasado (`Suceso[]`), para que la pantalla lo cuente.
 */
import { Rng } from '../../core/rng';
import { CIUDADES, DE_VUELO, mando, MANDOS, PUESTO, PUESTOS, type Mando, type Puesto } from './mandos';

export type Dificultad = 'tranquilo' | 'normal' | 'caos';
export type Fase = 'prep' | 'turno' | 'mejora' | 'balance' | 'fin';
export type Lio = 'nada' | 'niebla' | 'huelga' | 'megafonia' | 'relevo' | 'bichos' | 'puente';
export type Mejora = 'cinta' | 'cafe' | 'maquina' | 'megafono' | 'musica' | 'perro' | 'cartel' | 'sillas' | 'guantes' | 'centralita';
export type ApuroId = 'cafe' | 'madre' | 'bano' | 'jefe' | 'foto';
export type GrupoId = 'inspectora' | 'tazas' | 'foto' | 'silencio' | 'ola';

export interface Aviso {
  id: number;
  /** A quién le sale. */
  para: number;
  /** Mando que lo arregla, y con qué opción (−1: no tiene). */
  m: string;
  v: number;
  txt: string;
  queda: number;
  total: number;
  /** Vuelo del que es un paso, o null. */
  vuelo: number | null;
}
export interface Vuelo {
  id: number;
  ciudad: string;
  /** Sale (o llega). */
  sale: boolean;
  pasos: Puesto[];
  paso: number;
  /** Vueltas que ha dado sin poder aterrizar. */
  vueltas: number;
  /** Cosas que le han salido mal. */
  mal: number;
  /** Sitio que ocupa en la tele (0 a 5). */
  sitio: number;
}
export interface Apuro {
  id: ApuroId;
  /** Toques que faltan (café) o veces que ha vuelto (los demás). */
  n: number;
  queda: number;
  /** Escuchando el audio del jefe: no se puede tocar nada. */
  oyendo: number;
  /** Cuál de sus textos toca: el mismo apuro vuelve varias veces por jornada. */
  cual: number;
}
export interface Grupo {
  id: GrupoId;
  queda: number;
  /** Lo que lleváis todos apretando a la vez. */
  juntos: number;
  dedos: boolean[];
}
export interface Cuentas {
  hechos: number;
  /** Avisos suyos (de sus mandos) que acabaron mal. */
  fallos: number;
  /** Avisos que cantó y se arreglaron. */
  cantados: number;
  /** Avisos que le salieron y se perdieron. */
  callados: number;
  /** Botones pulsados sin que hiciera falta. */
  balde: number;
  golpes: number;
  bichos: number;
  maletas: number;
  madre: number;
  cafes: number;
  bano: number;
  /** El arreglo más rápido, en ms (0: ninguno). */
  rapido: number;
}
export interface UState {
  n: number;
  dif: Dificultad;
  turnos: number;
  /** Lo que dura cada turno, en ms. */
  dura: number;
  semilla: number;
  fase: Fase;
  /** De 1 a `turnos`. */
  turno: number;
  t: number;
  paciencia: number;
  cerrado: boolean;
  lios: Lio[];
  /** Quién lleva cada puesto. */
  duenos: Record<Puesto, number>;
  /** Mandos en juego y quién tiene cada uno. */
  panel: { m: string; seat: number }[];
  avisos: Aviso[];
  /** Lo que falta para que a cada uno le salga otro aviso. */
  espera: number[];
  vuelos: Vuelo[];
  sig: number;
  apuros: (Apuro | null)[];
  /** Lo que falta para el siguiente apuro. */
  lioPersonal: number;
  grupo: Grupo | null;
  /** Cuándo toca el momento de grupo, contando hacia atrás el turno (−1: ya ha salido o no hay). */
  grupoEn: number;
  /** Momentos de grupo que ya han salido: no se repiten hasta agotarlos. */
  grupos: GrupoId[];
  /** Cuántas veces ha salido cada apuro (la cuenta no empieza siempre en la misma frase). */
  cuales: Record<ApuroId, number>;
  /** Relevo o cambio de manos de la huelga: cuándo toca. */
  cambioEn: number;
  /** Mandos atascados por pulsar al tuntún, y lo que les queda. */
  atasco: Record<string, number>;
  /** Mandos con un aviso recién arreglado o caducado: un toque doble, o llegar tarde por los pelos, no es pulsar por pulsar. */
  recien: Record<string, number>;
  mejoras: Mejora[];
  oferta: Mejora[];
  votos: (number | null)[];
  /** Cuánto se estiran o se encogen los avisos según se dé la partida (1: lo normal). */
  ritmo: number;
  /** Usos que quedan en este turno del perro y del cartel. */
  perro: number;
  cartel: number;
  peques: boolean[];
  listos: boolean[];
  /** Nervios de cada uno, de 0 a 3. */
  nervios: number[];
  cuentas: Cuentas[];
  /** Vuelos que han salido o llegado, y cuántos sin un solo fallo. */
  volados: number;
  finos: number;
  arreglados: number;
  perdidos: number;
  /** Del turno en curso, para el resumen. */
  delTurno: { bien: number; mal: number; vuelos: number };
  /** Lo peor que ha pasado, para el periódico del final. */
  titulares: string[];
  /** Mandos que salieron en el turno anterior, y frases ya usadas. */
  vistos: string[];
  dichos: string[];
}

export type Suceso =
  | { k: 'aviso'; seat: number }
  | { k: 'bien'; seat: number; m: string; para: number; vuelo: number | null; rapido: boolean }
  | { k: 'mal'; seat: number; m: string; para: number; vuelo: number | null; txt: string; gratis: boolean }
  | { k: 'vuelta'; vuelo: number; ciudad: string; n: number }
  | { k: 'perro'; m: string }
  | { k: 'balde'; seat: number; m: string }
  | { k: 'nuevo'; vuelo: number }
  | { k: 'vuela'; vuelo: number; ciudad: string; sale: boolean; fino: boolean }
  | { k: 'apuro'; seat: number; id: ApuroId }
  | { k: 'apuroFin'; seat: number; id: ApuroId; como: string }
  | { k: 'grupo'; id: GrupoId }
  | { k: 'grupoFin'; id: GrupoId; bien: boolean }
  | { k: 'cambio'; de: 'relevo' | 'huelga' }
  | { k: 'finTurno'; cerrado: boolean };

// ---------- Cifras (medidas con partidas simuladas en tests/aeropuerto.test.ts) ----------

const NIVEL: Record<Dificultad, { tiempo: number; dano: number; pistas: number; panel: number; aprieta: number }> = {
  tranquilo: { tiempo: 22000, dano: 20, pistas: 0.25, panel: 5, aprieta: 0.986 },
  normal: { tiempo: 17000, dano: 30, pistas: 0.6, panel: 6, aprieta: 0.976 },
  caos: { tiempo: 14000, dano: 35, pistas: 0.85, panel: 6, aprieta: 0.972 },
};
/** Lo que se encoge el tiempo de un turno a otro. */
const PRISA = [1.1, 1, 0.92, 0.85, 0.78];
/**
 * El juego se acopla a quien juega: cada aviso arreglado con tiempo de sobra encoge un poco los
 * siguientes, y cada uno que se pierde los alarga. Así aprieta igual a los abuelos que a los primos.
 */
const AFLOJA = 1.08;
const RITMO_MIN = 0.58;
const RITMO_MAX = 1.3;
/** Lo que se recupera por cada aviso arreglado, entre todos. */
const PREMIO = 2;
const DESCANSO = 18;
export const GRUPO_MS = 2500;
const GRUPO_TOTAL = 14000;
const ATASCO_MS = 2500;
const RECIEN_MS = 1600;
/** Vueltas que da un avión antes de aterrizar donde puede. */
const MAX_VUELTAS = 2;
/** Golpes para limpiar el café. */
export const CAFE_GOLPES = 6;
const JEFE_MS = 5000;

export const LIOS_SUELTOS: readonly Lio[] = ['niebla', 'huelga', 'megafonia', 'relevo', 'bichos'];
export const MEJORAS: readonly Mejora[] = ['cinta', 'cafe', 'maquina', 'megafono', 'musica', 'perro', 'cartel', 'sillas', 'guantes', 'centralita'];
const APUROS: readonly ApuroId[] = ['cafe', 'madre', 'bano', 'jefe', 'foto'];
const GRUPOS: readonly GrupoId[] = ['inspectora', 'tazas', 'foto', 'silencio', 'ola'];

const cuenta0 = (): Cuentas => ({ hechos: 0, fallos: 0, cantados: 0, callados: 0, balde: 0, golpes: 0, bichos: 0, maletas: 0, madre: 0, cafes: 0, bano: 0, rapido: 0 });
const lleno = <T>(n: number, v: T): T[] => Array<T>(n).fill(v);

export function create(n: number, o: { dif: Dificultad; turnos: number; seg: number }, seed: number): UState {
  const r = new Rng(seed);
  const sueltos = r.shuffle([...LIOS_SUELTOS]);
  // El primer turno es tranquilo y el último, siempre el puente de agosto.
  const lios = Array.from({ length: o.turnos }, (_, i): Lio => (i === 0 ? 'nada' : i === o.turnos - 1 ? 'puente' : sueltos[(i - 1) % sueltos.length]));
  const s: UState = {
    n, dif: o.dif, turnos: o.turnos, dura: o.seg * 1000, semilla: r.seed, fase: 'prep', turno: 1, t: o.seg * 1000, paciencia: 100, cerrado: false, lios,
    duenos: { factura: 0, control: 0, maletas: 0, embarque: 0, pista: 0, torre: 0 }, panel: [], avisos: [], espera: lleno(n, 0), vuelos: [], sig: 1,
    apuros: lleno<Apuro | null>(n, null), lioPersonal: 0, grupo: null, grupoEn: -1, grupos: [], cuales: { cafe: seed % 3, madre: seed % 6, bano: seed % 5, jefe: seed % 4, foto: seed % 7 }, cambioEn: -1, atasco: {}, recien: {}, mejoras: [], oferta: [], votos: lleno<number | null>(n, null),
    ritmo: 1, perro: 0, cartel: 0, peques: lleno(n, false), listos: lleno(n, false), nervios: lleno(n, 0), cuentas: Array.from({ length: n }, cuenta0),
    volados: 0, finos: 0, arreglados: 0, perdidos: 0, delTurno: { bien: 0, mal: 0, vuelos: 0 }, titulares: [], vistos: [], dichos: [],
  };
  return reparte(s);
}

export const lio = (s: UState): Lio => s.lios[s.turno - 1] ?? 'nada';
export const tiene = (s: UState, m: Mejora): boolean => s.mejoras.includes(m);
const copia = (s: UState): UState => structuredClone(s);
/** Trabaja sobre una copia con su azar y deja la semilla avanzada. */
function con(s: UState, fn: (x: UState, r: Rng, ev: Suceso[]) => void): [UState, Suceso[]] {
  const x = copia(s);
  const r = new Rng(x.semilla);
  const ev: Suceso[] = [];
  fn(x, r, ev);
  x.semilla = r.seed;
  return [x, ev];
}

// ---------- Repartir puestos y mandos ----------

/** Cada turno cambian los puestos y los mandos: nadie se aprende el panel de memoria. */
function reparte(s0: UState): UState {
  return con(s0, (s, r) => {
    const orden = r.shuffle(PUESTOS.map((_, i) => i % s.n));
    PUESTOS.forEach((p, i) => (s.duenos[p] = orden[i]));
    const usados = new Set<string>();
    const cupo = s.turno === 1 ? 4 : s.turno === 2 ? 5 : NIVEL[s.dif].panel;
    s.panel = [];
    for (let seat = 0; seat < s.n; seat++) {
      const mios = PUESTOS.filter((p) => s.duenos[p] === seat);
      for (const p of mios) s.panel.push({ m: DE_VUELO[p], seat });
      const total = Math.max(cupo, mios.length + 1);
      const bichos = lio(s) === 'bichos';
      const sueltos = r.shuffle(MANDOS.filter((m) => !m.vuelo && mios.includes(m.puesto)));
      // Primero, los que no salieron en el turno anterior; con los animales sueltos, los animales.
      const peso = (m: Mando) => (bichos && m.bicho ? -2 : 0) + (s.vistos.includes(m.id) ? 1 : 0);
      sueltos.sort((a, b) => peso(a) - peso(b));
      // Dos filas de opciones, además de las de los vuelos, ya no caben en un móvil pequeño.
      let filas = mios.length;
      const elegidos: Mando[] = [];
      for (const p of mios) {
        // De cada puesto, al menos uno: si no, llevar tres sería llevar solo sus vuelos.
        const m = sueltos.find((x) => x.puesto === p && x.tipo !== 'elige' && !elegidos.includes(x));
        if (m && elegidos.length + mios.length < total) elegidos.push(m);
      }
      for (const m of sueltos) {
        if (elegidos.length + mios.length >= total) break;
        if (elegidos.includes(m) || (m.tipo === 'elige' && filas >= 3)) continue;
        if (m.tipo === 'elige') filas++;
        elegidos.push(m);
      }
      for (const m of elegidos) {
        usados.add(m.id);
        s.panel.push({ m: m.id, seat });
      }
    }
    s.vistos = [...usados];
    if (lio(s) === 'huelga') huelga(s, r);
  })[0];
}

/**
 * La torre está de huelga: cada uno de sus mandos se cambia por otro de otra persona. Uno por uno, para
 * que nadie se quede de brazos cruzados ni con más botones de los que caben en su móvil.
 */
function huelga(s: UState, r: Rng): void {
  const deTorre = (x: { m: string }) => mando(x.m).puesto === 'torre';
  const cuantos = (seat: number) => s.panel.filter((x) => x.seat === seat && deTorre(x)).length;
  // Con más de cuatro filas de opciones, el panel no cabe en un móvil pequeño.
  const llenos = (seat: number) => panelDe(s, seat).filter((m) => m.tipo === 'elige').length >= 4;
  for (const x of r.shuffle(s.panel.filter(deTorre))) {
    const filas = mando(x.m).tipo === 'elige';
    const cabe = (y: { m: string; seat: number }) => {
      const suyo = mando(y.m).tipo === 'elige';
      return suyo === filas || !llenos(filas ? y.seat : x.seat);
    };
    const otros = r.shuffle(s.panel.filter((y) => y.seat !== x.seat && !deTorre(y) && cabe(y)));
    // Se cambia por uno parecido (opciones por opciones) y a quien menos tenga ya de la torre.
    otros.sort((a, b) => cuantos(a.seat) - cuantos(b.seat) || Number((mando(b.m).tipo === 'elige') === filas) - Number((mando(a.m).tipo === 'elige') === filas));
    const y = otros[0];
    if (y) [x.seat, y.seat] = [y.seat, x.seat];
  }
}

export function puestosDe(s: UState, seat: number): Puesto[] {
  return PUESTOS.filter((p) => s.duenos[p] === seat);
}
export const panelDe = (s: UState, seat: number): Mando[] => s.panel.filter((x) => x.seat === seat).map((x) => mando(x.m));

// ---------- Empezar ----------

export function listo(s: UState, seat: number, si = true): UState {
  if (s.fase !== 'prep' || s.listos[seat] === si) return s;
  return { ...s, listos: s.listos.map((x, i) => (i === seat ? si : x)) };
}
/** Avisos más fáciles para esta persona (los peques). Se puede cambiar al principio de cada turno. */
export function peque(s: UState, seat: number, si: boolean): UState {
  return s.fase === 'prep' ? { ...s, peques: s.peques.map((x, i) => (i === seat ? si : x)) } : s;
}

export function empezar(s0: UState): UState {
  if (s0.fase !== 'prep') return s0;
  return con(s0, (s, r) => {
    s.fase = 'turno';
    s.t = s.dura;
    s.avisos = [];
    s.vuelos = [];
    s.atasco = {};
    s.recien = {};
    s.grupo = null;
    s.apuros = lleno<Apuro | null>(s.n, null);
    s.nervios = lleno(s.n, 0);
    s.delTurno = { bien: 0, mal: 0, vuelos: 0 };
    s.perro = tiene(s, 'perro') ? 2 : 0;
    s.cartel = tiene(s, 'cartel') ? 3 : 0;
    // Escalonados: no salen todos los avisos a la vez.
    s.espera = Array.from({ length: s.n }, (_, i) => 700 + i * 900);
    s.grupoEn = s.turno > 1 ? Math.round(s.dura * (0.3 + r.float() * 0.35)) : -1;
    s.cambioEn = lio(s) === 'relevo' ? Math.round(s.dura / 2) : lio(s) === 'huelga' ? s.dura - 30000 : -1;
    s.lioPersonal = s.turno === 1 ? 45000 : 16000;
  })[0];
}

// ---------- El paso del tiempo ----------

const TODOS = (n: number): boolean[] => lleno(n, true);

/** Pasan `dt` milisegundos. `vivos`: quién tiene el móvil conectado; a los demás ni se les pide nada. */
export function avanza(s0: UState, dt: number, vivos: boolean[] = TODOS(s0.n)): [UState, Suceso[]] {
  if (s0.fase !== 'turno') return [s0, []];
  return con(s0, (s, r, ev) => {
    if (s.grupo) return pasaGrupo(s, dt, vivos, ev);
    s.t -= dt;
    for (const x of [s.atasco, s.recien]) for (const k of Object.keys(x)) if ((x[k] -= dt) <= 0) delete x[k];
    // A quien se le ha ido la wifi no se le cuentan los avisos: ni los suyos ni los que dependen de él.
    s.avisos = s.avisos.filter((a) => vivos[a.para] && vivos[de(s, a.m)]);
    for (const a of [...s.avisos]) if ((a.queda -= dt) <= 0) caduca(s, a, r, ev);
    if (s.paciencia <= 0) return cierra(s, true, ev);
    if (s.t <= 0) return cierra(s, false, ev);
    pasaApuros(s, dt, vivos, r, ev);
    if (s.cambioEn >= 0 && s.t <= s.cambioEn) cambia(s, r, ev);
    if (s.grupoEn >= 0 && s.t <= s.grupoEn && vivos.filter(Boolean).length > 1) {
      s.grupoEn = -1;
      const quedan = GRUPOS.filter((g) => !s.grupos.includes(g));
      const id = r.pick(quedan.length ? quedan : GRUPOS);
      s.grupos.push(id);
      s.grupo = { id, queda: GRUPO_TOTAL, juntos: 0, dedos: lleno(s.n, false) };
      ev.push({ k: 'grupo', id: s.grupo.id });
      return;
    }
    // En los últimos segundos no salen avisos que ya no da tiempo a arreglar.
    if (s.t > 6000)
      for (let seat = 0; seat < s.n; seat++) {
        if (!vivos[seat] || s.avisos.some((a) => a.para === seat)) continue;
        if ((s.espera[seat] -= dt) <= 0) nuevoAviso(s, seat, vivos, r, ev);
      }
  });
}

function pasaGrupo(s: UState, dt: number, vivos: boolean[], ev: Suceso[]): void {
  const g = s.grupo!;
  const todos = g.dedos.every((x, i) => x || !vivos[i]) && g.dedos.some((x) => x);
  g.juntos = todos ? g.juntos + dt : 0;
  g.queda -= dt;
  if (g.juntos < GRUPO_MS && g.queda > 0) return;
  const bien = g.juntos >= GRUPO_MS;
  s.grupo = null;
  sube(s, bien ? 6 : -8);
  ev.push({ k: 'grupoFin', id: g.id, bien });
  if (s.paciencia <= 0) cierra(s, true, ev);
}

const de = (s: UState, m: string): number => s.panel.find((x) => x.m === m)?.seat ?? 0;
function sube(s: UState, x: number): void {
  s.paciencia = Math.max(0, Math.min(100, s.paciencia + x));
}

/** Relevo: todos los puestos pasan a quien está al lado. Huelga: los mandos de la torre cambian de manos. */
function cambia(s: UState, r: Rng, ev: Suceso[]): void {
  if (lio(s) === 'relevo') {
    for (const x of s.panel) x.seat = (x.seat + 1) % s.n;
    for (const p of PUESTOS) s.duenos[p] = (s.duenos[p] + 1) % s.n;
    s.cambioEn = -1;
    ev.push({ k: 'cambio', de: 'relevo' });
  } else {
    huelga(s, r);
    s.cambioEn = s.t > 40000 ? s.t - 30000 : -1;
    ev.push({ k: 'cambio', de: 'huelga' });
  }
  // Nadie paga por un botón que acaba de cambiar de móvil: se da un respiro.
  for (const a of s.avisos) a.queda = Math.min(a.total, a.queda + 5000);
}

function cierra(s: UState, cerrado: boolean, ev: Suceso[]): void {
  s.t = 0;
  s.avisos = [];
  s.grupo = null;
  s.apuros = lleno<Apuro | null>(s.n, null);
  s.cerrado = cerrado;
  s.fase = cerrado || s.turno >= s.turnos ? 'balance' : 'mejora';
  if (s.fase === 'mejora') {
    const r = new Rng(s.semilla ^ (s.turno * 7919));
    s.oferta = r.shuffle(MEJORAS.filter((m) => !s.mejoras.includes(m))).slice(0, 3);
    s.votos = lleno<number | null>(s.n, null);
  }
  ev.push({ k: 'finTurno', cerrado });
}

// ---------- Avisos ----------

/** «con la i»: la megafonía estropeada cambia todas las vocales. */
export function conLaI(t: string): string {
  return t
    .replace(/([gq])u(?=[eiéí])/gi, '$1\u0000')
    .replace(/c(?=[aouáóú])/g, 'q\u0000').replace(/C(?=[aouáóú])/g, 'Q\u0000')
    .replace(/g(?=[aouáóú])/g, 'g\u0000').replace(/G(?=[aouáóú])/g, 'G\u0000')
    .replace(/z(?=[aouáóú])/g, 'c').replace(/Z(?=[aouáóú])/g, 'C')
    .replace(/[aeou]/g, 'i').replace(/[áéóúü]/g, 'í').replace(/[AEOU]/g, 'I').replace(/[ÁÉÓÚ]/g, 'Í')
    .replace(/\u0000/g, 'u')
    .replace(/i{2,}/g, 'i').replace(/ií|íi/g, 'í').replace(/Ii/g, 'I');
}

const pon = (t: string, v: string, c: string): string => t.replace(/\{v\}/g, v).replace(/\{c\}/g, c);

function textoAviso(s: UState, m: Mando, v: number, ciudad: string, seat: number, r: Rng): string {
  const boton = m.ops?.[v] ?? '';
  // A los peques les dice el puesto y lo que pone en el botón, tal cual.
  if (s.peques[seat]) return `${PUESTO[m.puesto].nombre}: «${m.nombre}»${boton ? `, ${boton}` : ''}`;
  // En mitad de una frase va en minúscula: «la escalera de caracol».
  const op = m.seguido ? boton.charAt(0).toLowerCase() + boton.slice(1) : boton;
  const conPista = s.turno === 1 ? 0 : NIVEL[s.dif].pistas;
  const libres = m.pistas.filter((p) => !s.dichos.includes(p));
  const t = r.float() < conPista ? r.pick(libres.length ? libres : m.pistas) : m.orden;
  s.dichos = [...s.dichos.filter((x) => x !== t), t].slice(-60);
  const x = pon(t, op, ciudad);
  if (lio(s) !== 'megafonia') return x;
  // Las opciones se dejan como están: con la i, «Norte» y «Este» ya no se distinguirían.
  return op ? x.split(op).map(conLaI).join(op) : conLaI(x);
}

export function duracion(s: UState, m: Mando, seat: number): number {
  let t = NIVEL[s.dif].tiempo * PRISA[Math.min(s.turno, PRISA.length) - 1] * (1 + 0.04 * (s.n - 2)) * s.ritmo;
  if (m.tipo === 'machaca' || m.tipo === 'manten') t += 2000;
  if (tiene(s, 'megafono')) t *= 1.1;
  if (tiene(s, 'cinta') && (m.puesto === 'maletas' || m.puesto === 'factura')) t *= 1.3;
  if (tiene(s, 'cafe') && (m.puesto === 'torre' || m.puesto === 'pista')) t *= 1.3;
  if (s.peques[seat]) t *= 1.3;
  if (s.peques[de(s, m.id)]) t *= 1.2;
  if (lio(s) === 'megafonia' || lio(s) === 'niebla') t += 2500;
  return Math.round(t);
}

const cabenVuelos = (s: UState): number => Math.max(2, Math.min(6, s.n + (lio(s) === 'puente' ? 1 : 0)));

function nuevoVuelo(s: UState, r: Rng, ev: Suceso[]): Vuelo {
  const sale = r.float() < 0.6;
  const libres = CIUDADES.filter((c) => !s.vuelos.some((v) => v.ciudad === c));
  const antes: Puesto[] = ['factura', 'control', 'pista', 'maletas', 'embarque'];
  const quita = r.shuffle([...antes]).slice(0, s.turno === 1 ? 3 : 2);
  const sitios = [0, 1, 2, 3, 4, 5].filter((x) => !s.vuelos.some((v) => v.sitio === x));
  const v: Vuelo = { id: s.sig++, ciudad: r.pick(libres), sale, pasos: sale ? [...antes.filter((p) => !quita.includes(p)), 'torre'] : ['torre', 'pista', 'maletas'], paso: 0, vueltas: 0, mal: 0, sitio: sitios[0] ?? 0 };
  s.vuelos.push(v);
  ev.push({ k: 'nuevo', vuelo: v.id });
  return v;
}

function nuevoAviso(s: UState, seat: number, vivos: boolean[], r: Rng, ev: Suceso[]): void {
  const libre = (id: string) => vivos[de(s, id)] && !s.avisos.some((a) => a.m === id);
  // Casi siempre lo arregla otro. De vez en cuando es tuyo, y ahí está la gracia.
  const ajeno = s.n > 1 && r.float() < 0.9;
  const vale = (id: string) => libre(id) && (!ajeno || de(s, id) !== seat || vivos.filter(Boolean).length < 2);
  const pasoDe = (v: Vuelo) => DE_VUELO[v.pasos[v.paso]];
  let m: Mando | null = null;
  let vuelo: Vuelo | null = null;
  if (r.float() < (lio(s) === 'puente' ? 0.65 : lio(s) === 'bichos' ? 0.35 : 0.5)) {
    let listos = s.vuelos.filter((v) => !s.avisos.some((a) => a.vuelo === v.id) && vale(pasoDe(v)));
    if (!listos.length && s.vuelos.length < cabenVuelos(s)) listos = [nuevoVuelo(s, r, ev)].filter((v) => vale(pasoDe(v)));
    if (listos.length) {
      vuelo = r.pick(listos);
      m = mando(pasoDe(vuelo));
    }
  }
  if (!m) {
    const sueltos = s.panel.map((x) => mando(x.m)).filter((x) => !x.vuelo && vale(x.id));
    const bichos = sueltos.filter((x) => x.bicho);
    const pool = lio(s) === 'bichos' && bichos.length && r.float() < 0.7 ? bichos : sueltos;
    if (pool.length) m = r.pick(pool);
  }
  if (!m) {
    // Todo lo de los demás está ocupado: se prueba otra vez enseguida.
    s.espera[seat] = 600;
    return;
  }
  const v = m.ops ? r.int(m.ops.length) : -1;
  const total = duracion(s, m, seat);
  s.avisos.push({ id: s.sig++, para: seat, m: m.id, v, txt: textoAviso(s, m, v, vuelo?.ciudad ?? '', seat, r), queda: total, total, vuelo: vuelo?.id ?? null });
  ev.push({ k: 'aviso', seat });
}

function siguienteEn(s: UState, r: Rng): number {
  const base = lio(s) === 'puente' ? 500 : 1100;
  return base + r.int(1400);
}

function avanzaVuelo(s: UState, id: number | null, ev: Suceso[]): void {
  const v = s.vuelos.find((x) => x.id === id);
  if (!v) return;
  v.paso++;
  if (v.paso < v.pasos.length) return;
  s.vuelos = s.vuelos.filter((x) => x !== v);
  s.volados++;
  s.delTurno.vuelos++;
  const fino = v.mal === 0;
  if (fino) {
    s.finos++;
    sube(s, 3);
  }
  ev.push({ k: 'vuela', vuelo: v.id, ciudad: v.ciudad, sale: v.sale, fino });
}

function caduca(s: UState, a: Aviso, r: Rng, ev: Suceso[]): void {
  s.avisos = s.avisos.filter((x) => x.id !== a.id);
  s.espera[a.para] = siguienteEn(s, r) + 700;
  s.recien[a.m] = RECIEN_MS;
  const m = mando(a.m);
  const dueno = de(s, a.m);
  if (s.perro > 0) {
    // Paco, el perro en plantilla, lo arregla a su manera.
    s.perro--;
    ev.push({ k: 'perro', m: a.m });
    avanzaVuelo(s, a.vuelo, ev);
    return;
  }
  const gratis = s.cartel > 0;
  if (gratis) s.cartel--;
  else sube(s, (-NIVEL[s.dif].dano / s.n) * (tiene(s, 'musica') ? 0.8 : 1));
  s.perdidos++;
  s.ritmo = Math.min(RITMO_MAX, s.ritmo * AFLOJA);
  s.delTurno.mal++;
  s.cuentas[dueno].fallos++;
  s.cuentas[a.para].callados++;
  if (m.puesto === 'maletas') s.cuentas[dueno].maletas++;
  s.nervios[dueno] = Math.min(3, s.nervios[dueno] + 1);
  s.nervios[a.para] = Math.min(3, s.nervios[a.para] + 1);
  const v = s.vuelos.find((x) => x.id === a.vuelo);
  if (v && !v.sale && v.pasos[v.paso] === 'torre' && v.vueltas < MAX_VUELTAS) {
    // No le han dado pista: da otra vuelta y lo vuelve a pedir.
    v.vueltas++;
    v.mal++;
    ev.push({ k: 'vuelta', vuelo: v.id, ciudad: v.ciudad, n: v.vueltas });
  } else {
    if (v) v.mal++;
    const libres = m.mal.filter((x) => !s.dichos.includes(x));
    const t = r.pick(libres.length ? libres : m.mal);
    s.dichos = [...s.dichos.filter((x) => x !== t), t].slice(-60);
    const txt = pon(t, '', v?.ciudad ?? '');
    s.titulares = [...s.titulares, txt].slice(-12);
    ev.push({ k: 'mal', seat: dueno, m: a.m, para: a.para, vuelo: a.vuelo, txt, gratis });
    avanzaVuelo(s, a.vuelo, ev);
  }
  // Con los nervios, a veces llega un apuro.
  if (s.turno > 1 && !s.apuros[dueno] && r.float() < 0.3) apuro(s, dueno, r, ev);
}

/** Alguien usa un mando de su panel. `v`: la opción elegida (−1 si no tiene). */
export function usa(s0: UState, seat: number, id: string, v: number): [UState, Suceso[]] | string {
  if (s0.fase !== 'turno') return 'El aeropuerto está cerrado.';
  if (s0.grupo) return 'Ahora toca lo de todos.';
  if (!s0.panel.some((x) => x.m === id && x.seat === seat)) return 'Ese botón ya no es tuyo.';
  if (s0.apuros[seat]) return 'Primero, lo tuyo.';
  if (s0.atasco[id]) return 'Está atascado.';
  return con(s0, (s, r, ev) => {
    const m = mando(id);
    if (m.golpes) s.cuentas[seat].golpes += m.golpes;
    const a = s.avisos.filter((x) => x.m === id && (!m.ops || x.v === v)).sort((x, y) => x.queda - y.queda)[0];
    if (!a) {
      if (s.recien[id]) return;
      // Pulsar por pulsar atasca el botón un momento: así no sirve probarlo todo.
      s.atasco[id] = ATASCO_MS;
      s.cuentas[seat].balde++;
      sube(s, -3 / s.n);
      ev.push({ k: 'balde', seat, m: id });
      return;
    }
    s.avisos = s.avisos.filter((x) => x.id !== a.id);
    s.espera[a.para] = siguienteEn(s, r);
    s.recien[id] = RECIEN_MS;
    s.arreglados++;
    s.delTurno.bien++;
    const c = s.cuentas[seat];
    const ms = a.total - a.queda;
    c.hechos++;
    if (ms < a.total * 0.7) s.ritmo = Math.max(RITMO_MIN, s.ritmo * NIVEL[s.dif].aprieta);
    if (!c.rapido || ms < c.rapido) c.rapido = ms;
    if (m.bicho) c.bichos++;
    if (a.para !== seat) s.cuentas[a.para].cantados++;
    s.nervios[seat] = Math.max(0, s.nervios[seat] - 1);
    sube(s, PREMIO / s.n);
    ev.push({ k: 'bien', seat, m: id, para: a.para, vuelo: a.vuelo, rapido: ms < 5000 });
    avanzaVuelo(s, a.vuelo, ev);
  });
}

// ---------- Apuros: lo que le pasa a uno por los nervios ----------

function apuro(s: UState, seat: number, r: Rng, ev: Suceso[]): void {
  const id = r.pick(APUROS);
  s.apuros[seat] = { id, n: id === 'cafe' ? CAFE_GOLPES : 0, queda: 14000, oyendo: 0, cual: s.cuales[id]++ };
  if (id === 'cafe') s.cuentas[seat].cafes++;
  ev.push({ k: 'apuro', seat, id });
}

function pasaApuros(s: UState, dt: number, vivos: boolean[], r: Rng, ev: Suceso[]): void {
  s.apuros.forEach((a, seat) => {
    if (!a) return;
    a.queda -= dt;
    if (a.oyendo > 0 && (a.oyendo -= dt) <= 0) {
      s.apuros[seat] = null;
      ev.push({ k: 'apuroFin', seat, id: a.id, como: 'oido' });
    } else if (a.queda <= 0) {
      // Se cansan de esperar.
      s.apuros[seat] = null;
      ev.push({ k: 'apuroFin', seat, id: a.id, como: 'cansado' });
    }
  });
  if ((s.lioPersonal -= dt) > 0) return;
  // Cuanta menos paciencia queda, más a menudo.
  s.lioPersonal = (s.dif === 'tranquilo' ? 26000 : 18000) * (0.55 + s.paciencia / 180) * (0.8 + r.float() * 0.5) / Math.sqrt(s.n / 3) * (tiene(s, 'centralita') ? 2 : 1);
  const libres = s.apuros.flatMap((a, i) => (!a && vivos[i] ? [i] : []));
  if (libres.length) apuro(s, r.pick(libres), r, ev);
}

/** Lo que se contesta en un apuro: 0 o 1 (en el café, cada pasada de bayeta). */
export function contesta(s0: UState, seat: number, v: number): [UState, Suceso[]] | string {
  if (s0.fase !== 'turno' || !s0.apuros[seat]) return 'Eso ya pasó.';
  return con(s0, (s, _r, ev) => {
    const a = s.apuros[seat]!;
    const fin = (como: string) => {
      s.apuros[seat] = null;
      ev.push({ k: 'apuroFin', seat, id: a.id, como });
    };
    if (a.oyendo > 0) return;
    if (a.id === 'cafe') {
      if (--a.n <= 0) fin('limpio');
    } else if (a.id === 'madre') {
      if (v === 0 || a.n >= 2) return fin('hablado');
      // «Luego te llamo»: vuelve a llamar.
      a.n++;
      a.queda = 12000;
      s.cuentas[seat].madre++;
      ev.push({ k: 'apuro', seat, id: 'madre' });
    } else if (a.id === 'bano') {
      if (v === 0) return fin('fondo');
      s.cuentas[seat].bano++;
      if (a.n >= 1) return fin('perdido');
      a.n++;
      a.queda = 12000;
      ev.push({ k: 'apuro', seat, id: 'bano' });
    } else if (a.id === 'jefe') {
      if (v === 0) return fin('ok');
      a.oyendo = JEFE_MS;
      a.queda = JEFE_MS * 2;
    } else fin(v === 0 ? 'patata' : 'dedo');
  });
}

// ---------- Todos a la vez ----------

export function aprieta(s: UState, seat: number, si: boolean): UState {
  if (!s.grupo || s.grupo.dedos[seat] === si) return s;
  return { ...s, grupo: { ...s.grupo, dedos: s.grupo.dedos.map((x, i) => (i === seat ? si : x)) } };
}

// ---------- Entre turnos ----------

export function votar(s: UState, seat: number, i: number): UState | string {
  if (s.fase !== 'mejora') return 'La votación ya ha terminado.';
  if (!Number.isInteger(i) || !s.oferta[i]) return 'Esa mejora no está.';
  return { ...s, votos: s.votos.map((v, k) => (k === seat ? i : v)) };
}

/** La más votada; con empate (o sin votos), la primera de las empatadas. */
export function masVotada(s: UState): number {
  const c = s.oferta.map((_, i) => s.votos.filter((v) => v === i).length);
  return Math.max(0, c.indexOf(Math.max(...c)));
}

export function comprar(s: UState): UState {
  if (s.fase !== 'mejora') return s;
  const m = s.oferta[masVotada(s)];
  const extra = m === 'sillas' ? 22 : 0;
  return reparte({
    ...copia(s), fase: 'prep', turno: s.turno + 1, t: s.dura, mejoras: m ? [...s.mejoras, m] : s.mejoras, oferta: [], votos: lleno<number | null>(s.n, null), listos: lleno(s.n, false), cambioEn: -1,
    paciencia: Math.min(100, s.paciencia + (s.mejoras.includes('maquina') || m === 'maquina' ? DESCANSO + 10 : DESCANSO) + extra),
  });
}

export const acabar = (s: UState): UState => (s.fase === 'balance' ? { ...s, fase: 'fin' } : s);

/** Golpes que hay que dar de verdad (con guantes nuevos, la mitad). */
export const golpes = (s: UState, m: Mando): number => (m.golpes ? (tiene(s, 'guantes') ? Math.ceil(m.golpes / 2) : m.golpes) : 0);

// ---------- El balance ----------

/** De una a cinco estrellas. Si se cierra el aeropuerto, una. */
export function estrellas(s: UState): number {
  if (s.cerrado) return 1;
  const pct = s.arreglados / Math.max(1, s.arreglados + s.perdidos);
  const nota = pct * 0.65 + (s.paciencia / 100) * 0.35;
  return nota >= 0.87 ? 5 : nota >= 0.74 ? 4 : nota >= 0.6 ? 3 : 2;
}

export interface Medalla {
  seat: number;
  id: string;
  n: number;
}
/** Qué se premia y a partir de cuánto es digno de medalla. */
const MEDALLAS: { id: string; vale: (c: Cuentas) => number; tope: number }[] = [
  { id: 'maletas', vale: (c) => c.maletas, tope: 3 },
  { id: 'balde', vale: (c) => c.balde, tope: 5 },
  { id: 'madre', vale: (c) => c.madre, tope: 1.5 },
  { id: 'bano', vale: (c) => c.bano, tope: 1.5 },
  { id: 'bichos', vale: (c) => c.bichos, tope: 5 },
  { id: 'callados', vale: (c) => c.callados, tope: 9 },
  { id: 'golpes', vale: (c) => c.golpes, tope: 90 },
  { id: 'cafes', vale: (c) => c.cafes, tope: 2.5 },
  { id: 'cantados', vale: (c) => c.cantados, tope: 34 },
  { id: 'hechos', vale: (c) => c.hechos, tope: 36 },
  { id: 'rapido', vale: (c) => (c.rapido ? 2500 / Math.max(600, c.rapido) : 0), tope: 1.6 },
];
/** Una medalla para cada uno, todas distintas: a cada cual, aquello en lo que más destaca del resto. */
export function medallas(s: UState): Medalla[] {
  const cand = MEDALLAS.flatMap((m) =>
    s.cuentas.flatMap((c, seat) => {
      const x = m.vale(c);
      // Solo se la lleva quien va en cabeza de esa cuenta: «la que más…» tiene que ser verdad.
      const lidera = s.cuentas.every((o, i) => i === seat || m.vale(o) <= x);
      return x > 0 && lidera ? [{ seat, id: m.id, n: m.id === 'rapido' ? c.rapido : x, p: x / m.tope }] : [];
    }),
  ).sort((a, b) => b.p - a.p);
  const out: Medalla[] = [];
  for (const c of cand) if (!out.some((o) => o.seat === c.seat || o.id === c.id)) out.push({ seat: c.seat, id: c.id, n: c.n });
  const sueltas = ['ficha', 'planta', 'uniforme', 'croqueta', 'reloj', 'silla'];
  for (let seat = 0; seat < s.n; seat++) if (!out.some((o) => o.seat === seat)) out.push({ seat, id: sueltas[seat % sueltas.length], n: 0 });
  return out.sort((a, b) => a.seat - b.seat);
}
