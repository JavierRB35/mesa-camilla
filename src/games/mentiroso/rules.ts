/**
 * El Mentiroso (reglas de Javi, docs/MENTIROSO.md): cinco dados de póquer bajo un cubilete que va
 * pasando de mano en mano. Se anuncia siempre algo superior a lo anterior (se puede mentir); quien
 * recibe acusa, mira (y acepta) o pasa a ciegas. Al destapar, quien falló recibe una letra; pierde
 * quien completa MENTIROSO.
 *
 * Reglas puras: cada orden devuelve el estado nuevo o un texto con el motivo del rechazo. La
 * semilla va en el estado; las caras ocultas no salen nunca de aquí salvo para quien las mira.
 */
import { Rng } from '../../core/rng';

/** Caras de menor a mayor: 9, 10, J, Q, K, A (0…5). */
export const FACES = ['9', '10', 'J', 'Q', 'K', 'A'] as const;
const ONE = ['nueve', 'diez', 'jota', 'dama', 'rey', 'as'];
const MANY = ['nueves', 'dieces', 'jotas', 'damas', 'reyes', 'ases'];
export const ACE = 5;
export const WORD = 'MENTIROSO';
export const MAX_LETTERS = WORD.length;

/** 0 pareja, 1 doble pareja, 2 trío, 3 full menor, 4 full mayor, 5 póquer, 6 repóquer. */
export type Kind = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const KIND_NAMES = ['Pareja', 'Doble pareja', 'Trío', 'Full menor', 'Full mayor', 'Póquer', 'Repóquer'];

/** a: valor principal (trío en el full, la pareja alta en la doble). b: segundo valor o apoyo. */
export interface Claim {
  kind: Kind;
  a: number;
  b?: number;
}

export interface Die {
  face: number;
  visible: boolean;
  /** Ya tirado en este turno (cada dado se tira una vez por turno). */
  rolled: boolean;
}

export interface Reveal {
  faces: number[];
  claim: Claim;
  claimer: number;
  /** null cuando se destapó un repóquer de ases (sin acusación). */
  accuser: number | null;
  truth: boolean;
  loser: number;
  real: Claim | null;
}

export type Phase = 'open' | 'receive' | 'accepted' | 'reveal' | 'over';

export interface MState {
  n: number;
  letters: number[];
  dice: Die[];
  phase: Phase;
  turn: number;
  /** Último anuncio confirmado y quién lo hizo. */
  claim: Claim | null;
  claimer: number | null;
  /** Anuncio enseñado en la tele, pendiente de confirmar por quien lo hizo. */
  proposal: { claim: Claim; blind: boolean } | null;
  /** Desde la primera propuesta del turno ya no se tocan los dados. */
  locked: boolean;
  /** 'blind' si este turno se pasa sin mirar (tras corregir se sigue por la misma vía). */
  via: 'blind' | null;
  round: number;
  /** Cuenta de cambios: los móviles la devuelven para que no valga una orden vieja. */
  rev: number;
  rng: number;
  reveal: Reveal | null;
  /** Quien completó la palabra. */
  loser: number | null;
  stats: { bluffs: number[]; detective: number[]; blind: number[] };
}

export type Result = MState | string;

export const name1 = (f: number) => ONE[f];
export const nameN = (f: number) => MANY[f];
export const word = (letters: number) => WORD.slice(0, letters);

export function create(n: number, seed: number): MState {
  const rng = new Rng(seed);
  const turn = rng.int(n);
  return {
    n,
    letters: Array(n).fill(0),
    dice: fresh(),
    phase: 'open',
    turn,
    claim: null,
    claimer: null,
    proposal: null,
    locked: false,
    via: null,
    round: 1,
    rev: 0,
    rng: rng.seed,
    reveal: null,
    loser: null,
    stats: { bluffs: Array(n).fill(0), detective: Array(n).fill(0), blind: Array(n).fill(0) },
  };
}

