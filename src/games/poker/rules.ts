/**
 * Póker de dados, a la manera de los bares: cinco dados de póquer (9, 10, J, Q, K, A). En cada mano
 * todos tiran por turnos: hasta tres tiradas, apartando los dados que se quieran guardar, y se
 * puede plantar antes. Gana la mano la mejor jugada; gana la partida quien llega antes a las
 * manos pactadas.
 *
 * Reglas puras: cada orden devuelve el estado nuevo o un texto con el motivo del rechazo. La
 * semilla va en el estado.
 */
import { Rng } from '../../core/rng';

/** Caras de menor a mayor: 9, 10, J, Q, K, A (0…5). Las mismas que El Mentiroso. */
export const FACES = ['9', '10', 'J', 'Q', 'K', 'A'] as const;
const ONE = ['nueve', 'diez', 'jota', 'dama', 'rey', 'as'];
const MANY = ['nueves', 'dieces', 'jotas', 'damas', 'reyes', 'ases'];

/** 0 nada, 1 pareja, 2 doble pareja, 3 trío, 4 escalera, 5 full, 6 póquer, 7 repóquer. */
export const KIND_NAMES = ['Nada', 'Pareja', 'Doble pareja', 'Trío', 'Escalera', 'Full', 'Póquer', 'Repóquer'];

export interface Hand {
  kind: number;
  /** Para desempatar: primero la jugada, luego las caras que cuentan, de más a menos. */
  key: number[];
}

export interface PState {
  n: number;
  /** Manos ganadas por cada asiento. */
  wins: number[];
  /** Manos para ganar la partida. */
  target: number;
  maxRolls: number;
  /** Número de mano (desde 1) y quién la abre. */
  mano: number;
  starter: number;
  /** Asiento al que le toca. */
  turn: number;
  dice: number[];
  held: boolean[];
  /** Tiradas hechas por quien tiene el turno (0: aún no ha tirado). */
  rolls: number;
  /** Lo que ha sacado cada uno en esta mano (null: aún no ha jugado). */
  hands: (number[] | null)[];
  /** La mano anterior, para enseñarla mientras empieza la siguiente. */
  last: { hands: (number[] | null)[]; winners: number[]; mano: number } | null;
  phase: 'play' | 'over';
  seed: number;
}

export type Result = PState | string;

export function create(n: number, target: number, maxRolls: number, seed: number, starter = 0): PState {
  return {
    n,
    wins: Array(n).fill(0),
    target: Math.max(1, target),
    maxRolls: Math.max(1, Math.min(3, maxRolls)),
    mano: 1,
    starter,
    turn: starter,
    dice: [0, 1, 2, 3, 5],
    held: Array(5).fill(false),
    rolls: 0,
    hands: Array(n).fill(null),
    last: null,
    phase: 'play',
    seed,
  };
}

/** Valora cinco caras. */
export function evaluate(faces: number[]): Hand {
  const count = Array(6).fill(0);
  for (const f of faces) count[f]++;
  // Caras ordenadas por cuántas hay y luego por valor.
  const groups = [0, 1, 2, 3, 4, 5].filter((f) => count[f]).sort((a, b) => count[b] - count[a] || b - a);
  const shape = groups.map((f) => count[f]).join('');
  const sorted = [...faces].sort((a, b) => a - b).join('');
  if (shape === '5') return { kind: 7, key: [7, groups[0]] };
  if (shape === '41') return { kind: 6, key: [6, ...groups] };
  if (shape === '32') return { kind: 5, key: [5, ...groups] };
  if (sorted === '01234' || sorted === '12345') return { kind: 4, key: [4, Number(sorted[4])] };
  if (shape === '311') return { kind: 3, key: [3, ...groups] };
  if (shape === '221') return { kind: 2, key: [2, ...groups] };
  if (shape === '2111') return { kind: 1, key: [1, ...groups] };
  return { kind: 0, key: [0, ...groups] };
}

/** >0 si a gana a b, <0 si pierde, 0 si empatan. */
export function compare(a: Hand, b: Hand): number {
  for (let i = 0; i < Math.max(a.key.length, b.key.length); i++) {
    const d = (a.key[i] ?? -1) - (b.key[i] ?? -1);
    if (d) return d;
  }
  return 0;
}

/** «Full de reyes y nueves», «Pareja de ases»… */
export function handText(faces: number[]): string {
  const h = evaluate(faces);
  const [a, b] = h.key.slice(1);
  switch (h.kind) {
    case 7:
      return `Repóquer de ${MANY[a]}`;
    case 6:
      return `Póquer de ${MANY[a]}`;
    case 5:
      return `Full de ${MANY[a]} y ${MANY[b]}`;
    case 4:
      return a === 5 ? 'Escalera mayor' : 'Escalera menor';
    case 3:
      return `Trío de ${MANY[a]}`;
    case 2:
      return `Doble pareja de ${MANY[a]} y ${MANY[b]}`;
    case 1:
      return `Pareja de ${MANY[a]}`;
    default:
      return `Nada: ${ONE[a]} alto`;
  }
}

/** La mejor jugada ya hecha en esta mano (para saber a qué hay que ganar). */
export function bestSoFar(s: PState): { seat: number; hand: Hand } | null {
  let best: { seat: number; hand: Hand } | null = null;
  s.hands.forEach((f, i) => {
    if (!f) return;
    const hand = evaluate(f);
    if (!best || compare(hand, best.hand) > 0) best = { seat: i, hand };
  });
  return best;
}

