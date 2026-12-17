/** Bingo de salón de 90 bolas, funciones puras. */
import { Rng } from '../../core/rng';

export interface BingoVariants {
  cartones: 1 | 2;
  premios: 'linea-bingo' | 'linea-dos-bingo';
  marcar: 'auto' | 'ok';
  cantos: boolean;
  prendas: boolean;
  rondas: 1 | 3;
  /** «Cada uno con su móvil»: los cartones de las personas están en sus móviles y se tachan allí. */
  movil?: boolean;
}

export const DEFAULT_VARIANTS: BingoVariants = { cartones: 1, premios: 'linea-bingo', marcar: 'auto', cantos: true, prendas: true, rondas: 1 };

export type Stage = 'linea' | 'dos' | 'bingo';

export interface Card {
  owner: number;
  /** 27 celdas (3 filas × 9 columnas), 0 = hueco. */
  nums: number[];
  marked: boolean[];
}

export interface Prize {
  stage: Stage;
  cards: number[];
  ball: number;
  balls: number;
  round: number;
}

export interface BState {
  v: BingoVariants;
  seats: number;
  cards: Card[];
  order: number[];
  drawn: number;
  stages: Stage[];
  stage: number;
  prizes: Prize[];
  points: number[];
  caller: number;
  round: number;
  phase: 'play' | 'round' | 'over';
  rng: number;
  /** Bolas desde que se quedó «a una» cada cartón (para «el 47 se ha ido de vacaciones»). */
  waiting: number[];
  /** Modo móvil: quién ha pulsado OK en la bola actual y quién cantó mal (sin cantar hasta la próxima). */
  q?: RemoteDraw;
  /** Cantos falsos de cada asiento en toda la partida (modo móvil): el «rey de los patos». */
  ducks?: number[];
}

export interface RemoteDraw {
  ready: number[];
  muted: number[];
}

export const CALLS: Record<number, string> = {
  1: 'el primero de la lista',
  15: 'la niña bonita',
  22: 'los dos patitos',
  33: 'la edad de Cristo',
  90: 'el abuelo',
};

export const FORFEITS = ['Friega los platos', 'Prepara el café', 'Canta una canción', 'Cuenta un chiste', 'Saca las pastas', 'Recoge la mesa', 'Baila un pasodoble', 'Imita a un animal'];

/** Cartón válido: 3 filas de 5 números, cada columna con al menos uno, ordenados de arriba abajo. */
export function makeCard(rng: Rng): number[] {
  let mask: boolean[][] = [];
  for (let tries = 0; tries < 500; tries++) {
    mask = [0, 1, 2].map(() => {
      const cols = rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 5);
      return Array.from({ length: 9 }, (_, c) => cols.includes(c));
    });
    if (Array.from({ length: 9 }, (_, c) => mask.some((r) => r[c])).every(Boolean)) break;
  }
  const nums = Array(27).fill(0);
  for (let c = 0; c < 9; c++) {
    const lo = c === 0 ? 1 : c * 10;
    const hi = c === 8 ? 90 : c * 10 + 9;
    const rows = [0, 1, 2].filter((r) => mask[r][c]);
    const pool = rng.shuffle(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)).slice(0, rows.length).sort((a, b) => a - b);
    rows.forEach((r, i) => (nums[r * 9 + c] = pool[i]));
  }
  return nums;
}

export function create(seats: number, v: BingoVariants, seed: number): BState {
  const rng = new Rng(seed);
  const s: BState = {
    v,
    seats,
    cards: [],
    order: [],
    drawn: 0,
    stages: v.premios === 'linea-dos-bingo' ? ['linea', 'dos', 'bingo'] : ['linea', 'bingo'],
    stage: 0,
    prizes: [],
    points: Array(seats).fill(0),
    caller: 0,
    round: 1,
    phase: 'play',
    rng: rng.seed,
    waiting: [],
  };
  return newRound(s);
}

