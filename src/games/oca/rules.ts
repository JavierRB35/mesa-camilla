/**
 * Juego de la Oca, como funciones puras. Cada turno son dos pasos: `roll` tira los dados y `move`
 * mueve la ficha elegida (`moves` dice adónde iría cada una). Con una sola ficha no hay nada que
 * elegir, pero la vista enseña el destino antes de mover.
 *
 * Con varias fichas, dos del mismo lado en una casilla hacen barrera: las de los demás no pueden
 * pisarla ni pasarla andando; rebotan y cuentan hacia atrás lo que les quede.
 */
import { Rng } from '../../core/rng';

export interface OcaVariants {
  dados: 1 | 2;
  primera: boolean;
  pozo: 'rescate' | '2';
  carcel: '2' | '3' | 'rescate';
  posada: '1' | '2';
  muerte: 'uno' | 'oca';
  llegada: 'rebote' | 'pasar';
  puentes: 'ida' | 'doce';
  /** Fichas por jugador o equipo. Con más de una se elige cuál mover y hay barreras. */
  fichas: 1 | 2 | 3 | 4;
}

export const DEFAULT_VARIANTS: OcaVariants = {
  dados: 2,
  primera: false,
  pozo: 'rescate',
  carcel: '2',
  posada: '1',
  muerte: 'uno',
  llegada: 'rebote',
  puentes: 'ida',
  fichas: 1,
};

export const QUICK_VARIANTS: Partial<OcaVariants> = { dados: 2, posada: '1', carcel: '2', pozo: '2', muerte: 'oca', llegada: 'pasar' };

export const OCAS = [5, 9, 14, 18, 23, 27, 32, 36, 41, 45, 50, 54, 59];
export const SPECIAL: Record<number, string> = {
  6: 'puente', 12: 'puente', 19: 'posada', 26: 'dados', 31: 'pozo', 42: 'laberinto', 52: 'carcel', 53: 'dados', 58: 'muerte', 63: 'jardin',
};
for (const o of OCAS) SPECIAL[o] = 'oca';

export const SAYINGS: Record<string, string> = {
  oca: 'De oca a oca y tiro porque me toca',
  puente: 'De puente a puente y tiro porque me lleva la corriente',
  posada: 'A la posada, a descansar',
  dados: 'De dado a dado y tiro porque me ha tocado',
  pozo: 'Al pozo',
  laberinto: 'Del laberinto al treinta',
  carcel: 'A la cárcel',
  muerte: 'A empezar de nuevo',
  jardin: '¡Oca!',
  barrera: 'Por aquí no se pasa',
};

export interface OcaStats {
  tiradas: number;
  percances: number;
  ocas: number;
  pozo: number;
  muerte: number;
}

export interface OState {
  v: OcaVariants;
  /** Casilla de cada ficha de cada jugador o equipo («lado»). 0 = salida, 63 = jardín. */
  pos: number[][];
  /** Turnos que le quedan a cada ficha sin moverse (posada, cárcel). −1 = espera rescate. */
  wait: number[][];
  /** Dónde espera cada ficha: 'pozo' | 'carcel' | 'posada' | ''. */
  trap: string[][];
  turn: number;
  /** Primera tirada de cada lado (para la variante 6+3 / 5+4). */
  first: boolean[];
  /** Tiradas en este turno (para «¡Oca, oca y oca!»). */
  chain: number;
  lastOca: number[];
  /** roll: toca tirar; move: ya hay dados y falta mover la ficha. */
  phase: 'roll' | 'move' | 'over';
  winner: number;
  rolled: number[];
  stats: OcaStats[];
  rng: number;
  start: { side: number; roll: number };
}

export type OStep =
  | { t: 'walk'; side: number; piece: number; from: number; to: number; path: number[]; hits: number[] }
  | { t: 'jump'; side: number; piece: number; from: number; to: number; kind: string }
  | { t: 'special'; side: number; piece: number; square: number; kind: string; saying: string }
  | { t: 'rescue'; side: number; rescued: number; kind: string }
  | { t: 'again'; side: number }
  | { t: 'skip'; side: number; left: number; kind: string }
  | { t: 'home'; side: number; piece: number; left: number }
  | { t: 'win'; side: number };