export function toggle(s: PState, i: unknown): Result {
  if (s.phase !== 'play') return 'La partida ha terminado.';
  if (s.rolls === 0) return 'Primero hay que tirar.';
  if (s.rolls >= s.maxRolls) return 'Ya no quedan tiradas.';
  const k = Number(i);
  if (!Number.isInteger(k) || k < 0 || k > 4) return 'Ese dado no existe.';
  const held = [...s.held];
  held[k] = !held[k];
  return { ...s, held };
}

/** Tira los dados que no están apartados (la primera vez, los cinco). */
export function roll(s: PState): Result {
  if (s.phase !== 'play') return 'La partida ha terminado.';
  if (s.rolls >= s.maxRolls) return 'Ya no quedan tiradas.';
  if (s.rolls > 0 && s.held.every(Boolean)) return 'Están todos apartados: suelta alguno o plántate.';
  const rng = new Rng(s.seed);
  const first = s.rolls === 0;
  const dice = s.dice.map((f, i) => (first || !s.held[i] ? rng.int(6) : f));
  const next: PState = { ...s, dice, held: first ? Array(5).fill(false) : [...s.held], rolls: s.rolls + 1, seed: rng.seed };
  return next;
}

/** Se queda con lo que tiene (también al agotar las tiradas) y pasa el turno. */
export function stand(s: PState): Result {
  if (s.phase !== 'play') return 'La partida ha terminado.';
  if (s.rolls === 0) return 'Primero hay que tirar.';
  const hands = [...s.hands];
  hands[s.turn] = [...s.dice];
  const nextSeat = (s.turn + 1) % s.n;
  if (nextSeat !== s.starter) return { ...s, hands, turn: nextSeat, rolls: 0, held: Array(5).fill(false) };
  // Todos han jugado: se reparte la mano.
  const evals = hands.map((f) => evaluate(f!));
  let top = evals[0];
  for (const e of evals) if (compare(e, top) > 0) top = e;
  const winners = evals.map((e, i) => (compare(e, top) === 0 ? i : -1)).filter((i) => i >= 0);
  const wins = [...s.wins];
  for (const w of winners) wins[w]++;
  const max = Math.max(...wins);
  const leaders = wins.filter((w) => w === max).length;
  const over = max >= s.target && leaders === 1;
  const starter = (s.starter + 1) % s.n;
  return {
    ...s,
    wins,
    hands: Array(s.n).fill(null),
    last: { hands, winners, mano: s.mano },
    mano: s.mano + 1,
    starter,
    turn: starter,
    rolls: 0,
    held: Array(5).fill(false),
    phase: over ? 'over' : 'play',
  };
}

export function champion(s: PState): number {
  const max = Math.max(...s.wins);
  return s.wins.indexOf(max);
}

// ---------- La máquina (sin IA: una tabla de decisiones) ----------

/** Qué dados guardar para mejorar: los grupos, o cuatro de una escalera. */
export function keepPlan(faces: number[], level: string, rnd: () => number): boolean[] {
  const h = evaluate(faces);
  const count = Array(6).fill(0);
  for (const f of faces) count[f]++;
  if (h.kind === 7 || h.kind === 5 || h.kind === 4) return Array(5).fill(true);
  // A cuatro de escalera, la tertulia y el maestro lo intentan si no hay nada mejor que una pareja.
  const distinct = [0, 1, 2, 3, 4, 5].filter((f) => count[f]);
  if (level !== 'paseo' && h.kind <= 1) {
    for (const run of [[1, 2, 3, 4], [0, 1, 2, 3], [2, 3, 4, 5]]) {
      if (run.every((f) => count[f])) {
        const used = new Set<number>();
        return faces.map((f) => (run.includes(f) && !used.has(f) ? (used.add(f), true) : false));
      }
    }
  }
  let keepFaces: number[];
  if (h.kind === 0) {
    // Nada: el paseo guarda una cara al azar; los demás, el as o el rey.
    keepFaces = level === 'paseo' ? [distinct[Math.floor(rnd() * distinct.length)]] : [Math.max(...faces)];
  } else if (h.kind === 2 && level === 'maestro') {
    // Doble pareja: guarda las dos parejas (busca el full).
    keepFaces = distinct.filter((f) => count[f] >= 2);
  } else {
    // Guarda el grupo más grande (y en doble pareja, la tertulia se queda con la alta).
    const g = Math.max(...count);
    keepFaces = [distinct.filter((f) => count[f] === g).sort((a, b) => b - a)[0]];
    if (h.kind === 2 && level !== 'paseo') keepFaces = distinct.filter((f) => count[f] >= 2);
  }
  return faces.map((f) => keepFaces.includes(f));
}

/** ¿Se planta la máquina? Mira lo que ya hay en la mesa. */
export function shouldStand(s: PState, level: string): boolean {
  if (s.rolls >= s.maxRolls) return true;
  const mine = evaluate(s.dice);
  if (mine.kind >= 5) return true;
  const best = bestSoFar(s);
  if (level === 'paseo') return mine.kind >= 3;
  if (!best) return mine.kind >= (level === 'maestro' ? 4 : 3);
  return compare(mine, best.hand) > 0 && (level !== 'maestro' || mine.kind >= 3 || s.rolls >= s.maxRolls - 1);
}