export function newRound(s0: BState): BState {
  const rng = new Rng(s0.rng);
  const cards: Card[] = [];
  for (let p = 0; p < s0.seats; p++)
    for (let k = 0; k < s0.v.cartones; k++) cards.push({ owner: p, nums: makeCard(rng), marked: Array(27).fill(false) });
  const order = rng.shuffle(Array.from({ length: 90 }, (_, i) => i + 1));
  return { ...s0, cards, order, drawn: 0, stage: 0, phase: 'play', rng: rng.seed, waiting: cards.map(() => 0), q: s0.v.movil ? { ready: [], muted: [] } : undefined };
}

export function lastBall(s: BState): number {
  return s.drawn ? s.order[s.drawn - 1] : 0;
}

export function drawnBalls(s: BState): number[] {
  return s.order.slice(0, s.drawn);
}

function rowsDone(c: Card): number {
  let n = 0;
  for (let r = 0; r < 3; r++) {
    let ok = true;
    for (let col = 0; col < 9; col++) if (c.nums[r * 9 + col] && !c.marked[r * 9 + col]) ok = false;
    if (ok) n++;
  }
  return n;
}

export function meets(c: Card, st: Stage): boolean {
  const r = rowsDone(c);
  return st === 'linea' ? r >= 1 : st === 'dos' ? r >= 2 : r === 3;
}

/** Números que le faltan a un cartón para el premio en juego (para la cinta «a una»). */
export function missingFor(c: Card, st: Stage): number[] {
  const rows = [0, 1, 2].map((r) => Array.from({ length: 9 }, (_, col) => r * 9 + col).filter((i) => c.nums[i] && !c.marked[i]).map((i) => c.nums[i]));
  if (st === 'bingo') return rows.flat();
  const sorted = [...rows].sort((a, b) => a.length - b.length);
  if (st === 'linea') return sorted[0];
  return [...sorted[0], ...sorted[1]];
}

/** Saca la siguiente bola. Con marcado automático, la marca en todos los cartones. */
export function draw(s0: BState): BState {
  if (s0.phase !== 'play' || s0.drawn >= 90) return s0;
  const s: BState = { ...s0, drawn: s0.drawn + 1, cards: s0.cards.map((c) => ({ ...c, marked: [...c.marked] })) };
  const ball = s.order[s.drawn - 1];
  if (s.v.marcar === 'auto') for (const c of s.cards) markIn(c, ball);
  return s;
}

function markIn(c: Card, ball: number): boolean {
  const i = c.nums.indexOf(ball);
  if (i < 0 || c.marked[i]) return false;
  c.marked[i] = true;
  return true;
}

/** Marca a mano (variante «marcar con OK») el número en un cartón. */
export function mark(s0: BState, card: number, ball = lastBall(s0)): BState {
  const s: BState = { ...s0, cards: s0.cards.map((c, i) => (i === card ? { ...c, marked: [...c.marked] } : c)) };
  markIn(s.cards[card], ball);
  return s;
}

/** Cartones que tienen la última bola sin marcar (para el marcado con OK). */
export function pendingMarks(s: BState): number[] {
  const ball = lastBall(s);
  return s.cards.map((c, i) => (c.nums.includes(ball) && !c.marked[c.nums.indexOf(ball)] ? i : -1)).filter((i) => i >= 0);
}

/** Comprueba premios tras una bola. Si dos cantan con la misma bola, lo comparten. */
export function checkPrizes(s0: BState): { state: BState; prize: Prize | null } {
  if (s0.phase !== 'play') return { state: s0, prize: null };
  const st = s0.stages[s0.stage];
  const winners = s0.cards.map((c, i) => (meets(c, st) ? i : -1)).filter((i) => i >= 0);
  const waiting = s0.cards.map((c, i) => (missingFor(c, s0.stages[s0.stage]).length === 1 ? s0.waiting[i] + 1 : 0));
  if (!winners.length) return { state: { ...s0, waiting }, prize: null };
  const prize: Prize = { stage: st, cards: winners, ball: lastBall(s0), balls: s0.drawn, round: s0.round };
  const points = [...s0.points];
  const value = st === 'linea' ? 1 : st === 'dos' ? 2 : 3;
  const owners = [...new Set(winners.map((i) => s0.cards[i].owner))];
  for (const o of owners) points[o] += value;
  const last = s0.stage + 1 >= s0.stages.length;
  let phase: BState['phase'] = 'play';
  if (last) phase = s0.round >= s0.v.rondas ? 'over' : 'round';
  return { state: { ...s0, prizes: [...s0.prizes, prize], points, stage: last ? s0.stage : s0.stage + 1, phase, waiting: waiting.map(() => 0) }, prize };
}