function fresh(): Die[] {
  return Array.from({ length: 5 }, () => ({ face: 0, visible: false, rolled: false }));
}

const clone = (s: MState): MState => ({ ...s, letters: [...s.letters], dice: s.dice.map((d) => ({ ...d })), stats: { bluffs: [...s.stats.bluffs], detective: [...s.stats.detective], blind: [...s.stats.blind] }, rev: s.rev + 1 });

export const nextSeat = (s: MState, i: number) => (i + 1) % s.n;
export const hiddenCount = (s: MState) => s.dice.filter((d) => !d.visible).length;

// ---------- Jugadas ----------

/** La jugada exacta de cinco caras (null si son cinco distintas). */
export function classify(faces: number[]): Claim | null {
  const cnt = Array(6).fill(0);
  for (const f of faces) cnt[f]++;
  const groups = cnt
    .map((c, f) => ({ c, f }))
    .filter((g) => g.c > 0)
    .sort((x, y) => y.c - x.c || y.f - x.f);
  const [g0, g1] = groups;
  if (g0.c === 5) return { kind: 6, a: g0.f };
  if (g0.c === 4) return { kind: 5, a: g0.f, b: g1.f };
  if (g0.c === 3 && g1.c === 2) return { kind: g0.f > g1.f ? 4 : 3, a: g0.f, b: g1.f };
  if (g0.c === 3) return { kind: 2, a: g0.f, b: g1.f };
  if (g0.c === 2 && g1.c === 2) return { kind: 1, a: g0.f, b: g1.f };
  if (g0.c === 2) return { kind: 0, a: g0.f };
  return null;
}

/** Clave para ordenar: familia, valor principal y segundo valor. */
export function rank(c: Claim): number {
  return c.kind * 100 + c.a * 10 + (c.b === undefined ? 0 : c.b + 1);
}

export function beats(c: Claim, prev: Claim | null): boolean {
  return !prev || rank(c) > rank(prev);
}

export function sameClaim(x: Claim | null, y: Claim | null): boolean {
  return !!x && !!y && x.kind === y.kind && x.a === y.a && (x.b ?? -1) === (y.b ?? -1);
}

export function matches(c: Claim, faces: number[]): boolean {
  return sameClaim(c, classify(faces));
}

/** Un anuncio bien formado (vale aunque sea imposible con las caras a la vista). */
export function validClaim(c: unknown): c is Claim {
  if (!c || typeof c !== 'object') return false;
  const { kind, a, b } = c as Claim;
  const face = (x: unknown) => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 5;
  if (!Number.isInteger(kind) || kind < 0 || kind > 6 || !face(a)) return false;
  if (kind === 0 || kind === 6) return b === undefined;
  if (!face(b) || a === b) return false;
  if (kind === 1) return a > b!;
  if (kind === 3) return a < b!;
  if (kind === 4) return a > b!;
  return true;
}

/** Todos los anuncios posibles, de menor a mayor (117). */
export function allClaims(): Claim[] {
  const out: Claim[] = [];
  for (let kind = 0 as Kind; kind <= 6; kind = (kind + 1) as Kind)
    for (let a = 0; a < 6; a++) {
      if (kind === 0 || kind === 6) out.push({ kind, a });
      else for (let b = 0; b < 6; b++) if (validClaim({ kind, a, b })) out.push({ kind, a, b });
    }
  return out.sort((x, y) => rank(x) - rank(y));
}

export function claimText(c: Claim): string {
  switch (c.kind) {
    case 0:
      return `Pareja de ${nameN(c.a)}`;
    case 1:
      return `Doble pareja de ${nameN(c.a)} y ${nameN(c.b!)}`;
    case 2:
      return `Trío de ${nameN(c.a)} con ${name1(c.b!)}`;
    case 3:
    case 4:
      return `Full: tres ${nameN(c.a)} y dos ${nameN(c.b!)}`;
    case 5:
      return `Póquer de ${nameN(c.a)} con ${name1(c.b!)}`;
    default:
      return `Repóquer de ${nameN(c.a)}`;
  }
}

