/**
 * Ahorcado. La aplicación elige la palabra de los temas de la sopa de letras; nadie escribe.
 *
 * Por turnos: cada uno dice una letra. Si está, se descubre y suma un punto por cada vez que sale, y
 * se sigue; si no, se dibuja una parte de la figura y le toca al siguiente. Las vocales cuestan un
 * punto (y se descubren igual). Quien descubre la última letra gana la palabra y 5 puntos más.
 * Todos a una: se turnan letra a letra, sin puntos, y se juega contra la figura: se cuentan las
 * palabras salvadas. La Ñ es una letra aparte y las tildes no cuentan (la A descubre la «á»).
 */
import { THEMES } from '../sopa/words';

export type Mode = 'turnos' | 'juntos';
export type Level = 'paseo' | 'tertulia' | 'maestro';
export type Length = 'corta' | 'larga' | 'todas';

export const ALPHABET = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('');
export const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);
/** Puntos extra por descubrir la última letra. */
export const BONUS = 5;

/** Cómo se escribe de verdad cada palabra que lleva tilde (en la sopa van sin ella). */
const ACCENTED: Record<string, string> = {
  CORDOBA: 'CÓRDOBA', CADIZ: 'CÁDIZ', LEON: 'LEÓN', ALMERIA: 'ALMERÍA', MALAGA: 'MÁLAGA', AVILA: 'ÁVILA', JAEN: 'JAÉN',
  TIMON: 'TIMÓN', DELFIN: 'DELFÍN',
  JAMON: 'JAMÓN', MELON: 'MELÓN', SANDIA: 'SANDÍA', TURRON: 'TURRÓN', ROSCON: 'ROSCÓN',
  JABALI: 'JABALÍ', AGUILA: 'ÁGUILA', GORRION: 'GORRIÓN', CIGUEÑA: 'CIGÜEÑA', TEJON: 'TEJÓN',
  SOFA: 'SOFÁ', LAMPARA: 'LÁMPARA', COJIN: 'COJÍN', SARTEN: 'SARTÉN', BALCON: 'BALCÓN',
  ROMERIA: 'ROMERÍA', TOMBOLA: 'TÓMBOLA', FRONTON: 'FRONTÓN',
  MEDICO: 'MÉDICO', CHOFER: 'CHÓFER', MUSICO: 'MÚSICO', POLICIA: 'POLICÍA',
  LOGROÑO: 'LOGROÑO', TIBURON: 'TIBURÓN', BAÑADOR: 'BAÑADOR', GUIA: 'GUÍA',
};

/**
 * Palabras de más, solo para el Ahorcado (la Sopa no las usa): así cada tema tiene de sobra
 * cortas y largas para una partida de 8 palabras.
 */
const EXTRA: Record<string, string[]> = {
  viaje: ['ELCHE', 'LORCA', 'ALCOY', 'JACA', 'IBIZA', 'VALENCIA', 'ZARAGOZA', 'ALICANTE', 'SALAMANCA', 'PAMPLONA', 'LOGROÑO'],
  mar: ['CANGREJO', 'TIBURON', 'BALLENA', 'SOMBRILLA', 'BAÑADOR', 'SALVAVIDAS', 'ACANTILADO', 'CARACOLA', 'SUBMARINO'],
  oficios: ['CURA', 'MOZO', 'CHEF', 'GUIA', 'MIMO', 'MONJA', 'BUZO', 'PAJE'],
};

/** Palabras del tema, ya con sus tildes. */
export function themeWords(key: string): string[] {
  return [...THEMES[key].words, ...(EXTRA[key] ?? [])].map((w) => ACCENTED[w] ?? w);
}

