/**
 * Motor común de los juegos nuevos de «Todos a una» (hoja de ruta 9.5). Un tablero de fichas que
 * todos ven a la vez; cada acierto («pieza») es un grupo de una o dos fichas. Quien la toca primero
 * se la lleva. Normas comunes: campeonato de 1, 3 o 5 rondas y una pieza de oro por ronda que vale
 * el triple (no se sabe cuál es hasta que alguien la encuentra).
 *
 * Cada juego pone su generador de tableros (`cuenta.ts`, …); aquí solo están las reglas puras.
 */
import { Rng } from '../../core/rng';

export type TodosKind = 'cuenta' | 'oveja' | 'entendedor' | 'veo' | 'tinta';

export interface Piece {
  cells: number[];
  /** Asiento que la encontró (null: pendiente). */
  by: number | null;
  /** Vale GOLD puntos en vez de uno. */
  gold: boolean;
}

/** Un tablero recién hecho por el generador de cada juego. */
export interface Board {
  cols: number;
  rows: number;
  tiles: string[];
  /** Cada pieza son las casillas que hay que tocar juntas. */
  groups: number[][];
  /** Lo que se busca, dicho para la tele: «Suman 20». */
  goal: string;
}

export interface TState {
  kind: TodosKind;
  /** Dificultad o variante del generador. */
  level: string;
  round: number;
  rounds: number;
  /** Con pieza de oro. */
  goldOn: boolean;
  cols: number;
  rows: number;
  tiles: string[];
  goal: string;
  pieces: Piece[];
  scores: number[];
  found: number[];
  /** Con mando se juega por turnos: a quién le toca. */
  turn: number;
  rev: number;
  seed: number;
  /** Fichas y objetivos ya vistos en rondas anteriores (para no repetir refranes ni letras). */
  used?: string[];
}

export const GOLD = 3;

export type Generator = (level: string, round: number, rng: Rng, used?: ReadonlySet<string>) => Board;

export function create(kind: TodosKind, gen: Generator, n: number, opts: { level: string; rounds: number; gold: boolean }, seed: number): TState {
  const base: TState = {
    kind,
    level: opts.level,
    round: 0,
    rounds: Math.max(1, opts.rounds),
    goldOn: opts.gold,
    cols: 0,
    rows: 0,
    tiles: [],
    goal: '',
    pieces: [],
    scores: Array(n).fill(0),
    found: Array(n).fill(0),
    turn: 0,
    rev: 0,
    seed,
  };
  return deal(base, gen);
}

/** Tablero nuevo para la ronda siguiente (los puntos se conservan). */
export function deal(s: TState, gen: Generator): TState {
  const rng = new Rng(s.seed);
  const round = s.round + 1;
  // Que no se repita lo que se buscaba en la ronda anterior (si el juego tiene alternativas).
  const used = new Set(s.used ?? []);
  let b = gen(s.level, round, rng, used);
  for (let k = 0; k < 6 && s.goal && b.goal === s.goal && s.kind === 'cuenta'; k++) b = gen(s.level, round, rng, used);
  const gold = s.goldOn ? rng.int(b.groups.length) : -1;
  return {
    ...s,
    round,
    cols: b.cols,
    rows: b.rows,
    tiles: b.tiles,
    goal: b.goal,
    pieces: b.groups.map((cells, i) => ({ cells: [...cells], by: null, gold: i === gold })),
    rev: s.rev + 1,
    seed: rng.seed,
    used: [...used, ...b.tiles, b.goal].slice(-400),
  };
}

export type ClaimResult = { kind: 'found'; state: TState; index: number; points: number } | { kind: 'taken'; index: number } | { kind: 'miss' };

/** La pieza formada exactamente por esas casillas (en cualquier orden), o -1. */
export function pieceAt(s: TState, cells: number[]): number {
  const key = [...new Set(cells)].sort((a, b) => a - b).join(',');
  return s.pieces.findIndex((p) => [...p.cells].sort((a, b) => a - b).join(',') === key);
}

export function claim(s: TState, seat: number, cells: number[]): ClaimResult {
  const n = s.tiles.length;
  if (!cells.length || cells.some((c) => !Number.isInteger(c) || c < 0 || c >= n)) return { kind: 'miss' };
  const index = pieceAt(s, cells);
  if (index < 0) return { kind: 'miss' };
  if (s.pieces[index].by !== null) return { kind: 'taken', index };
  const points = s.pieces[index].gold ? GOLD : 1;
  const t: TState = { ...s, pieces: s.pieces.map((p) => ({ ...p })), scores: [...s.scores], found: [...s.found], rev: s.rev + 1 };
  t.pieces[index].by = seat;
  t.scores[seat] += points;
  t.found[seat]++;
  return { kind: 'found', state: t, index, points };
}

/** Con mando: falla y pasa el turno. */
export function passTurn(s: TState): TState {
  return { ...s, turn: (s.turn + 1) % s.scores.length, rev: s.rev + 1 };
}

export const remaining = (s: TState) => s.pieces.filter((p) => p.by === null).length;
export const roundDone = (s: TState) => remaining(s) === 0;
export const gameOver = (s: TState) => roundDone(s) && s.round >= s.rounds;

/** Casillas ya resueltas (no se pueden volver a tocar). */
export function doneCells(s: TState): Set<number> {
  return new Set(s.pieces.filter((p) => p.by !== null).flatMap((p) => p.cells));
}

export function leaders(s: TState): number[] {
  const best = Math.max(...s.scores);
  return s.scores.map((v, i) => (v === best ? i : -1)).filter((i) => i >= 0);
}

export type Level = 'paseo' | 'tertulia' | 'maestro';

/**
 * Lo que intenta la máquina: una pieza pendiente al azar; a veces se equivoca de compañera
 * (Paseo 35 %, Tertulia 15 %, Maestro 5 %). Devuelve las casillas que toca.
 */
export function machineTry(s: TState, level: Level, rnd: () => number): number[] {
  const open = s.pieces.filter((p) => p.by === null);
  if (!open.length) return [];
  const p = open[Math.floor(rnd() * open.length)];
  const miss = rnd() < (level === 'paseo' ? 0.35 : level === 'tertulia' ? 0.15 : 0.05);
  if (!miss) return p.cells;
  const done = doneCells(s);
  if (p.cells.length < 2) {
    // Piezas de una ficha (Veo, veo): se equivoca tocando una que no es de ninguna pieza.
    const inPiece = new Set(s.pieces.flatMap((q) => q.cells));
    const wrong = s.tiles.map((_, i) => i).filter((i) => !inPiece.has(i));
    return wrong.length ? [wrong[Math.floor(rnd() * wrong.length)]] : p.cells;
  }
  const wrong = s.tiles.map((_, i) => i).filter((i) => !done.has(i) && !p.cells.includes(i));
  return wrong.length ? [p.cells[0], wrong[Math.floor(rnd() * wrong.length)]] : p.cells;
}

/** Con móviles: cada cuánto encuentra algo la máquina (ms), según su nivel. */
export function machinePace(level: Level): number {
  return level === 'paseo' ? 16000 : level === 'tertulia' ? 10000 : 6500;
}
