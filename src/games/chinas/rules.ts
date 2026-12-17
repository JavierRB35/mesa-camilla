/**
 * Damas chinas: tablero en estrella de 121 agujeros. Cada jugador sale de una punta con 10 fichas
 * y tiene que llevarlas todas a la punta de enfrente. Se mueve a un agujero vecino o se salta por
 * encima de una ficha (de quien sea) a un agujero libre justo detrás, encadenando saltos.
 *
 * Coordenadas cúbicas (q, r, s = −q − r). La estrella es la unión de dos triángulos de 13 de lado:
 * {q, r, s ≤ 4} y {q, r, s ≥ −4}. Puntas, en el sentido del reloj desde arriba:
 * 0 arriba (r < −4), 1 arriba a la derecha (q > 4), 2 abajo a la derecha (s < −4),
 * 3 abajo (r > 4), 4 abajo a la izquierda (q < −4), 5 arriba a la izquierda (s > 4).
 */

export type Level = 'paseo' | 'tertulia' | 'maestro';

export interface Cell {
  q: number;
  r: number;
}

export const CELLS: Cell[] = [];
for (let r = -8; r <= 8; r++)
  for (let q = -8; q <= 8; q++) {
    const s = -q - r;
    const t1 = q <= 4 && r <= 4 && s <= 4;
    const t2 = q >= -4 && r >= -4 && s >= -4;
    if (t1 || t2) CELLS.push({ q, r });
  }
const INDEX = new Map<string, number>(CELLS.map((c, i) => [`${c.q},${c.r}`, i]));
export const cellAt = (q: number, r: number): number => INDEX.get(`${q},${r}`) ?? -1;

const DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, -1],
  [-1, 1],
];
/** Vecinos de cada agujero, por dirección (−1 si se sale del tablero). */
export const NEXT: number[][] = CELLS.map((c) => DIRS.map(([dq, dr]) => cellAt(c.q + dq, c.r + dr)));

/** Punta en la que está un agujero, o −1 si está en el centro. */
export function pointOf(i: number): number {
  const { q, r } = CELLS[i];
  const s = -q - r;
  if (r < -4) return 0;
  if (q > 4) return 1;
  if (s < -4) return 2;
  if (r > 4) return 3;
  if (q < -4) return 4;
  if (s > 4) return 5;
  return -1;
}
export const POINTS: number[][] = [0, 1, 2, 3, 4, 5].map((p) => CELLS.map((_, i) => i).filter((i) => pointOf(i) === p));
/** El agujero del pico de cada punta. */
const TIPS: Cell[] = [
  { q: 4, r: -8 },
  { q: 8, r: -4 },
  { q: 4, r: 4 },
  { q: -4, r: 8 },
  { q: -8, r: 4 },
  { q: -4, r: -4 },
];
export const opposite = (p: number): number => (p + 3) % 6;

export function dist(a: number, b: Cell): number {
  const A = CELLS[a];
  const dq = A.q - b.q;
  const dr = A.r - b.r;
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr));
}

/** Puntas de salida según cuántos juegan (el primero, abajo, cerca del sofá). */
export const HOMES: Record<number, number[]> = { 2: [3, 0], 3: [3, 5, 1], 4: [3, 5, 0, 2], 6: [3, 4, 5, 0, 1, 2] };

export interface Move {
  from: number;
  to: number;
  /** Agujeros por los que pasa, sin el de salida y con el de llegada. */
  path: number[];
}

export interface CState {
  n: number;
  homes: number[];
  /** Asiento que ocupa cada agujero, o −1. */
  board: number[];
  turn: number;
  /** Jugadas hechas (para el aviso de tablas y la máquina). */
  moves: number;
  last: Move | null;
  lastSeat: number;
  winner: number | null;
  /** Orden de llegada cuando se juega hasta que acaban todos. */
  finished: number[];
  seed: number;
  rev: number;
}