/** El cantor pasa al siguiente en cada bola. */
export function nextCaller(s: BState): BState {
  return { ...s, caller: (s.caller + 1) % s.seats };
}

export function startNextRound(s: BState): BState {
  return newRound({ ...s, round: s.round + 1 });
}

export function finalWinners(s: BState): number[] {
  const max = Math.max(...s.points);
  return s.points.map((p, i) => (p === max ? i : -1)).filter((i) => i >= 0);
}

// ---------- «Cada uno con su móvil» ----------
// La tele es la única autoridad: el móvil propone y estas funciones validan contra el estado.

export type MarkResult = 'ok' | 'dup' | 'bad';
export type ReadyResult = 'ok' | 'dup' | 'old';
export type ClaimResult = 'won' | 'late' | 'early' | 'wrong' | 'muted' | 'closed';

const STAGE_VALUE: Record<Stage, number> = { linea: 1, dos: 2, bingo: 3 };
const STAGE_ORDER: Stage[] = ['linea', 'dos', 'bingo'];

/** Saca bola en modo móvil: nadie está listo, se acaba el silencio de los patos y la máquina tacha sola. */
export function remoteDraw(s0: BState, machines: number[]): BState {
  let s = draw(s0);
  if (s === s0) return s0;
  for (const i of pendingMarks(s)) if (machines.includes(s.cards[i].owner)) s = mark(s, i);
  return { ...s, q: { ready: [], muted: [] } };
}

/**
 * Una persona tacha (o destacha) una casilla de su cartón. Como en la mesa de verdad, puede tachar
 * un número que no ha salido: se descubre al cantar, que es cuando la tele lo comprueba.
 */
export function remoteMark(s: BState, seat: number, card: number, cell: number, on = true): { state: BState; res: MarkResult } {
  const c = s.cards[card];
  if (!c || c.owner !== seat || !Number.isInteger(cell) || cell < 0 || cell > 26 || !c.nums[cell] || s.phase !== 'play') return { state: s, res: 'bad' };
  if (c.marked[cell] === on) return { state: s, res: 'dup' };
  const marked = [...c.marked];
  marked[cell] = on;
  return { state: { ...s, cards: s.cards.map((x, i) => (i === card ? { ...x, marked } : x)) }, res: 'ok' };
}

/** ¿Cumple el cartón el premio contando solo lo tachado que de verdad ha salido? */
export function meetsOut(c: Card, st: Stage, out: ReadonlySet<number>): boolean {
  let n = 0;
  for (let r = 0; r < 3; r++) {
    let ok = true;
    for (let col = 0; col < 9; col++) {
      const x = c.nums[r * 9 + col];
      if (x && !(c.marked[r * 9 + col] && out.has(x))) ok = false;
    }
    if (ok) n++;
  }
  return st === 'linea' ? n >= 1 : st === 'dos' ? n >= 2 : n === 3;
}

/** Números tachados en los cartones de un asiento que aún no han salido (las «trampas» del pato). */
export function fakeMarks(s: BState, seat: number): number[] {
  const out = new Set(s.order.slice(0, s.drawn));
  return s.cards.filter((c) => c.owner === seat).flatMap((c) => c.nums.filter((x, i) => x && c.marked[i] && !out.has(x)));
}

/** Números que ya han salido y este asiento no ha tachado (para el aviso discreto del móvil). */
export function missedMarks(s: BState, seat: number): number[] {
  const out = new Set(s.order.slice(0, s.drawn));
  return s.cards.filter((c) => c.owner === seat).flatMap((c) => c.nums.filter((x, i) => x && !c.marked[i] && out.has(x)));
}

