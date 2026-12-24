/**
 * ¿Qué ha cambiado? (hoja de ruta 9.5). Primero se mira una estantería, sin reloj; cuando todos
 * dicen «Ya lo tengo», la estantería cambia unas pocas cosas y hay que encontrarlas.
 *
 * Tres clases de cambio, todas en el mismo hueco del estante para que se puedan tocar:
 * una cosa cambiada por otra, una que desaparece (queda el hueco) y una que aparece en un hueco.
 * Las cosas son las de Veo, veo, que ya se reconocen bien en los estantes.
 */
import { Rng } from '../../core/rng';
import type { Board } from './rules';
import { COSAS } from './veo';

export type CambioLevel = 'facil' | 'media' | 'dificil';

/** Lado de la estantería, huecos vacíos al mirar y cambios que hay que encontrar. */
export const CAMBIO: Record<CambioLevel, { n: number; empty: number; changes: number }> = {
  facil: { n: 3, empty: 1, changes: 2 },
  media: { n: 4, empty: 2, changes: 3 },
  dificil: { n: 5, empty: 3, changes: 4 },
};

export const LOOK_GOAL = 'Fíjate bien en la estantería';
export const goalFor = (k: number) => `¿Qué ha cambiado? Hay ${k} cambios`;

const NAMES = COSAS.map((c) => c[0]);

export type Cambio = 'cambia' | 'desaparece' | 'aparece';

/** Qué pasó en un hueco: comparando lo de antes con lo de ahora. */
export function kindOf(before: string, after: string): Cambio | null {
  if (before === after) return null;
  if (!before) return 'aparece';
  if (!after) return 'desaparece';
  return 'cambia';
}

const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Cómo se dice un cambio encontrado: «Antes había gato; ahora, perro» (sin género que concordar). */
export function sayChange(before: string, after: string): string {
  const k = kindOf(before, after);
  if (k === 'aparece') return `${after}, que antes no estaba`;
  if (k === 'desaparece') return `${before}, que ya no está`;
  return `Antes había ${low(before)}; ahora, ${low(after)}`;
}

export function cambioBoard(level: string, _round: number, rng: Rng, used: ReadonlySet<string> = new Set()): Board {
  const L = CAMBIO[(level in CAMBIO ? level : 'media') as CambioLevel];
  const slots = L.n * L.n;
  // Lo que no salió en las rondas anteriores va primero; si no llega, se completa con lo demás.
  const pool = [...rng.shuffle(NAMES.filter((x) => !used.has(x))), ...rng.shuffle(NAMES.filter((x) => used.has(x)))];
  const holes = new Set(rng.shuffle([...Array(slots).keys()]).slice(0, L.empty));
  const before: string[] = [];
  for (let i = 0; i < slots; i++) before.push(holes.has(i) ? '' : pool.shift()!);
  const after = [...before];
  // Como mucho un hueco que se llena y una cosa que desaparece: el resto, cambios de cosa.
  const spots = rng.shuffle([...Array(slots).keys()]);
  const changed: number[] = [];
  let appear = 0;
  let vanish = 0;
  for (const i of spots) {
    if (changed.length >= L.changes) break;
    if (!before[i]) {
      if (appear >= 1) continue;
      appear++;
      after[i] = pool.shift()!;
    } else if (vanish < 1 && rng.float() < 0.3) {
      vanish++;
      after[i] = '';
    } else {
      after[i] = pool.shift()!;
    }
    changed.push(i);
  }
  return { cols: L.n, rows: L.n, tiles: after, before, groups: changed.map((i) => [i]), goal: goalFor(changed.length) };
}
