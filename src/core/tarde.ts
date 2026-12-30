/**
 * La tarde de juegos: los mismos jugadores encadenan varios juegos y se lleva una clasificación
 * común. Cada ronda reparte puntos igual en todos los juegos (regla de la hoja de ruta, §6):
 * a cada uno, los rivales que quedan por debajo más la mitad de los empatados, entre N − 1 y por
 * 100. Ganar solo vale 100; empatar todos, 50. Como de cada partida solo sabemos quién gana, los
 * demás quedan empatados entre sí. Solo partidas individuales: nada de parejas ni equipos.
 */
import type { Seat } from './players';
import { defaultVariants, meta, GAMES as METAS } from '../games/meta';
import type { GameId } from '../games/types';
import { MOTTOS, type TodosKind } from '../games/todos/rules';

export interface TardeRound {
  game: GameId;
  winners: number[];
  pts: number[];
}

export interface Tarde {
  id: string;
  seats: Seat[];
  games: GameId[];
  quick: boolean;
  /** Si los juegos que lo permiten se juegan con el móvil de cada uno. */
  movil: boolean;
  /** Ronda en juego (índice en `games`). */
  round: number;
  /** Mesa guardada de la ronda en juego, o null si aún no ha empezado. */
  tableId: string | null;
  results: TardeRound[];
  started: number;
  /** La sobremesa: tarde ya preparada de «Todos a una», con reconocimientos en el diploma. */
  sobremesa: boolean;
}

export const MIN_GAMES = 2;
export const MAX_GAMES = 6;

/** Puntos de una ronda para cada asiento, sabiendo solo quién gana. */
export function roundPoints(n: number, winners: number[]): number[] {
  if (n < 2) return Array.from({ length: n }, () => 100);
  const w = [...new Set(winners.filter((i) => Number.isInteger(i) && i >= 0 && i < n))];
  const k = w.length;
  if (k === 0 || k === n) return Array.from({ length: n }, () => 50);
  const win = (n - k + (k - 1) / 2) / (n - 1);
  const lose = (n - k - 1) / 2 / (n - 1);
  return Array.from({ length: n }, (_, i) => Math.round((w.includes(i) ? win : lose) * 100));
}

export interface Standing {
  seat: number;
  total: number;
  wins: number;
  /** Puesto (1 = primero), compartido en los empates. */
  place: number;
}

export function standings(t: Tarde): Standing[] {
  const rows = t.seats.map((_, seat) => ({
    seat,
    total: t.results.reduce((a, r) => a + (r.pts[seat] ?? 0), 0),
    wins: t.results.filter((r) => r.winners.includes(seat)).length,
    place: 0,
  }));
  rows.sort((a, b) => b.total - a.total || a.seat - b.seat);
  rows.forEach((r, i) => (r.place = i > 0 && rows[i - 1].total === r.total ? rows[i - 1].place : i + 1));
  return rows;
}

/** Reglas de cada juego dentro de la tarde: las de casa, pero siempre cada uno por su cuenta. */
export function tardeVariants(game: GameId, n: number, movil: boolean, house: Record<string, string> = {}): Record<string, string> {
  const v: Record<string, string> = { ...defaultVariants(game), ...house };
  if ('parejas' in v) v.parejas = 'no';
  if ('equipos' in v) v.equipos = 'no';
  // El Hotel hasta que quede uno se comería la tarde.
  if (game === 'hotel') v.partida = 'vueltas';
  if (game === 'damas') v.modo = 'rey';
  if (game === 'domino') {
    v.modo = n <= 4 ? 'individual' : 'nueve';
    v.parejasNueve = 'no';
  }
  if ('movil' in v) v.movil = movil ? 'si' : v.movil === 'si' && game === 'flota' ? 'si' : 'no';
  return v;
}

/** Por qué un juego no entra en la tarde con estos jugadores, o null si entra. */
export function whyNot(game: GameId, seats: Seat[], movil: boolean): string | null {
  if (game === 'aventura') return 'Es una historia por capítulos: se juega aparte.';
  const m = meta(game);
  const n = seats.length;
  if (n < m.min) return `Hacen falta al menos ${m.min}.`;
  if (n > m.max) return `Es de ${m.min} a ${m.max}.`;
  if (m.humansOnly && seats.some((s) => s.kind === 'maquina')) return 'Solo personas, cada una con su móvil.';
  if (m.phones && !movil && seats.some((s) => s.kind === 'persona')) return 'Se juega con el móvil de cada uno.';
  const v = tardeVariants(game, n, movil);
  if (m.teams?.(n, v)) return 'Con este número se juega por parejas.';
  const c = m.check?.(n, v, seats);
  return c ?? null;
}

