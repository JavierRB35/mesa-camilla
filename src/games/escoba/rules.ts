/**
 * Escoba del 15 con baraja española de 40 cartas. Cada jugada se tira una carta: si con cartas de
 * la mesa suma 15, se las lleva; si deja la mesa vacía, es escoba. Al acabar el mazo, las cartas que
 * quedan en la mesa son de quien se llevó la última baza. Al final de cada ronda se cuentan escobas,
 * cartas, oros, el siete de oros y (si se pacta) los sietes. Gana quien llega a los puntos pactados.
 */
import { rankOf, shuffled, suitOf, type Card } from '../../cards/baraja';

export const value = (c: Card): number => {
  const r = rankOf(c);
  return r <= 7 ? r : r - 2; // sota 8, caballo 9, rey 10
};
export const SIETE_OROS: Card = 6;
const isSeven = (c: Card) => rankOf(c) === 7;
const isOro = (c: Card) => suitOf(c) === 0;

export interface Play {
  seat: number;
  card: Card;
  took: Card[];
  escoba: boolean;
}

export interface RoundLine {
  label: string;
  /** Equipo que se lleva el punto, o null si hay empate. */
  team: number | null;
  points: number;
  detail: string;
}

export interface EState {
  n: number;
  /** Equipo de cada asiento (parejas en 4: 0 y 2 contra 1 y 3). */
  team: number[];
  nTeams: number;
  target: number;
  sietes: boolean;
  deck: Card[];
  hands: Card[][];
  table: Card[];
  piles: Card[][];
  escobas: number[];
  scores: number[];
  dealer: number;
  turn: number;
  lastCapturer: number | null;
  round: number;
  phase: 'play' | 'round' | 'over';
  last: Play | null;
  /** Escobas que dio el reparto (la mesa sumaba 15 o 30). */
  dealt: number;
  result: { lines: RoundLine[]; gained: number[] } | null;
  seed: number;
  rev: number;
}

export type Result = EState | string;

export function create(n: number, parejas: boolean, target: number, sietes: boolean, seed: number): EState {
  const team = n === 4 && parejas ? [0, 1, 0, 1] : Array.from({ length: n }, (_, i) => i);
  const nTeams = Math.max(...team) + 1;
  const s: EState = {
    n,
    team,
    nTeams,
    target,
    sietes,
    deck: [],
    hands: [],
    table: [],
    piles: Array.from({ length: nTeams }, () => []),
    escobas: Array(nTeams).fill(0),
    scores: Array(nTeams).fill(0),
    dealer: n - 1,
    turn: 0,
    lastCapturer: null,
    round: 1,
    phase: 'play',
    last: null,
    dealt: 0,
    result: null,
    seed,
    rev: 0,
  };
  return deal(s);
}

/** Reparte una ronda nueva: 3 a cada uno y 4 a la mesa. */
function deal(s: EState): EState {
  const deck = shuffled(s.seed * 31 + s.round * 7919);
  const hands: Card[][] = Array.from({ length: s.n }, () => []);
  for (let k = 0; k < 3; k++) for (let i = 1; i <= s.n; i++) hands[(s.dealer + i) % s.n].push(deck.shift()!);
  const table = deck.splice(0, 4);
  const piles: Card[][] = Array.from({ length: s.nTeams }, () => []);
  const escobas = Array(s.nTeams).fill(0);
  const sum = table.reduce((a, c) => a + value(c), 0);
  let dealt = 0;
  let rest = table;
  let lastCapturer: number | null = null;
  if (sum === 15 || sum === 30) {
    // La mesa ya suma: se la lleva quien reparte, y cuenta como escoba (dos si suma 30).
    dealt = sum / 15;
    escobas[s.team[s.dealer]] += dealt;
    piles[s.team[s.dealer]].push(...table);
    rest = [];
    lastCapturer = s.dealer;
  }
  return { ...s, deck, hands, table: rest, piles, escobas, dealt, lastCapturer, turn: (s.dealer + 1) % s.n, phase: 'play', last: null, result: null, rev: s.rev + 1 };
}

/** Todas las maneras de sumar 15 con `c` y cartas de la mesa (cada una, cartas de la mesa). */
export function captures(table: Card[], c: Card): Card[][] {
  const need = 15 - value(c);
  const out: Card[][] = [];
  const n = table.length;
  for (let m = 1; m < 1 << n; m++) {
    let sum = 0;
    const pick: Card[] = [];
    for (let i = 0; i < n; i++)
      if (m & (1 << i)) {
        sum += value(table[i]);
        pick.push(table[i]);
        if (sum > need) break;
      }
    if (sum === need) out.push(pick);
  }
  // Primero las que se llevan más cartas.
  return out.sort((a, b) => b.length - a.length);
}