export function create(n: number, first = 0, seed = 1): CState {
  const homes = HOMES[n];
  if (!homes) throw new Error('jugadores');
  const board = CELLS.map(() => -1);
  homes.forEach((p, seat) => POINTS[p].forEach((i) => (board[i] = seat)));
  return { n, homes, board, turn: first % n, moves: 0, last: null, lastSeat: -1, winner: null, finished: [], seed, rev: 0 };
}

export const target = (s: CState, seat: number): number => opposite(s.homes[seat]);
export const tipOf = (s: CState, seat: number): Cell => TIPS[target(s, seat)];

/** Jugadas de una ficha: pasos a un vecino libre y cadenas de saltos. Un destino, un camino. */
export function movesFrom(s: CState, from: number): Move[] {
  const out: Move[] = [];
  const seat = s.board[from];
  const goal = target(s, seat);
  // Ya dentro de su punta de llegada, la ficha no vuelve a salir.
  const inside = pointOf(from) === goal;
  const ok = (to: number) => !inside || pointOf(to) === goal;
  for (const nb of NEXT[from]) if (nb >= 0 && s.board[nb] === -1 && ok(nb)) out.push({ from, to: nb, path: [nb] });
  const seen = new Set<number>([from]);
  const queue: { at: number; path: number[] }[] = [{ at: from, path: [] }];
  while (queue.length) {
    const { at, path } = queue.shift()!;
    for (let d = 0; d < 6; d++) {
      const mid = NEXT[at][d];
      if (mid < 0 || mid === from || s.board[mid] === -1) continue;
      const land = NEXT[mid][d];
      if (land < 0 || seen.has(land) || (s.board[land] !== -1 && land !== from)) continue;
      if (land === from) continue;
      seen.add(land);
      const p = [...path, land];
      queue.push({ at: land, path: p });
      if (ok(land) && !out.some((m) => m.to === land)) out.push({ from, to: land, path: p });
    }
  }
  return out;
}

export function legalMoves(s: CState, seat = s.turn): Move[] {
  if (s.winner !== null) return [];
  const out: Move[] = [];
  s.board.forEach((o, i) => {
    if (o === seat) out.push(...movesFrom(s, i));
  });
  return out;
}

/** Ha llegado: su punta de llegada está llena y al menos una ficha es suya. */
export function arrived(s: CState, seat: number, board = s.board): boolean {
  const cells = POINTS[target(s, seat)];
  return cells.every((i) => board[i] !== -1) && cells.some((i) => board[i] === seat);
}

/** Fichas que ya están en su sitio. */
export function home(s: CState, seat: number): number {
  return POINTS[target(s, seat)].filter((i) => s.board[i] === seat).length;
}

/** Lo que le falta a un jugador: suma de distancias al pico de su punta de llegada. */
export function remaining(s: CState, seat: number, board = s.board): number {
  const tip = tipOf(s, seat);
  let t = 0;
  board.forEach((o, i) => {
    if (o === seat) t += dist(i, tip);
  });
  return t;
}

/** Lo que suma un jugador con la punta llena (el mínimo posible). */
export const FULL = POINTS[0].reduce((a, i) => a + dist(i, TIPS[0]), 0);

const LIMIT = 300;

export function apply(s: CState, m: Move): CState | string {
  if (s.winner !== null) return 'La partida ha terminado.';
  if (s.board[m.from] !== s.turn) return 'Esa ficha no es tuya.';
  const ok = movesFrom(s, m.from).find((x) => x.to === m.to);
  if (!ok) return 'Ahí no se puede mover.';
  const board = [...s.board];
  board[m.from] = -1;
  board[m.to] = s.turn;
  const t: CState = { ...s, board, last: ok, lastSeat: s.turn, moves: s.moves + 1, rev: s.rev + 1 };
  if (arrived(t, s.turn)) {
    t.winner = s.turn;
    t.finished = [...s.finished, s.turn];
    return t;
  }
  // Tope de jugadas por cabeza: gana quien menos camino tenga por delante.
  if (t.moves >= LIMIT * s.n) {
    let best = 0;
    for (let i = 1; i < s.n; i++) if (remaining(t, i) < remaining(t, best)) best = i;
    t.winner = best;
    return t;
  }
  t.turn = nextTurn(t, s.turn);
  return t;
}

