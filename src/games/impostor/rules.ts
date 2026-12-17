/**
 * El Impostor: todos menos uno reciben la misma palabra en el móvil; el impostor solo sabe la
 * categoría. Por turnos, cada uno dice una pista en voz alta; luego se vota en secreto. Si pillan al
 * impostor, aún puede salvarse adivinando la palabra entre seis.
 *
 * Puntos: si el impostor escapa, +3 para él. Si lo pillan, +1 para cada uno que le votó; y si
 * además adivina la palabra, +2 para él.
 */
import { CATEGORIES } from './words';

export type Phase = 'see' | 'clues' | 'vote' | 'guess' | 'reveal' | 'over';

export interface RoundResult {
  counts: number[];
  /** El más votado (null si hay empate arriba o nadie votó). */
  accused: number | null;
  caught: boolean;
  guessed: boolean;
  gained: number[];
}

export interface IState {
  n: number;
  rounds: number;
  laps: number;
  round: number;
  phase: Phase;
  cat: number;
  word: number;
  impostor: number;
  /** Quién abre las pistas esta ronda (nunca el impostor). */
  starter: number;
  seen: boolean[];
  /** Pistas dichas esta ronda (el que habla es starter + spoken, en círculo). */
  spoken: number;
  votes: (number | null)[];
  /** Seis palabras de la categoría para que el impostor adivine. */
  options: number[];
  guess: number | null;
  scores: number[];
  used: string[];
  result: RoundResult | null;
  seed: number;
  rev: number;
}

export type Result = IState | string;

function rng(seed: number): () => number {
  let x = seed >>> 0 || 0x9e3779b9;
  return () => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x / 4294967296;
  };
}

export const wordOf = (s: Pick<IState, 'cat' | 'word'>) => CATEGORIES[s.cat].words[s.word];
export const catOf = (s: Pick<IState, 'cat'>) => CATEGORIES[s.cat].name;
export const speaker = (s: IState) => (s.starter + s.spoken) % s.n;
export const cluesTotal = (s: IState) => s.n * s.laps;

function deal(s: IState): IState {
  const r = rng(s.seed + s.round * 7919);
  // Palabra que no haya salido aún en esta partida.
  let cat = 0;
  let word = 0;
  for (let k = 0; k < 50; k++) {
    cat = Math.floor(r() * CATEGORIES.length);
    word = Math.floor(r() * CATEGORIES[cat].words.length);
    if (!s.used.includes(`${cat}.${word}`)) break;
  }
  const impostor = Math.floor(r() * s.n);
  let starter = (s.round - 1) % s.n;
  if (starter === impostor) starter = (starter + 1) % s.n;
  const others = CATEGORIES[cat].words.map((_, i) => i).filter((i) => i !== word);
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  const options = [word, ...others.slice(0, 5)];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return {
    ...s,
    phase: 'see',
    cat,
    word,
    impostor,
    starter,
    seen: Array(s.n).fill(false),
    spoken: 0,
    votes: Array(s.n).fill(null),
    options,
    guess: null,
    used: [...s.used, `${cat}.${word}`],
    result: null,
    rev: s.rev + 1,
  };
}

export function create(n: number, rounds: number, laps: number, seed: number): IState {
  return deal({ n, rounds, laps, round: 1, phase: 'see', cat: 0, word: 0, impostor: 0, starter: 0, seen: [], spoken: 0, votes: [], options: [], guess: null, scores: Array(n).fill(0), used: [], result: null, seed, rev: 0 });
}

/** Un jugador ya ha visto su palabra (o que es el impostor). */
export function markSeen(s: IState, seat: number): Result {
  if (s.phase !== 'see') return 'Ya estamos con las pistas.';
  if (s.seen[seat]) return s;
  const seen = s.seen.map((v, i) => v || i === seat);
  return { ...s, seen, phase: seen.every(Boolean) ? 'clues' : 'see', rev: s.rev + 1 };
}