export function play(s: EState, seat: number, c: Card, take: Card[]): Result {
  if (s.phase !== 'play') return 'La ronda ha terminado.';
  if (seat !== s.turn) return 'No es tu turno.';
  const hand = s.hands[seat];
  if (!hand.includes(c)) return 'Esa carta no está en tu mano.';
  if (take.length) {
    if (take.some((t) => !s.table.includes(t)) || new Set(take).size !== take.length) return 'Esas cartas no están en la mesa.';
    if (take.reduce((a, t) => a + value(t), value(c)) !== 15) return 'No suman 15.';
  }
  const hands = s.hands.map((h, i) => (i === seat ? h.filter((x) => x !== c) : h));
  let table: Card[];
  const piles = s.piles.map((p) => [...p]);
  const escobas = [...s.escobas];
  let lastCapturer = s.lastCapturer;
  let escoba = false;
  if (take.length) {
    table = s.table.filter((t) => !take.includes(t));
    piles[s.team[seat]].push(c, ...take);
    lastCapturer = seat;
    if (!table.length) {
      escoba = true;
      escobas[s.team[seat]]++;
    }
  } else table = [...s.table, c];
  let next: EState = { ...s, hands, table, piles, escobas, lastCapturer, turn: (seat + 1) % s.n, last: { seat, card: c, took: [...take], escoba }, dealt: 0, rev: s.rev + 1 };
  if (hands.every((h) => !h.length)) {
    if (next.deck.length) {
      // Otra mano de tres para cada uno, empezando por el de después de quien reparte.
      const deck = [...next.deck];
      const nh: Card[][] = Array.from({ length: s.n }, () => []);
      for (let k = 0; k < 3; k++) for (let i = 1; i <= s.n; i++) if (deck.length) nh[(s.dealer + i) % s.n].push(deck.shift()!);
      next = { ...next, deck, hands: nh };
    } else next = endRound(next);
  }
  return next;
}

/** Cierra la ronda: la mesa para quien hizo la última baza y se cuentan los puntos. */
function endRound(s: EState): EState {
  const piles = s.piles.map((p) => [...p]);
  if (s.table.length && s.lastCapturer !== null) piles[s.team[s.lastCapturer]].push(...s.table);
  const lines: RoundLine[] = [];
  const most = (label: string, count: (p: Card[]) => number, unit: string) => {
    const k = piles.map(count);
    const m = Math.max(...k);
    const who = k.filter((x) => x === m).length === 1 ? k.indexOf(m) : null;
    lines.push({ label, team: who, points: who === null ? 0 : 1, detail: k.map((x) => `${x}`).join(' · ') + ` ${unit}` });
  };
  s.escobas.forEach((e, t) => {
    if (e) lines.push({ label: e === 1 ? 'Escoba' : `${e} escobas`, team: t, points: e, detail: '' });
  });
  most('Más cartas', (p) => p.length, 'cartas');
  most('Más oros', (p) => p.filter(isOro).length, 'oros');
  const velo = piles.findIndex((p) => p.includes(SIETE_OROS));
  lines.push({ label: 'Siete de oros', team: velo, points: 1, detail: '' });
  if (s.sietes) most('Más sietes', (p) => p.filter(isSeven).length, 'sietes');
  const gained = Array(s.nTeams).fill(0);
  for (const l of lines) if (l.team !== null) gained[l.team] += l.points;
  const scores = s.scores.map((x, t) => x + gained[t]);
  const top = Math.max(...scores);
  const over = top >= s.target && scores.filter((x) => x === top).length === 1;
  return { ...s, piles, table: [], scores, phase: over ? 'over' : 'round', result: { lines, gained } };
}

/** Ronda siguiente: reparte el de la izquierda del anterior. */
export function nextRound(s: EState): Result {
  if (s.phase !== 'round') return 'La ronda no ha terminado.';
  return deal({ ...s, round: s.round + 1, dealer: (s.dealer + 1) % s.n, piles: [], escobas: [] });
}

export function winnerTeam(s: EState): number {
  return s.scores.indexOf(Math.max(...s.scores));
}

// ---------- Máquina (reglas fijas, sin IA) ----------

export type Level = 'paseo' | 'tertulia' | 'maestro';

function captureScore(table: Card[], c: Card, take: Card[]): number {
  const all = [c, ...take];
  let v = 0;
  if (take.length === table.length) v += 100;
  if (all.includes(SIETE_OROS)) v += 40;
  v += all.filter(isSeven).length * 12;
  v += all.filter(isOro).length * 5;
  v += all.length * 2;
  return v;
}

/** Riesgo de dejar la mesa a tiro de escoba para el siguiente. */
function dropScore(table: Card[], c: Card, careful: boolean): number {
  const t = table.reduce((a, x) => a + value(x), value(c));
  let v = 0;
  if (careful && t >= 5 && t <= 14) v -= 60;
  if (c === SIETE_OROS) v -= 50;
  if (isSeven(c)) v -= 18;
  if (isOro(c)) v -= 6;
  v -= value(c) <= 7 ? 0 : -2; // se sueltan antes las figuras
  return v;
}

export function machineMove(s: EState, level: Level, rnd: () => number): { card: Card; take: Card[] } {
  const hand = s.hands[s.turn];
  const opts: { card: Card; take: Card[]; score: number }[] = [];
  for (const c of hand) for (const t of captures(s.table, c)) opts.push({ card: c, take: t, score: captureScore(s.table, c, t) });
  if (opts.length) {
    if (level === 'paseo' && rnd() < 0.5) return opts[Math.floor(rnd() * opts.length)];
    opts.sort((a, b) => b.score - a.score);
    return opts[0];
  }
  const careful = level !== 'paseo';
  const drops = hand.map((c) => ({ card: c, take: [] as Card[], score: dropScore(s.table, c, careful) + (level === 'paseo' ? rnd() * 30 : 0) }));
  drops.sort((a, b) => b.score - a.score);
  return drops[0];
}
