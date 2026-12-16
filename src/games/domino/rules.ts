/**
 * Dominó (por parejas, individual con pozo, doble nueve), funciones puras.
 * Ficha = a·10 + b con a ≤ b. La fila se guarda orientada: [izquierda, derecha] de cada ficha.
 */
import { Rng } from '../../core/rng';

export interface DominoVariants {
  modo: 'parejas' | 'individual' | 'nueve';
  meta: 50 | 100 | 150;
  cierrePropias: boolean;
  vista: 'abierta' | 'cortinilla';
}

export const DEFAULT_VARIANTS: DominoVariants = { modo: 'parejas', meta: 100, cierrePropias: true, vista: 'abierta' };

export interface Placed {
  a: number;
  b: number;
  by: number;
  tile: number;
}

export interface HandResult {
  team: number; // −1 = nadie (empate en el cierre)
  points: number;
  reason: 'domino' | 'cierre';
  by: number; // quien dominó o cerró
  withDouble: boolean;
  hangingDouble: boolean;
}

export interface MState {
  v: DominoVariants;
  top: number; // 6 o 9
  n: number;
  /** Equipo de cada asiento. */
  teamOf: number[];
  teams: number;
  hands: number[][];
  pool: number[];
  line: Placed[];
  turn: number;
  passes: number;
  /** Números con los que cada asiento ha pasado (información pública). */
  lacks: number[][];
  passCount: number[];
  scores: number[];
  handNo: number;
  phase: 'play' | 'hand' | 'over';
  last: HandResult | null;
  /** La mano más larga (en fichas colocadas), para el diploma. */
  longest: number;
  rng: number;
  starter: number;
  firstOfMatch: boolean;
  /** Fichas puestas por la izquierda en esta mano (para dibujar la fila desde la primera). */
  left?: number;
}

export type DomMove = { t: 'play'; tile: number; end: 'L' | 'R' } | { t: 'draw' } | { t: 'pass' };

export const tileA = (t: number) => Math.floor(t / 10);
export const tileB = (t: number) => t % 10;
export const pips = (t: number) => tileA(t) + tileB(t);
export const isDouble = (t: number) => tileA(t) === tileB(t);

export function fullSet(top: number): number[] {
  const out: number[] = [];
  for (let a = 0; a <= top; a++) for (let b = a; b <= top; b++) out.push(a * 10 + b);
  return out;
}

export function teamsFor(modo: DominoVariants['modo'], n: number, pairs: boolean): number[] {
  if (modo === 'parejas' && n === 4) return [0, 1, 0, 1];
  if (modo === 'nueve' && pairs && n === 6) return [0, 1, 2, 0, 1, 2];
  if (modo === 'nueve' && pairs && n === 4) return [0, 1, 0, 1];
  return Array.from({ length: n }, (_, i) => i);
}

export function create(n: number, v: DominoVariants, seed: number, pairs = v.modo === 'parejas'): MState {
  const top = v.modo === 'nueve' ? 9 : 6;
  const teamOf = teamsFor(v.modo, n, pairs);
  const s: MState = {
    v, top, n, teamOf, teams: Math.max(...teamOf) + 1,
    hands: [], pool: [], line: [], turn: 0, passes: 0,
    lacks: Array.from({ length: n }, () => []), passCount: Array(n).fill(0),
    scores: Array(Math.max(...teamOf) + 1).fill(0), handNo: 0, phase: 'play', last: null, longest: 0,
    rng: seed, starter: 0, firstOfMatch: true,
  };
  return deal(s);
}

/** Reparte una mano nueva. En la primera sale el doble más alto (el doble seis o doble nueve). */
export function deal(s0: MState): MState {
  const rng = new Rng(s0.rng);
  const tiles = rng.shuffle(fullSet(s0.top));
  const per = s0.v.modo === 'nueve' ? (s0.n <= 4 ? 10 : 8) : 7;
  const hands = Array.from({ length: s0.n }, (_, i) => tiles.slice(i * per, (i + 1) * per).sort((a, b) => a - b));
  const pool = s0.v.modo === 'parejas' ? [] : tiles.slice(s0.n * per);
  let turn = s0.starter;
  if (s0.firstOfMatch) {
    // Quien tenga el doble más alto.
    let found = -1;
    for (let d = s0.top; d >= 0 && found < 0; d--) {
      const t = d * 10 + d;
      found = hands.findIndex((h) => h.includes(t));
    }
    turn = found >= 0 ? found : 0;
  }
  return {
    ...s0,
    hands,
    pool,
    line: [],
    left: 0,
    turn,
    passes: 0,
    lacks: Array.from({ length: s0.n }, () => []),
    passCount: s0.passCount.length ? s0.passCount : Array(s0.n).fill(0),
    handNo: s0.handNo + 1,
    phase: 'play',
    rng: rng.seed,
    starter: turn,
  };
}

export function ends(s: MState): [number, number] | null {
  if (!s.line.length) return null;
  return [s.line[0].a, s.line[s.line.length - 1].b];
}

function fits(t: number, v: number): boolean {
  return tileA(t) === v || tileB(t) === v;
}