/** Lo que haría una ficha con los dados que hay: por dónde anda y dónde acaba de andar. */
export interface OMove {
  piece: number;
  from: number;
  /** Casilla en la que acaba de andar (antes del efecto de la casilla). */
  to: number;
  path: number[];
  /** Barreras contra las que rebota. */
  hits: number[];
  /** Primera tirada especial: salta directa a la 26 o a la 53. */
  jump?: number;
}

export function create(sides: number, v: OcaVariants, seed: number): OState {
  const rng = new Rng(seed);
  let start = 0;
  let best = 0;
  for (let tries = 0; tries < 6; tries++) {
    const rolls = Array.from({ length: sides }, () => rng.die() + (v.dados === 2 ? rng.die() : 0));
    best = Math.max(...rolls);
    const top = rolls.map((r, i) => (r === best ? i : -1)).filter((i) => i >= 0);
    start = top[0];
    if (top.length === 1) break;
  }
  const k = v.fichas ?? 1;
  const each = <T,>(x: T): T[][] => Array.from({ length: sides }, () => Array<T>(k).fill(x));
  return {
    v,
    pos: each(0),
    wait: each(0),
    trap: each(''),
    turn: start,
    first: Array(sides).fill(true),
    chain: 0,
    lastOca: Array(sides).fill(0),
    phase: 'roll',
    winner: -1,
    rolled: [],
    stats: Array.from({ length: sides }, () => ({ tiradas: 0, percances: 0, ocas: 0, pozo: 0, muerte: 0 })),
    rng: rng.seed,
    start: { side: start, roll: best },
  };
}

/** Las partidas guardadas antes de las fichas múltiples tenían una casilla por lado. */
export function upgrade(s: OState): OState {
  if (!s || !Array.isArray(s.pos) || Array.isArray(s.pos[0])) return s;
  const old = s as unknown as { pos: number[]; wait: number[]; trap: string[] };
  return { ...s, v: { ...s.v, fichas: 1 }, pos: old.pos.map((p) => [p]), wait: old.wait.map((w) => [w]), trap: old.trap.map((t) => [t]) };
}

function clone(s: OState): OState {
  return { ...s, pos: s.pos.map((x) => [...x]), wait: s.wait.map((x) => [...x]), trap: s.trap.map((x) => [...x]), first: [...s.first], lastOca: [...s.lastOca], rolled: [...s.rolled], stats: s.stats.map((x) => ({ ...x })) };
}

/** Lados con barrera en cada casilla (dos fichas suyas juntas, entre la 1 y la 62). */
export function barriers(s: OState): Map<number, number> {
  const out = new Map<number, number>();
  s.pos.forEach((arr, side) => {
    const seen = new Set<number>();
    for (const p of arr) {
      if (p < 1 || p > 62) continue;
      if (seen.has(p)) out.set(p, side);
      seen.add(p);
    }
  });
  return out;
}

/** ¿Puede moverse esa ficha? (No ha llegado y no está castigada.) */
function free(s: OState, side: number, piece: number): boolean {
  return s.pos[side][piece] < 63 && s.wait[side][piece] === 0;
}

/** Adónde iría esa ficha del lado en turno con los dados que hay. null si no puede moverse. */
export function plan(s: OState, piece: number): OMove | null {
  const side = s.turn;
  if (s.phase !== 'move' || !free(s, side, piece)) return null;
  const from = s.pos[side][piece];
  const dice = s.rolled;
  // Primera tirada especial: 6 + 3 a la 26 y 5 + 4 a la 53.
  if (s.v.primera && s.first[side] && dice.length === 2) {
    const key = [...dice].sort().join('+');
    if (key === '3+6' || key === '4+5') {
      const to = key === '3+6' ? 26 : 53;
      return { piece, from, to, path: [], hits: [], jump: to };
    }
  }
  const walls = barriers(s);
  const blocked = (sq: number) => walls.has(sq) && walls.get(sq) !== side;
  const total = dice.reduce((a, b) => a + b, 0);
  const path: number[] = [];
  const hits: number[] = [];
  let pos = from;
  let dir = 1;
  for (let i = 0; i < total; i++) {
    // Rebote al pasarse de la 63.
    if (pos === 63 && dir === 1) {
      if (s.v.llegada === 'pasar') break;
      dir = -1;
    }
    if (blocked(pos + dir)) {
      // Barrera: media vuelta y a contar lo que queda en el otro sentido.
      hits.push(pos + dir);
      dir = -dir;
      if (pos + dir > 63 || blocked(pos + dir)) break;
    }
    if (pos + dir < 0) break;
    pos += dir;
    path.push(pos);
  }
  return { piece, from, to: pos, path, hits };
}

