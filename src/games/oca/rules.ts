/** Juego de la Oca, como funciones puras. Pura suerte: no hay decisiones, solo tiradas. */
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
  /** Una ficha por jugador o equipo («lado»). 0 = fuera del tablero. */
  pos: number[];
  /** Turnos que le quedan sin tirar (posada, cárcel). −1 = espera rescate. */
  wait: number[];
  /** Dónde espera rescate: 'pozo' | 'carcel' | ''. */
  trap: string[];
  turn: number;
  /** Primera tirada de cada lado (para la variante 6+3 / 5+4). */
  first: boolean[];
  /** Tiradas en este turno (para «¡Oca, oca y oca!»). */
  chain: number;
  lastOca: number[];
  phase: 'roll' | 'over';
  winner: number;
  rolled: number[];
  stats: OcaStats[];
  rng: number;
  start: { side: number; roll: number };
}

export type OStep =
  | { t: 'walk'; side: number; from: number; to: number; path: number[] }
  | { t: 'jump'; side: number; from: number; to: number; kind: string }
  | { t: 'special'; side: number; square: number; kind: string; saying: string }
  | { t: 'rescue'; side: number; rescued: number; kind: string }
  | { t: 'again'; side: number }
  | { t: 'skip'; side: number; left: number; kind: string }
  | { t: 'win'; side: number };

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
  return {
    v,
    pos: Array(sides).fill(0),
    wait: Array(sides).fill(0),
    trap: Array(sides).fill(''),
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

function clone(s: OState): OState {
  return { ...s, pos: [...s.pos], wait: [...s.wait], trap: [...s.trap], first: [...s.first], lastOca: [...s.lastOca], rolled: [...s.rolled], stats: s.stats.map((x) => ({ ...x })) };
}

/** Pasa el turno al siguiente que pueda tirar, descontando castigos. */
function nextSide(s: OState, steps: OStep[]): void {
  s.chain = 0;
  const n = s.pos.length;
  for (let k = 1; k <= n * 4; k++) {
    const c = (s.turn + k) % n;
    if (s.wait[c] === 0) {
      s.turn = c;
      return;
    }
    if (s.wait[c] > 0) {
      s.wait[c]--;
      steps.push({ t: 'skip', side: c, left: s.wait[c], kind: s.trap[c] || 'posada' });
      if (s.wait[c] === 0) s.trap[c] = '';
    }
  }
  // Todos atrapados esperando rescate (raro): se suelta al siguiente.
  const c = (s.turn + 1) % n;
  s.wait[c] = 0;
  s.trap[c] = '';
  s.turn = c;
}

/** Tira y mueve la ficha del lado en turno. Devuelve los pasos para animar. */
export function roll(s0: OState, forced?: number[]): { state: OState; steps: OStep[] } {
  const s = clone(s0);
  const steps: OStep[] = [];
  if (s.phase !== 'roll') return { state: s0, steps };
  const rng = new Rng(s.rng);
  const dice = forced ?? (s.v.dados === 2 ? [rng.die(), rng.die()] : [rng.die()]);
  s.rng = rng.seed;
  s.rolled = dice;
  const side = s.turn;
  s.stats[side].tiradas++;
  const total = dice.reduce((a, b) => a + b, 0);
  let pos = s.pos[side];
  let again = false;
  // Primera tirada especial: 6 + 3 a la 26 y 5 + 4 a la 53.
  if (s.v.primera && s.first[side] && dice.length === 2) {
    const key = [...dice].sort().join('+');
    if (key === '3+6' || key === '4+5') {
      const to = key === '3+6' ? 26 : 53;
      steps.push({ t: 'jump', side, from: pos, to, kind: 'dados' });
      steps.push({ t: 'special', side, square: to, kind: 'dados', saying: SAYINGS.dados });
      s.pos[side] = to;
      s.first[side] = false;
      s.chain++;
      steps.push({ t: 'again', side });
      return { state: s, steps };
    }
  }
  s.first[side] = false;
  // Avance (con rebote al pasarse de la 63).
  const path: number[] = [];
  let dir = 1;
  for (let i = 0; i < total; i++) {
    if (pos + dir > 63) {
      if (s.v.llegada === 'pasar') {
        pos = 63;
        break;
      }
      dir = -1;
    }
    pos += dir;
    path.push(pos);
  }
  steps.push({ t: 'walk', side, from: s.pos[side], to: pos, path });
  s.pos[side] = pos;
  if (pos === 63) {
    s.phase = 'over';
    s.winner = side;
    steps.push({ t: 'special', side, square: 63, kind: 'jardin', saying: SAYINGS.jardin });
    steps.push({ t: 'win', side });
    return { state: s, steps };
  }
  const kind = SPECIAL[pos];
  const jump = (to: number, k: string) => {
    steps.push({ t: 'special', side, square: pos, kind: k, saying: SAYINGS[k] });
    steps.push({ t: 'jump', side, from: pos, to, kind: k });
    pos = to;
    s.pos[side] = to;
  };
  switch (kind) {
    case 'oca': {
      const nextOca = OCAS.find((o) => o > pos);
      s.stats[side].ocas++;
      s.lastOca[side] = nextOca ?? pos;
      if (nextOca) jump(nextOca, 'oca');
      else steps.push({ t: 'special', side, square: pos, kind: 'oca', saying: SAYINGS.oca });
      // La 59 lleva al jardín.
      if (!nextOca) {
        steps.push({ t: 'jump', side, from: pos, to: 63, kind: 'oca' });
        s.pos[side] = 63;
        s.phase = 'over';
        s.winner = side;
        steps.push({ t: 'win', side });
        return { state: s, steps };
      }
      s.lastOca[side] = pos;
      again = true;
      break;
    }
    case 'puente': {
      const to = s.v.puentes === 'doce' ? 12 : pos === 6 ? 12 : 6;
      if (to !== pos) jump(to, 'puente');
      else steps.push({ t: 'special', side, square: pos, kind: 'puente', saying: SAYINGS.puente });
      again = true;
      break;
    }
    case 'dados':
      jump(pos === 26 ? 53 : 26, 'dados');
      again = true;
      break;
    case 'posada':
      steps.push({ t: 'special', side, square: pos, kind, saying: SAYINGS.posada });
      s.wait[side] = Number(s.v.posada);
      s.trap[side] = 'posada';
      s.stats[side].percances++;
      break;
    case 'pozo':
    case 'carcel': {
      steps.push({ t: 'special', side, square: pos, kind, saying: SAYINGS[kind] });
      s.stats[side].percances++;
      if (kind === 'pozo') s.stats[side].pozo++;
      // La que llega rescata a la que estaba.
      const prev = s.pos.findIndex((p, i) => i !== side && p === pos && s.trap[i] === kind);
      if (prev >= 0) {
        s.wait[prev] = 0;
        s.trap[prev] = '';
        steps.push({ t: 'rescue', side, rescued: prev, kind });
      }
      const rule = kind === 'pozo' ? s.v.pozo : s.v.carcel;
      s.wait[side] = rule === 'rescate' ? -1 : Number(rule);
      s.trap[side] = kind;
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