/** Desde la tele: empezar las pistas aunque alguien no haya pulsado (lo ha visto en voz alta). */
export function startClues(s: IState): Result {
  if (s.phase !== 'see') return 'Ya estamos con las pistas.';
  return { ...s, phase: 'clues', rev: s.rev + 1 };
}

/** Quien habla ya ha dicho su pista (o la tele pasa al siguiente). */
export function nextClue(s: IState, seat: number | null): Result {
  if (s.phase !== 'clues') return 'Ahora no toca dar pistas.';
  if (seat !== null && seat !== speaker(s)) return 'Aún no es tu pista.';
  const spoken = s.spoken + 1;
  return { ...s, spoken, phase: spoken >= cluesTotal(s) ? 'vote' : 'clues', rev: s.rev + 1 };
}

/** Desde la tele: votar ya, sin esperar a más pistas. */
export function startVote(s: IState): Result {
  if (s.phase !== 'clues') return 'Ahora no toca votar.';
  return { ...s, phase: 'vote', rev: s.rev + 1 };
}

export function vote(s: IState, seat: number, target: number): Result {
  if (s.phase !== 'vote') return 'Ahora no toca votar.';
  if (target === seat) return 'No puedes votarte a ti.';
  if (!(target >= 0 && target < s.n)) return 'Ese jugador no está.';
  const votes = s.votes.map((v, i) => (i === seat ? target : v));
  const next = { ...s, votes, rev: s.rev + 1 };
  return votes.every((v) => v !== null) ? count(next) : next;
}

/** Desde la tele: cerrar la votación con los votos que haya. */
export function closeVote(s: IState): Result {
  if (s.phase !== 'vote') return 'Ahora no toca votar.';
  if (s.votes.every((v) => v === null)) return 'Aún no ha votado nadie.';
  return count(s);
}

function count(s: IState): IState {
  const counts = Array(s.n).fill(0);
  for (const v of s.votes) if (v !== null) counts[v]++;
  const top = Math.max(...counts);
  const tops = counts.map((c, i) => (c === top ? i : -1)).filter((i) => i >= 0);
  const accused = top > 0 && tops.length === 1 ? tops[0] : null;
  const caught = accused === s.impostor;
  const result: RoundResult = { counts, accused, caught, guessed: false, gained: Array(s.n).fill(0) };
  if (caught) return { ...s, result, phase: 'guess', rev: s.rev + 1 };
  return finishRound({ ...s, result });
}

/** El impostor pillado intenta adivinar la palabra (índice dentro de la categoría). */
export function guess(s: IState, seat: number, w: number): Result {
  if (s.phase !== 'guess') return 'Ahora no toca adivinar.';
  if (seat !== s.impostor) return 'Solo adivina el impostor.';
  if (!s.options.includes(w)) return 'Esa palabra no está entre las opciones.';
  return finishRound({ ...s, guess: w, result: { ...s.result!, guessed: w === s.word } });
}

function finishRound(s: IState): IState {
  const r = s.result!;
  const gained = Array(s.n).fill(0);
  if (!r.caught) gained[s.impostor] += 3;
  else {
    s.votes.forEach((v, i) => {
      if (v === s.impostor && i !== s.impostor) gained[i] += 1;
    });
    if (r.guessed) gained[s.impostor] += 2;
  }
  const scores = s.scores.map((x, i) => x + gained[i]);
  return { ...s, scores, result: { ...r, gained }, phase: s.round >= s.rounds ? 'over' : 'reveal', rev: s.rev + 1 };
}

export function nextRound(s: IState): Result {
  if (s.phase !== 'reveal') return 'La ronda aún no ha terminado.';
  return deal({ ...s, round: s.round + 1 });
}

/** Los que más puntos tienen al acabar. */
export function winners(s: IState): number[] {
  const top = Math.max(...s.scores);
  return s.scores.map((x, i) => (x === top ? i : -1)).filter((i) => i >= 0);
}