/** Letra base: sin tilde ni diéresis; la Ñ se queda. */
export function base(ch: string): string {
  if (ch === 'Ñ') return 'Ñ';
  return ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export const isLetter = (ch: string) => ALPHABET.includes(base(ch));

export interface HState {
  n: number;
  mode: Mode;
  maxMiss: number;
  theme: string;
  length: Length;
  /** Palabras de la partida. */
  rounds: number;
  round: number;
  /** La palabra tal cual se escribe (con tildes). */
  word: string;
  themeName: string;
  used: string[];
  misses: number;
  turn: number;
  /** Quien empieza la palabra (va rotando). */
  starter: number;
  scores: number[];
  /** Palabras ganadas por cada uno (por turnos) o salvadas (todos a una, en la casilla 0). */
  wins: number[];
  lost: number;
  phase: 'play' | 'round' | 'over';
  /** Quién descubrió la última letra de la palabra que acaba de terminar (null si ganó la figura). */
  solvedBy: number | null;
  /** Lo último que pasó, para contarlo. */
  last: { seat: number; letter: string; hits: number; delta: number } | null;
  words: string[];
  seed: number;
  rev: number;
}

export type Result = HState | string;

function rng(seed: number): () => number {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x / 4294967296;
  };
}

export function pool(theme: string, length: Length): { word: string; theme: string }[] {
  const keys = theme === 'variado' || !THEMES[theme] ? Object.keys(THEMES) : [theme];
  const all = keys.flatMap((k) => themeWords(k).map((word) => ({ word, theme: k })));
  const fit = all.filter(({ word }) => (length === 'corta' ? word.length <= 5 : length === 'larga' ? word.length >= 7 : word.length >= 3));
  return fit.length >= 3 ? fit : all;
}