export function playable(s: MState, seat = s.turn): DomMove[] {
  const hand = s.hands[seat];
  const e = ends(s);
  if (!e) {
    // Primera ficha de la partida: el doble más alto obligatorio.
    if (s.firstOfMatch && s.handNo === 1) {
      for (let d = s.top; d >= 0; d--) if (hand.includes(d * 11)) return [{ t: 'play', tile: d * 11, end: 'L' }];
    }
    return hand.map((tile) => ({ t: 'play' as const, tile, end: 'L' as const }));
  }
  const out: DomMove[] = [];
  for (const tile of hand) {
    if (fits(tile, e[0])) out.push({ t: 'play', tile, end: 'L' });
    // Si los dos extremos son iguales, da lo mismo: solo se ofrece uno.
    if (fits(tile, e[1]) && e[0] !== e[1]) out.push({ t: 'play', tile, end: 'R' });
  }
  return dedupe(out);
}

function dedupe(ms: DomMove[]): DomMove[] {
  const seen = new Set<string>();
  return ms.filter((m) => {
    const k = m.t === 'play' ? `${m.tile}${m.end}` : m.t;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function legalMoves(s: MState): DomMove[] {
  if (s.phase !== 'play') return [];
  const p = playable(s);
  if (p.length) return p;
  if (s.pool.length) return [{ t: 'draw' }];
  return [{ t: 'pass' }];
}

function handPips(s: MState, seat: number): number {
  return s.hands[seat].reduce((a, t) => a + pips(t), 0);
}

export function teamPips(s: MState, team: number): number {
  let x = 0;
  for (let i = 0; i < s.n; i++) if (s.teamOf[i] === team) x += handPips(s, i);
  return x;
}

export function apply(s0: MState, m: DomMove): MState {
  const s: MState = { ...s0, hands: s0.hands.map((h) => [...h]), pool: [...s0.pool], line: [...s0.line], lacks: s0.lacks.map((l) => [...l]), passCount: [...s0.passCount], scores: [...s0.scores] };
  const seat = s.turn;
  if (m.t === 'draw') {
    const t = s.pool.shift();
    if (t !== undefined) s.hands[seat].push(t);
    s.hands[seat].sort((a, b) => a - b);
    return s;
  }
  if (m.t === 'pass') {
    s.passes++;
    s.passCount[seat]++;
    const e = ends(s);
    if (e) for (const v of e) if (!s.lacks[seat].includes(v)) s.lacks[seat].push(v);
    if (s.passes >= s.n) return closeHand(s, seat, 'cierre');
    s.turn = (seat + 1) % s.n;
    return s;
  }
  const { tile, end } = m;
  s.hands[seat] = s.hands[seat].filter((t) => t !== tile);
  const a = tileA(tile);
  const b = tileB(tile);
  const e = ends(s);
  if (!e) s.line = [{ a, b, by: seat, tile }];
  else if (end === 'L') {
    s.line = [{ a: b === e[0] ? a : b, b: e[0], by: seat, tile }, ...s.line];
    s.left = (s.left ?? 0) + 1;
  }
  else s.line = [...s.line, { a: e[1], b: a === e[1] ? b : a, by: seat, tile }];
  s.passes = 0;
  s.longest = Math.max(s.longest, s.line.length);
  if (!s.hands[seat].length) return closeHand(s, seat, 'domino');
  // Cierre: nadie puede jugar y no queda pozo.
  if (!s.pool.length) {
    const blocked = s.hands.every((_, i) => playable({ ...s, firstOfMatch: false }, i).length === 0);
    if (blocked) return closeHand(s, seat, 'cierre');
  }
  s.turn = (seat + 1) % s.n;
  return s;
}

function closeHand(s: MState, by: number, reason: 'domino' | 'cierre'): MState {
  let team = -1;
  let points = 0;
  const totals = Array.from({ length: s.teams }, (_, t) => teamPips(s, t));
  if (reason === 'domino') {
    team = s.teamOf[by];
    points = totals.reduce((a, x, t) => a + (t === team ? 0 : x), 0);
  } else {
    const min = Math.min(...totals);
    const winners = totals.map((x, t) => (x === min ? t : -1)).filter((t) => t >= 0);
    if (winners.length === 1) {
      team = winners[0];
      points = totals.reduce((a, x, t) => a + (t === team && !s.v.cierrePropias ? 0 : x), 0);
    }
  }
  const lastTile = s.line.length ? (s.line[0].by === by ? s.line[0].tile : s.line[s.line.length - 1].tile) : -1;
  const hanging = s.hands.some((h) => h.includes(s.top * 11));
  const scores = [...s.scores];
  if (team >= 0) scores[team] += points;
  const over = scores.some((x) => x >= s.v.meta);
  return {
    ...s,
    scores,
    phase: over ? 'over' : 'hand',
    last: { team, points, reason, by, withDouble: reason === 'domino' && lastTile >= 0 && isDouble(lastTile), hangingDouble: hanging },
  };
}

/** Siguiente mano: sale quien ganó (o el siguiente, si no ganó nadie). */
export function nextHand(s: MState): MState {
  const winnerSeat = s.last && s.last.team >= 0 ? (s.teamOf[s.last.by] === s.last.team ? s.last.by : s.teamOf.indexOf(s.last.team)) : (s.starter + 1) % s.n;
  return deal({ ...s, starter: winnerSeat, firstOfMatch: false });
}

export function winnerTeam(s: MState): number {
  const max = Math.max(...s.scores);
  return s.scores.indexOf(max);
}