/**
 * Números de bolas anteriores que este asiento se dejó sin tachar. La bola que acaba de salir no
 * cuenta: avisar de ella en cuanto sale diría a cada uno si la tiene, y la gracia es buscarla.
 */
export function forgottenMarks(s: BState, seat: number): number[] {
  const now = lastBall(s);
  return missedMarks(s, seat).filter((x) => x !== now);
}

/** ¿Le queda a este asiento la bola actual por tachar en alguno de sus cartones? */
export function seatPending(s: BState, seat: number): boolean {
  return pendingMarks(s).some((i) => s.cards[i].owner === seat);
}

/** OK en la bola `drawId`. Se acepta aunque falte algo por tachar: el móvil solo avisa con suavidad. */
export function remoteReady(s: BState, seat: number, drawId: number): { state: BState; res: ReadyResult } {
  if (drawId !== s.drawn || !s.drawn || s.phase !== 'play') return { state: s, res: 'old' };
  const q = s.q ?? { ready: [], muted: [] };
  if (q.ready.includes(seat)) return { state: s, res: 'dup' };
  return { state: { ...s, q: { ...q, ready: [...q.ready, seat] } }, res: 'ok' };
}

export function allReady(s: BState): boolean {
  const ready = s.q?.ready ?? [];
  return Array.from({ length: s.seats }, (_, i) => i).every((i) => ready.includes(i));
}

/**
 * Canto de una persona. Gana el primero correcto que llega; quien llega tarde a un premio ya dado
 * no tiene castigo; quien canta mal se queda sin cantar hasta la próxima bola (el pato).
 * Cada cartón se mira por separado: no se suman aciertos de dos cartones.
 */
export function remoteClaim(s: BState, seat: number, stage: Stage): { state: BState; res: ClaimResult; prize?: Prize } {
  if (s.phase !== 'play') return { state: s, res: 'closed' };
  const cur = s.stages[s.stage];
  const want = STAGE_ORDER.indexOf(stage);
  const now = STAGE_ORDER.indexOf(cur);
  if (want < 0) return { state: s, res: 'early' };
  if (want < now) return { state: s, res: 'late' };
  if (want > now) return { state: s, res: 'early' };
  const q = s.q ?? { ready: [], muted: [] };
  if (q.muted.includes(seat)) return { state: s, res: 'muted' };
  const out = new Set(s.order.slice(0, s.drawn));
  const mine = s.cards.map((c, i) => (c.owner === seat && meetsOut(c, cur, out) ? i : -1)).filter((i) => i >= 0);
  if (!mine.length) {
    const ducks = Array.from({ length: s.seats }, (_, i) => s.ducks?.[i] ?? 0);
    ducks[seat]++;
    // Sin bolas por salir ya no hay «próxima bola» que levante el castigo: solo el pato.
    if (s.drawn >= 90) return { state: { ...s, ducks }, res: 'wrong' };
    return { state: { ...s, ducks, q: { ...q, muted: [...q.muted, seat] } }, res: 'wrong' };
  }
  const prize: Prize = { stage: cur, cards: mine, ball: lastBall(s), balls: s.drawn, round: s.round };
  const points = [...s.points];
  points[seat] += STAGE_VALUE[cur];
  const last = s.stage + 1 >= s.stages.length;
  let phase: BState['phase'] = 'play';
  if (last) phase = s.round >= s.v.rondas ? 'over' : 'round';
  return { state: { ...s, prizes: [...s.prizes, prize], points, stage: last ? s.stage : s.stage + 1, phase }, res: 'won', prize };
}

/** La máquina canta si alguno de sus cartones ya tiene el premio en juego. */
export function machineHasPrize(s: BState, seat: number): boolean {
  if (s.phase !== 'play') return false;
  const cur = s.stages[s.stage];
  return s.cards.some((c) => c.owner === seat && meets(c, cur));
}