/** Elige las palabras de toda la partida, sin repetir. */
export function pickWords(theme: string, length: Length, count: number, seed: number): { word: string; theme: string }[] {
  const r = rng(seed);
  const p = [...pool(theme, length)];
  for (let i = p.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  return p.slice(0, Math.max(1, Math.min(count, p.length)));
}

export interface Options {
  mode: Mode;
  maxMiss: number;
  theme: string;
  length: Length;
  rounds: number;
}

export function create(n: number, o: Options, seed: number): HState {
  const picks = pickWords(o.theme, o.length, o.rounds, seed);
  return {
    n,
    mode: o.mode,
    maxMiss: o.maxMiss,
    theme: o.theme,
    length: o.length,
    rounds: picks.length,
    round: 1,
    word: picks[0].word,
    themeName: THEMES[picks[0].theme].name,
    used: [],
    misses: 0,
    turn: 0,
    starter: 0,
    scores: Array(n).fill(0),
    wins: Array(n).fill(0),
    lost: 0,
    phase: 'play',
    solvedBy: null,
    last: null,
    words: picks.map((p) => `${p.theme}:${p.word}`),
    seed,
    rev: 0,
  };
}

export const letters = (word: string) => [...word].filter(isLetter).map(base);
export const solved = (s: HState) => letters(s.word).every((l) => s.used.includes(l));
export const left = (s: HState) => ALPHABET.filter((l) => !s.used.includes(l));
/** Cómo se ve la palabra: las letras descubiertas, y null en los huecos. */
export const shown = (s: HState): (string | null)[] => [...s.word].map((ch) => (!isLetter(ch) || s.used.includes(base(ch)) || s.phase !== 'play' ? ch : null));

export function guess(s: HState, seat: number, letter: string): Result {
  if (s.phase !== 'play') return 'La palabra ya ha terminado.';
  if (s.turn !== seat) return 'No es tu turno.';
  const L = base(letter.toUpperCase());
  if (!ALPHABET.includes(L)) return 'Esa no es una letra.';
  if (s.used.includes(L)) return `La ${L} ya ha salido.`;
  const hits = letters(s.word).filter((x) => x === L).length;
  const points = s.mode === 'turnos';
  const delta = points ? (VOWELS.has(L) ? -1 : hits) : 0;
  const used = [...s.used, L];
  let scores = points ? s.scores.map((x, i) => (i === seat ? x + delta : x)) : s.scores;
  const next: HState = { ...s, used, scores, last: { seat, letter: L, hits, delta }, rev: s.rev + 1 };
  if (hits) {
    if (letters(s.word).every((l) => used.includes(l))) {
      if (points) scores = scores.map((x, i) => (i === seat ? x + BONUS : x));
      const wins = s.mode === 'juntos' ? s.wins.map((w, i) => (i === 0 ? w + 1 : w)) : s.wins.map((w, i) => (i === seat ? w + 1 : w));
      return { ...next, scores, wins, solvedBy: seat, phase: s.round >= s.rounds ? 'over' : 'round' };
    }
    // Por turnos, quien acierta sigue; todos a una, se pasa siempre al siguiente.
    return s.mode === 'juntos' ? { ...next, turn: (seat + 1) % s.n } : next;
  }
  const misses = s.misses + 1;
  if (misses >= s.maxMiss) return { ...next, misses, solvedBy: null, lost: s.lost + 1, phase: s.round >= s.rounds ? 'over' : 'round' };
  return { ...next, misses, turn: (seat + 1) % s.n };
}

export function nextWord(s: HState): Result {
  if (s.phase !== 'round') return 'La palabra no ha terminado.';
  const [themeKey, word] = s.words[s.round].split(':');
  const starter = (s.starter + 1) % s.n;
  return { ...s, round: s.round + 1, word, themeName: THEMES[themeKey].name, used: [], misses: 0, turn: starter, starter, solvedBy: null, last: null, phase: 'play', rev: s.rev + 1 };
}

export function leaders(s: HState): number[] {
  const top = Math.max(...s.scores);
  return s.scores.flatMap((x, i) => (x === top ? [i] : []));
}

// ---------- Máquina (reglas fijas, sin IA) ----------

/** Letras del castellano de más a menos frecuentes. */
const FREQ = 'EAOSRNIDLCTUMPBGVYQHFZJÑXKW'.split('');

/**
 * Paseo: por lo común que es cada letra, con despistes. Tertulia: igual, pero si ya se ve bastante
 * de la palabra mira qué palabras del tema encajan. Maestro: siempre cuenta las letras de las
 * palabras del tema que encajan con lo descubierto. Las vocales se piden solo si compensa.
 */
export function machineGuess(s: HState, seat: number, level: Level, r: () => number): string {
  const free = left(s);
  const points = s.mode === 'turnos';
  const cons = free.filter((l) => !VOWELS.has(l));
  const byFreq = (ls: string[]) => [...ls].sort((a, b) => FREQ.indexOf(a) - FREQ.indexOf(b));
  if (level === 'paseo' && r() < 0.35) return free[Math.floor(r() * free.length)];
  const view = shown(s);
  const known = view.filter((x) => x !== null).length;
  const smart = level === 'maestro' || (level === 'tertulia' && known >= view.length / 2);
  if (smart) {
    const fits = candidates(s);
    if (fits.length) {
      const count = new Map<string, number>();
      for (const w of fits) for (const l of new Set(letters(w))) if (!s.used.includes(l)) count.set(l, (count.get(l) ?? 0) + 1);
      const ranked = [...count.entries()].sort((a, b) => b[1] - a[1] || FREQ.indexOf(a[0]) - FREQ.indexOf(b[0]));
      const sure = ranked.filter(([l, c]) => c === fits.length);
      // Con puntos, si hay una consonante segura, mejor que una vocal.
      const pick = points ? (sure.find(([l]) => !VOWELS.has(l)) ?? ranked.find(([l]) => !VOWELS.has(l) && 2 * count.get(l)! >= fits.length) ?? ranked[0]) : ranked[0];
      if (pick) return pick[0];
    }
  }
  // Al principio, una vocal o dos ayudan; con puntos, solo si quedan muchos huecos sin consonantes.
  const vowelsLeft = byFreq(free.filter((l) => VOWELS.has(l)));
  const vowelSeen = s.used.some((l) => VOWELS.has(l));
  if (vowelsLeft.length && (!points ? !vowelSeen || r() < 0.3 : !vowelSeen && s.misses >= 2)) return vowelsLeft[0];
  return byFreq(cons)[0] ?? vowelsLeft[0] ?? free[0];
}

/** Palabras del tema que encajan con lo que se ve (y con las letras que ya han fallado). */
export function candidates(s: HState): string[] {
  const view = shown(s);
  const missed = s.used.filter((l) => !letters(s.word).includes(l));
  const key = Object.keys(THEMES).find((k) => THEMES[k].name === s.themeName);
  const words = key ? themeWords(key) : [];
  return words.filter((w) => {
    if (w.length !== view.length) return false;
    for (let i = 0; i < w.length; i++) {
      const b = base(w[i]);
      if (view[i] !== null) {
        if (base(view[i]!) !== b) return false;
      } else if (s.used.includes(b)) return false;
    }
    return !letters(w).some((l) => missed.includes(l));
  });
}