/** Jugadas posibles: una por ficha que pueda moverse (las que están juntas valen como una). */
export function moves(s: OState): OMove[] {
  if (s.phase !== 'move') return [];
  const out: OMove[] = [];
  const seen = new Set<number>();
  s.pos[s.turn].forEach((p, i) => {
    if (seen.has(p)) return;
    const m = plan(s, i);
    if (!m) return;
    seen.add(p);
    out.push(m);
  });
  return out;
}

/** Pasa el turno al siguiente que pueda mover alguna ficha, descontando castigos. */
function nextSide(s: OState, steps: OStep[]): void {
  s.chain = 0;
  s.phase = 'roll';
  const n = s.pos.length;
  for (let k = 1; k <= n * 4; k++) {
    const c = (s.turn + k) % n;
    const can = s.pos[c].some((_, i) => free(s, c, i));
    // Cada vez que le llega el turno, a sus fichas castigadas les queda uno menos.
    let left = -1;
    let kind = '';
    s.wait[c].forEach((w, i) => {
      if (w <= 0) return;
      s.wait[c][i] = w - 1;
      if (left < 0 || w - 1 < left) left = w - 1;
      kind = kind || s.trap[c][i] || 'posada';
      if (w === 1) s.trap[c][i] = '';
    });
    if (can) {
      s.turn = c;
      return;
    }
    if (left >= 0) steps.push({ t: 'skip', side: c, left, kind });
  }
  // Todos atrapados esperando rescate (raro): se suelta al siguiente.
  const c = (s.turn + 1) % n;
  s.wait[c] = s.wait[c].map(() => 0);
  s.trap[c] = s.trap[c].map(() => '');
  s.turn = c;
}

/** Tira los dados del lado en turno. La ficha no se mueve hasta `move`. */
export function roll(s0: OState, forced?: number[]): { state: OState; steps: OStep[] } {
  if (s0.phase !== 'roll') return { state: s0, steps: [] };
  const s = clone(s0);
  const rng = new Rng(s.rng);
  const dice = forced ?? (s.v.dados === 2 ? [rng.die(), rng.die()] : [rng.die()]);
  s.rng = rng.seed;
  s.rolled = dice;
  s.stats[s.turn].tiradas++;
  s.phase = 'move';
  return { state: s, steps: [] };
}

/** Tira y mueve de una vez (la primera ficha que pueda, o la que se diga). */
export function play(s0: OState, forced?: number[], piece?: number): { state: OState; steps: OStep[] } {
  const r = roll(s0, forced);
  const m = moves(r.state);
  return move(r.state, piece ?? m[0]?.piece ?? 0);
}