export function eligibleGames(seats: Seat[], movil: boolean): GameId[] {
  return METAS.map((g) => g.id).filter((g) => !whyNot(g, seats, movil));
}

export function newTarde(seats: Seat[], games: GameId[], quick: boolean, movil: boolean, now = Date.now(), sobremesa = false): Tarde {
  return { id: `tarde${now.toString(36)}`, seats: seats.map((s) => ({ ...s })), games: [...games], quick, movil, round: 0, tableId: null, results: [], started: now, sobremesa };
}

/** Los juegos de La sobremesa: los de «Todos a una» (hoja de ruta 9.5). */
export const SOBREMESA_GAMES = Object.keys(MOTTOS) as TodosKind[];
/** Cuántos juegos trae La sobremesa ya preparada. */
export const SOBREMESA_SIZE = 4;

export const isSobremesaGame = (g: GameId): boolean => (SOBREMESA_GAMES as string[]).includes(g);

/** La sobremesa preparada: unos juegos de «Todos a una» al azar, cada tarde distintos. */
export function pickSobremesa(seats: Seat[], movil: boolean, rand: () => number = Math.random): GameId[] {
  const ok: GameId[] = SOBREMESA_GAMES.filter((g) => !whyNot(g, seats, movil));
  for (let i = ok.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [ok[i], ok[j]] = [ok[j], ok[i]];
  }
  return ok.slice(0, SOBREMESA_SIZE);
}

export interface Honor {
  /** «Calculadora humana». */
  title: string;
  game: GameId;
  /** Asientos que se lo llevan (empate: varios). */
  seats: number[];
}

/** Reconocimientos de la tarde: el título de cada juego para quien lo ganó. Sin ganador, no hay. */
export function honors(t: Tarde): Honor[] {
  return t.results.flatMap((r) => {
    const title = (MOTTOS as Partial<Record<GameId, string>>)[r.game];
    return title && r.winners.length ? [{ title, game: r.game, seats: [...r.winners] }] : [];
  });
}

/** Apunta el resultado de la ronda en juego y pasa a la siguiente. */
export function recordRound(t: Tarde, winners: number[]): Tarde {
  if (t.round >= t.games.length) return t;
  const r: TardeRound = { game: t.games[t.round], winners: [...winners], pts: roundPoints(t.seats.length, winners) };
  return { ...t, results: [...t.results, r], round: t.round + 1, tableId: null };
}

export const finished = (t: Tarde): boolean => t.round >= t.games.length;

/** Limpia una tarde leída del guardado; null si no sirve. */
export function sanitizeTarde(raw: unknown, isGame: (g: unknown) => g is GameId): Tarde | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  if (typeof t.id !== 'string' || !Array.isArray(t.seats) || !Array.isArray(t.games) || !Array.isArray(t.results)) return null;
  const seats = (t.seats as unknown[]).filter((s): s is Seat => !!s && typeof s === 'object' && typeof (s as Seat).identity === 'number' && ((s as Seat).kind === 'persona' || (s as Seat).kind === 'maquina'));
  if (seats.length < 2 || seats.length > 6 || seats.length !== t.seats.length) return null;
  const games = (t.games as unknown[]).filter(isGame);
  if (games.length < 1 || games.length > MAX_GAMES || games.length !== t.games.length) return null;
  const results: TardeRound[] = [];
  for (const r of t.results as unknown[]) {
    if (!r || typeof r !== 'object') return null;
    const x = r as Record<string, unknown>;
    if (!isGame(x.game) || !Array.isArray(x.winners) || !Array.isArray(x.pts)) return null;
    results.push({ game: x.game, winners: (x.winners as unknown[]).filter((i): i is number => typeof i === 'number'), pts: (x.pts as unknown[]).map((p) => (typeof p === 'number' && Number.isFinite(p) ? p : 0)) });
  }
  const round = typeof t.round === 'number' && Number.isInteger(t.round) ? Math.max(0, Math.min(games.length, t.round)) : results.length;
  return {
    id: t.id,
    seats,
    games,
    quick: t.quick !== false,
    movil: t.movil === true,
    round,
    tableId: typeof t.tableId === 'string' ? t.tableId : null,
    results,
    started: typeof t.started === 'number' ? t.started : 0,
    sobremesa: t.sobremesa === true,
  };
}