export const isMax = (c: Claim) => c.kind === 6 && c.a === ACE;

// ---------- Órdenes ----------

function ids(s: MState, list: unknown): number[] | string {
  if (!Array.isArray(list) || !list.length) return 'Elige algún dado.';
  const out = [...new Set(list)];
  if (out.length !== list.length || out.some((i) => !Number.isInteger(i) || i < 0 || i > 4)) return 'Esos dados no valen.';
  return out as number[];
}

function canTouch(s: MState): string | null {
  if (s.phase !== 'accepted') return 'Ahora no se pueden tocar los dados.';
  if (s.locked) return 'Ya has anunciado: los dados no se tocan.';
  return null;
}

/** Tirar los cinco dentro: para abrir, o al recibir si aún no se ha tirado ninguno. */
export function rollAll(s: MState): Result {
  if (s.phase !== 'open') {
    const e = canTouch(s);
    if (e) return e;
    if (s.dice.some((d) => d.rolled)) return 'Ya has tirado algún dado en este turno.';
  }
  const t = clone(s);
  const rng = new Rng(t.rng);
  for (const d of t.dice) {
    d.face = rng.int(6);
    d.visible = false;
    d.rolled = true;
  }
  t.rng = rng.seed;
  t.phase = 'accepted';
  return t;
}

export function look(s: MState): Result {
  if (s.phase !== 'receive' || s.via || s.proposal) return 'Ahora no se puede mirar.';
  const t = clone(s);
  t.phase = 'accepted';
  // Un farol colado: era mentira y el siguiente lo ha aceptado.
  if (t.claim && t.claimer !== null && !matches(t.claim, t.dice.map((d) => d.face))) t.stats.bluffs[t.claimer]++;
  return t;
}

/** Sacar a la vista dados tapados, sin tirarlos. */
export function expose(s: MState, list: unknown): Result {
  const e = canTouch(s);
  if (e) return e;
  const l = ids(s, list);
  if (typeof l === 'string') return l;
  if (l.some((i) => s.dice[i].visible)) return 'Alguno ya está a la vista.';
  if (hiddenCount(s) - l.length < 1) return 'Deja al menos un dado dentro.';
  const t = clone(s);
  for (const i of l) t.dice[i].visible = true;
  return t;
}

/** Volver a guardar dados a la vista que aún no se han tirado en este turno. */
export function hide(s: MState, list: unknown): Result {
  const e = canTouch(s);
  if (e) return e;
  const l = ids(s, list);
  if (typeof l === 'string') return l;
  if (l.some((i) => !s.dice[i].visible)) return 'Alguno ya está dentro.';
  if (l.some((i) => s.dice[i].rolled)) return 'Un dado ya tirado no se vuelve a guardar.';
  const t = clone(s);
  for (const i of l) t.dice[i].visible = false;
  return t;
}

/** Tirar dados (una vez cada uno por turno), dentro del cubilete o fuera, a la vista. */
export function roll(s: MState, list: unknown, inside: boolean): Result {
  const e = canTouch(s);
  if (e) return e;
  const l = ids(s, list);
  if (typeof l === 'string') return l;
  if (l.some((i) => s.dice[i].rolled)) return 'Cada dado se tira una sola vez por turno.';
  const hiddenAfter = s.dice.filter((d, i) => (l.includes(i) ? inside : !d.visible)).length;
  if (hiddenAfter < 1) return 'Deja al menos un dado dentro.';
  const t = clone(s);
  const rng = new Rng(t.rng);
  for (const i of l) {
    t.dice[i].face = rng.int(6);
    t.dice[i].visible = !inside;
    t.dice[i].rolled = true;
  }
  t.rng = rng.seed;
  return t;
}