/** Mueve la ficha elegida del lado en turno. Devuelve los pasos para animar. */
export function move(s0: OState, piece: number): { state: OState; steps: OStep[] } {
  const steps: OStep[] = [];
  const m = plan(s0, piece);
  if (!m) return { state: s0, steps };
  const s = clone(s0);
  const side = s.turn;
  let pos = m.to;
  let again = false;
  /** La ficha entra en el jardín: gana si ya están todas; si no, sigue la partida. */
  const arrive = (): { state: OState; steps: OStep[] } => {
    s.pos[side][piece] = 63;
    const left = s.pos[side].filter((p) => p < 63).length;
    if (!left) {
      s.phase = 'over';
      s.winner = side;
      steps.push({ t: 'win', side });
    } else {
      steps.push({ t: 'home', side, piece, left });
      nextSide(s, steps);
    }
    return { state: s, steps };
  };
  if (m.jump) {
    steps.push({ t: 'jump', side, piece, from: m.from, to: m.jump, kind: 'dados' });
    steps.push({ t: 'special', side, piece, square: m.jump, kind: 'dados', saying: SAYINGS.dados });
    s.pos[side][piece] = m.jump;
    s.first[side] = false;
    s.chain++;
    s.phase = 'roll';
    steps.push({ t: 'again', side });
    return { state: s, steps };
  }
  s.first[side] = false;
  steps.push({ t: 'walk', side, piece, from: m.from, to: pos, path: m.path, hits: m.hits });
  s.pos[side][piece] = pos;
  if (pos === 63) {
    steps.push({ t: 'special', side, piece, square: 63, kind: 'jardin', saying: SAYINGS.jardin });
    return arrive();
  }
  // Sin moverse del sitio (encerrada entre barreras) no se repite el efecto de la casilla.
  const kind = m.path.length ? SPECIAL[pos] : undefined;
  const jump = (to: number, k: string) => {
    steps.push({ t: 'special', side, piece, square: pos, kind: k, saying: SAYINGS[k] });
    steps.push({ t: 'jump', side, piece, from: pos, to, kind: k });
    pos = to;
    s.pos[side][piece] = to;
  };
  switch (kind) {
    case 'oca': {
      const nextOca = OCAS.find((o) => o > pos);
      s.stats[side].ocas++;
      s.lastOca[side] = nextOca ?? pos;
      if (nextOca) jump(nextOca, 'oca');
      else steps.push({ t: 'special', side, piece, square: pos, kind: 'oca', saying: SAYINGS.oca });
      // La 59 lleva al jardín.
      if (!nextOca) {
        steps.push({ t: 'jump', side, piece, from: pos, to: 63, kind: 'oca' });
        return arrive();
      }
      s.lastOca[side] = pos;
      again = true;
      break;
    }
    case 'puente': {
      const to = s.v.puentes === 'doce' ? 12 : pos === 6 ? 12 : 6;
      if (to !== pos) jump(to, 'puente');
      else steps.push({ t: 'special', side, piece, square: pos, kind: 'puente', saying: SAYINGS.puente });
      again = true;
      break;
    }
    case 'dados':
      jump(pos === 26 ? 53 : 26, 'dados');
      again = true;
      break;
    case 'posada':
      steps.push({ t: 'special', side, piece, square: pos, kind, saying: SAYINGS.posada });
      s.wait[side][piece] = Number(s.v.posada);
      s.trap[side][piece] = 'posada';
      s.stats[side].percances++;
      break;
    case 'pozo':
    case 'carcel': {
      steps.push({ t: 'special', side, piece, square: pos, kind, saying: SAYINGS[kind] });
      s.stats[side].percances++;
      if (kind === 'pozo') s.stats[side].pozo++;
      // La que llega rescata a la que estaba.
      rescue: for (let o = 0; o < s.pos.length; o++) {
        for (let i = 0; i < s.pos[o].length; i++) {
          if ((o === side && i === piece) || s.pos[o][i] !== pos || s.trap[o][i] !== kind) continue;
          s.wait[o][i] = 0;
          s.trap[o][i] = '';
          steps.push({ t: 'rescue', side, rescued: o, kind });
          break rescue;
        }
      }
      const rule = kind === 'pozo' ? s.v.pozo : s.v.carcel;
      s.wait[side][piece] = rule === 'rescate' ? -1 : Number(rule);
      s.trap[side][piece] = kind;
      break;
    }
    case 'laberinto':
      s.stats[side].percances++;
      jump(30, 'laberinto');
      break;
    case 'muerte':
      s.stats[side].percances++;
      s.stats[side].muerte++;
      jump(s.v.muerte === 'oca' ? 54 : 1, 'muerte');
      break;
  }
  if (again) {
    s.chain++;
    s.phase = 'roll';
    steps.push({ t: 'again', side });
  } else nextSide(s, steps);
  return { state: s, steps };
}

/** Coordenadas de cada casilla en la espiral de 9 × 7 (fila, columna), de fuera hacia dentro. */
export function spiral(): [number, number][] {
  const W = 9;
  const H = 7;
  const seen = Array.from({ length: H }, () => Array(W).fill(false));
  const out: [number, number][] = [];
  let r = H - 1;
  let c = 0;
  const dirs = [[0, 1], [-1, 0], [0, -1], [1, 0]];
  let d = 0;
  for (let i = 0; i < W * H; i++) {
    out.push([r, c]);
    seen[r][c] = true;
    const [dr, dc] = dirs[d];
    const nr = r + dr;
    const nc = c + dc;
    if (nr < 0 || nr >= H || nc < 0 || nc >= W || seen[nr][nc]) {
      d = (d + 1) % 4;
    }
    r += dirs[d][0];
    c += dirs[d][1];
  }
  return out;
}