/** Siguiente con alguna jugada (si nadie puede mover, el mismo: no pasa en la práctica). */
function nextTurn(s: CState, from: number): number {
  for (let k = 1; k <= s.n; k++) {
    const i = (from + k) % s.n;
    if (legalMoves({ ...s, turn: i }, i).length) return i;
  }
  return (from + 1) % s.n;
}

/** El que no puede mover pasa (por si acaso, con el tablero muy lleno). */
export function pass(s: CState): CState {
  return { ...s, turn: nextTurn(s, s.turn), rev: s.rev + 1 };
}

// ---------- Máquina: reglas fijas, sin aprender nada ----------

function gainOf(s: CState, m: Move, tip: Cell): number {
  return dist(m.from, tip) - dist(m.to, tip);
}

function boardAfter(s: CState, m: Move): number[] {
  const b = [...s.board];
  b[m.to] = b[m.from];
  b[m.from] = -1;
  return b;
}

/**
 * Paseo: avanza, pero a veces mueve cualquier ficha que avance un poco. Tertulia: la jugada que
 * más acerca, y a igualdad la ficha más atrasada. Maestro: mira también su mejor jugada siguiente,
 * castiga dejar fichas rezagadas y acaba en cuanto puede. Con tope de tiempo para no trabar la tele.
 */
export function machineMove(s: CState, level: Level, rnd: () => number = Math.random, ms = 400): Move | null {
  const seat = s.turn;
  const moves = legalMoves(s, seat);
  if (!moves.length) return null;
  const tip = tipOf(s, seat);
  for (const m of moves) if (arrived(s, seat, boardAfter(s, m))) return m;
  const pickBest = (score: (m: Move) => number): Move => {
    let best = -Infinity;
    let list: Move[] = [];
    for (const m of moves) {
      const v = score(m);
      if (v > best + 1e-9) {
        best = v;
        list = [m];
      } else if (Math.abs(v - best) <= 1e-9) list.push(m);
    }
    return list[Math.floor(rnd() * list.length)];
  };
  if (level === 'paseo') {
    const fwd = moves.filter((m) => gainOf(s, m, tip) > 0);
    if (fwd.length && rnd() < 0.5) return fwd[Math.floor(rnd() * fwd.length)];
    return pickBest((m) => gainOf(s, m, tip) + rnd() * 1.5);
  }
  if (level === 'tertulia') return pickBest((m) => gainOf(s, m, tip) * 10 + dist(m.from, tip) * 0.5);
  const end = Date.now() + ms;
  const scores = new Map<Move, number>();
  // Primero lo inmediato; si queda tiempo, cada jugada se mira con la mejor siguiente.
  for (const m of moves) scores.set(m, gainOf(s, m, tip) * 10 + dist(m.from, tip) * 0.6);
  const order = [...moves].sort((a, b) => scores.get(b)! - scores.get(a)!);
  for (const m of order) {
    if (Date.now() > end) break;
    const b = boardAfter(s, m);
    const t: CState = { ...s, board: b };
    let next = 0;
    t.board.forEach((o, i) => {
      if (o !== seat) return;
      for (const x of movesFrom(t, i)) next = Math.max(next, gainOf(t, x, tip));
    });
    // Rezagadas: la ficha más lejana pesa, para no dejar una sola atrás al final.
    let far = 0;
    b.forEach((o, i) => {
      if (o === seat) far = Math.max(far, dist(i, tip));
    });
    scores.set(m, gainOf(s, m, tip) * 10 + next * 6 - far * 2 + dist(m.from, tip) * 0.6);
  }
  return pickBest((m) => scores.get(m)! + rnd() * 0.01);
}