/** Enseñar en la tele lo que se anuncia (aún sin pasar). A ciegas, sin haber mirado. */
export function propose(s: MState, claim: unknown, blind: boolean): Result {
  if (s.proposal) return 'Ya hay un anuncio en la tele.';
  if (blind ? s.phase !== 'receive' || !s.claim : s.phase !== 'accepted') return 'Ahora no se puede anunciar.';
  if (!blind && s.via) return 'Ahora no se puede anunciar.';
  if (!validClaim(claim)) return 'Ese anuncio no vale.';
  if (!beats(claim, s.claim)) return `Tiene que superar «${claimText(s.claim!)}».`;
  const t = clone(s);
  t.proposal = { claim: { ...claim }, blind };
  t.locked = true;
  if (blind) t.via = 'blind';
  return t;
}

export function correct(s: MState): Result {
  if (!s.proposal) return 'No hay nada que corregir.';
  const t = clone(s);
  t.proposal = null;
  return t;
}

/** Confirmar lo que se ve en la tele y pasar el cubilete (o destapar el repóquer de ases). */
export function confirm(s: MState): Result {
  if (!s.proposal) return 'Primero anuncia tu jugada.';
  const t = clone(s);
  const { claim, blind } = t.proposal!;
  if (blind) t.stats.blind[t.turn]++;
  t.proposal = null;
  if (isMax(claim)) {
    const faces = t.dice.map((d) => d.face);
    const truth = faces.every((f) => f === ACE);
    return settle(t, { faces, claim, claimer: t.turn, accuser: null, truth, loser: truth ? nextSeat(t, t.turn) : t.turn, real: classify(faces) });
  }
  t.claim = claim;
  t.claimer = t.turn;
  t.turn = nextSeat(t, t.turn);
  t.phase = 'receive';
  t.locked = false;
  t.via = null;
  for (const d of t.dice) d.rolled = false;
  return t;
}

/** «¡Mentiroso!»: se destapan los cinco. */
export function challenge(s: MState): Result {
  if (s.phase !== 'receive' || s.via || s.proposal || !s.claim || s.claimer === null) return 'Ahora no se puede acusar.';
  const t = clone(s);
  const faces = t.dice.map((d) => d.face);
  const truth = matches(t.claim!, faces);
  if (!truth) t.stats.detective[t.turn]++;
  return settle(t, { faces, claim: t.claim!, claimer: t.claimer!, accuser: t.turn, truth, loser: truth ? t.turn : t.claimer!, real: classify(faces) });
}

function settle(t: MState, r: Reveal): MState {
  t.reveal = r;
  t.letters[r.loser]++;
  t.locked = false;
  t.via = null;
  for (const d of t.dice) d.visible = true;
  if (t.letters[r.loser] >= MAX_LETTERS) {
    t.phase = 'over';
    t.loser = r.loser;
  } else t.phase = 'reveal';
  return t;
}

/** Otra ronda: abre quien acaba de recibir la letra. */
export function nextRound(s: MState): Result {
  if (s.phase !== 'reveal' || !s.reveal) return 'La ronda aún no ha terminado.';
  const t = clone(s);
  t.turn = t.reveal!.loser;
  t.phase = 'open';
  t.claim = null;
  t.claimer = null;
  t.dice = fresh();
  t.round++;
  t.reveal = null;
  return t;
}

/** Texto del veredicto: «Paco dijo… Hay…». */
export function verdict(r: Reveal, name: (i: number) => string): { said: string; found: string; outcome: string } {
  const said = `${name(r.claimer)} dijo ${claimText(r.claim).toLowerCase()}.`;
  const found = r.real ? `Hay ${claimText(r.real).toLowerCase()}.` : 'No hay ninguna jugada.';
  let outcome: string;
  if (r.accuser === null) outcome = r.truth ? `¡Repóquer de ases de verdad! La letra es para ${name(r.loser)}.` : `No era verdad. La letra es para ${name(r.loser)}.`;
  else outcome = r.truth ? `Era verdad. La letra es para ${name(r.loser)}.` : `Era mentira. La letra es para ${name(r.loser)}.`;
  return { said, found, outcome };
}
